import type { BorderLine, CellFormat, StyleTable } from "../model/types";
import { builtinFormat, describeFormat } from "../numfmt/builtin";
import { type XmlElement, decodeXString, parseXml } from "../xml/decode";
import { resolveColor } from "./colors";
import { indexOf } from "./parse";

const HORIZONTAL = new Map<string | undefined, CellFormat["horizontal"]>([
  ["left", "left"],
  ["center", "center"],
  ["right", "right"],
]);
const VERTICAL = new Map<string | undefined, CellFormat["vertical"]>([
  ["top", "top"],
  ["justify", "top"],
  ["center", "middle"],
  ["distributed", "middle"],
]);

// CSS에는 점과 줄이 섞인 선이 없어 가까운 것으로 줄인다. 원래 종류는 borders 원문에 남는다.
const LINES = new Map<string | undefined, Omit<BorderLine, "color">>([
  ["hair", { width: 1, style: "dotted" }],
  ["dotted", { width: 1, style: "dotted" }],
  ["thin", { width: 1, style: "solid" }],
  ["dashed", { width: 1, style: "dashed" }],
  ["dashDot", { width: 1, style: "dashed" }],
  ["dashDotDot", { width: 1, style: "dashed" }],
  ["medium", { width: 2, style: "solid" }],
  ["mediumDashed", { width: 2, style: "dashed" }],
  ["mediumDashDot", { width: 2, style: "dashed" }],
  ["mediumDashDotDot", { width: 2, style: "dashed" }],
  ["slantDashDot", { width: 2, style: "dashed" }],
  ["thick", { width: 3, style: "solid" }],
  ["double", { width: 3, style: "double" }],
]);

const child = (parent: XmlElement | undefined, name: string) => parent?.children.find((item) => item.name === name);
const isTrue = (value: string | undefined) => value === "1" || value === "true";
/** `<b/>`는 켜짐, `<b val="0"/>`는 꺼짐이다. */
const isOn = (item: XmlElement | undefined) => !!item && isTrue(item.attrs.get("val") ?? "1");
const at = (own: string[], added: string[], id: number) => own[id] ?? added[id - own.length];

// 번호가 표 밖이면 빈 항목으로 다룬다. 화면은 기본 모양이 되고 원문은 그대로 남는다.
export const xfXml = (table: StyleTable, id: number) =>
  at(table.cellXfs, table.added.cellXfs, id) ?? `<${indexOf(table).prefix}xf/>`;
export const fontXml = (table: StyleTable, id: number) =>
  at(table.fonts, table.added.fonts, id) ?? `<${indexOf(table).prefix}font/>`;

function readFont(font: XmlElement): { name: string | null; size: number | null } {
  const size = Number(child(font, "sz")?.attrs.get("val"));
  return { name: decodeXString(child(font, "name")?.attrs.get("val") ?? "") || null, size: size > 0 ? size : null };
}

/** 문서의 기본 글꼴(첫 글꼴). 화면이 글자 크기의 비율과 열 너비를 잴 때 쓴다. */
export function defaultFont(table: StyleTable): { name: string | null; size: number } {
  const { name, size } = readFont(parseXml(fontXml(table, 0)));
  return { name, size: size ?? 11 };
}

function resolve(table: StyleTable, id: number): CellFormat {
  const xf = parseXml(xfXml(table, id));
  const idOf = (name: string) => Number(xf.attrs.get(name) ?? 0);
  const color = (item: XmlElement | undefined) => resolveColor(item, table.themeColors, indexOf(table).indexedColors);

  const font = parseXml(fontXml(table, idOf("fontId")));
  const { name, size } = readFont(font);
  const base = defaultFont(table);
  const underline = child(font, "u");

  // Excel은 채움 0번을 원문과 상관없이 "없음"으로 본다. 배경색을 지울 때 이 번호를 적는다.
  const fillId = idOf("fillId");
  const fillXml = fillId ? at(table.fills, table.added.fills, fillId) : undefined;
  const pattern = fillXml ? parseXml(fillXml).children[0] : undefined;
  const patternType = pattern?.attrs.get("patternType") ?? "none";
  // 무늬는 그리지 않고 바탕색만, 그라데이션은 첫 색만 보인다.
  const fill =
    pattern?.name === "gradientFill"
      ? child(pattern.children[0], "color")
      : patternType === "none"
        ? undefined
        : child(pattern, patternType === "solid" ? "fgColor" : "bgColor");

  const borderXml = table.borders[idOf("borderId")];
  const sides = borderXml ? parseXml(borderXml) : undefined;
  const border: CellFormat["border"] = {};
  for (const side of ["top", "right", "bottom", "left"] as const) {
    const item = child(sides, side);
    const line = LINES.get(item?.attrs.get("style"));
    if (line) border[side] = { ...line, color: color(child(item, "color")) };
  }

  const alignment = child(xf, "alignment")?.attrs;
  const formatId = idOf("numFmtId");
  const code =
    table.numFmts.get(formatId) ??
    table.added.numFmts.find(([added]) => added === formatId)?.[1] ??
    builtinFormat(formatId) ??
    "General";

  return {
    bold: isOn(child(font, "b")),
    italic: isOn(child(font, "i")),
    underline: !!underline && underline.attrs.get("val") !== "none",
    strike: isOn(child(font, "strike")),
    color: color(child(font, "color")),
    fill: color(fill),
    horizontal: HORIZONTAL.get(alignment?.get("horizontal")) ?? "general",
    vertical: VERTICAL.get(alignment?.get("vertical")) ?? "bottom",
    wrap: isTrue(alignment?.get("wrapText")),
    numberFormat: { ...describeFormat(code), code },
    fontName: name === base.name ? null : name,
    fontSize: size === base.size ? null : size,
    border,
  };
}

/** 서식 번호 → 화면용 서식. 돌려준 객체는 표가 함께 쓰므로 고치지 않는다. */
export function resolveFormat(table: StyleTable, id: number): CellFormat {
  return (table.resolved[id] ??= resolve(table, id));
}
