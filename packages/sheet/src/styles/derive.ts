import { inheritedFormatId } from "../model/sheet";
import type { CellFormat, FormatPatch, NumberFormatSpec, Sheet, StyleTable } from "../model/types";
import { MAX_FORMATS } from "../model/workbook";
import { builtinId } from "../numfmt/builtin";
import { parseXml } from "../xml/decode";
import { withAttr, withChild } from "./edit";
import { indexOf } from "./parse";
import { fontXml, resolveFormat, xfXml } from "./resolve";

/** Excel이 쓰는 차례. */
const FONT_ORDER = "b i strike condense extend outline shadow u vertAlign sz color name family charset scheme".split(" ");
const XF_ORDER = ["alignment", "protection", "extLst"];
const FLAGS = [["bold", "b"], ["italic", "i"], ["strike", "strike"], ["underline", "u"]] as const;
const VERTICAL: Record<CellFormat["vertical"], string> = { top: "top", middle: "center", bottom: "bottom" };

/** 색이 아닌 글자를 그대로 쓰면 Excel이 못 여는 파일이 된다. */
function checkedColor(color: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new TypeError(`Color must be #RRGGBB: ${color}`);
  return color.toUpperCase();
}

function formatCode(spec: NumberFormatSpec): string {
  if (spec.kind === "general") return "General";
  if (spec.kind === "date") return "yyyy-mm-dd";
  if (spec.kind === "text") return "@";
  // Excel의 소수 자릿수는 0~30이다.
  const decimals = Math.min(30, Math.max(0, Math.trunc(spec.decimals) || 0));
  const fraction = decimals ? `.${"0".repeat(decimals)}` : "";
  return spec.kind === "percent" ? `0${fraction}%` : `${spec.comma ? "#,##0" : "0"}${fraction}`;
}

export function formatIdOf(table: StyleTable, code: string): number {
  const index = indexOf(table);
  const known = index.formatIds.get(code);
  if (known !== undefined) return known;
  const builtin = builtinId(code);
  // 파일이 내장 번호의 뜻을 바꿔 적었으면 쓰지 않는다.
  if (builtin !== undefined && !table.numFmts.has(builtin)) return builtin;
  // 사용자 형식의 번호는 164부터다.
  let id = 164;
  while (index.usedFormatIds.has(id)) id++;
  index.usedFormatIds.add(id);
  table.added.numFmts.push([id, code]);
  index.formatIds.set(code, id);
  return id;
}

/** 같은 항목이 있으면 그 번호, 없으면 덧붙이고 새 번호. */
function intern(ids: Map<string, number>, own: string[], added: string[], xml: string): number {
  const known = ids.get(xml);
  if (known !== undefined) return known;
  const id = own.length + added.push(xml) - 1;
  ids.set(xml, id);
  return id;
}

/**
 * 서식 `id`에서 `patch`만 바꾼 서식의 번호. 있던 항목은 고치지 않고 끝에 덧붙인다.
 * 바뀌는 것이 없으면 `id` 그대로다. 서식 수가 한계를 넘으면 null이다.
 */
export function derive(table: StyleTable, id: number, patch: FormatPatch): number | null {
  const { prefix: p, fontIds, fillIds } = indexOf(table);
  const source = xfXml(table, id);
  const { attrs, children } = parseXml(source);
  const now = resolveFormat(table, id);
  let xf = source;
  const setId = (name: string, value: number, apply: string) => {
    if (Number(attrs.get(name) ?? 0) !== value) xf = withAttr(withAttr(xf, name, value), apply, 1);
  };

  // 지금 보이는 것과 같으면 손대지 않는다. 겹밑줄이나 테마 색이 같은 값을 다시 준다고 사라지지 않게.
  const oldFont = fontXml(table, Number(attrs.get("fontId") ?? 0));
  let font = oldFont;
  for (const [key, name] of FLAGS)
    if (patch[key] !== undefined && patch[key] !== now[key])
      font = withChild(font, name, patch[key] ? `<${p}${name}/>` : "", FONT_ORDER);
  const color = patch.color == null ? patch.color : checkedColor(patch.color);
  if (color !== undefined && color !== now.color)
    font = withChild(font, "color", color ? `<${p}color rgb="FF${color.slice(1)}"/>` : "", FONT_ORDER);
  if (font !== oldFont) setId("fontId", intern(fontIds, table.fonts, table.added.fonts, font), "applyFont");

  const fill = patch.fill == null ? patch.fill : checkedColor(patch.fill);
  if (fill === null) setId("fillId", 0, "applyFill");
  else if (fill !== undefined && fill !== now.fill) {
    const xml = `<${p}fill><${p}patternFill patternType="solid"><${p}fgColor rgb="FF${fill.slice(1)}"/><${p}bgColor indexed="64"/></${p}patternFill></${p}fill>`;
    setId("fillId", intern(fillIds, table.fills, table.added.fills, xml), "applyFill");
  }

  if (patch.numberFormat) setId("numFmtId", formatIdOf(table, formatCode(patch.numberFormat)), "applyNumberFormat");

  const old = children.find((item) => item.name === "alignment");
  const oldAlignment = old ? source.slice(old.start, old.end) : `<${p}alignment/>`;
  let alignment = oldAlignment;
  // 화면에 `general`로 보이는 양쪽 맞춤 따위도 바꿀 수 있게 원문의 값과 견준다.
  if (patch.horizontal && patch.horizontal !== (old?.attrs.get("horizontal") ?? "general"))
    alignment = withAttr(alignment, "horizontal", patch.horizontal);
  if (patch.vertical && VERTICAL[patch.vertical] !== (old?.attrs.get("vertical") ?? "bottom"))
    alignment = withAttr(alignment, "vertical", VERTICAL[patch.vertical]);
  if (patch.wrap !== undefined && patch.wrap !== now.wrap) alignment = withAttr(alignment, "wrapText", patch.wrap ? 1 : 0);
  if (alignment !== oldAlignment) xf = withAttr(withChild(xf, "alignment", alignment, XF_ORDER), "applyAlignment", 1);

  if (xf === source) return id;
  return internXf(table, xf);
}

/** 서식 항목의 번호. 서식 수가 한계를 넘으면 null이다. */
export function internXf(table: StyleTable, xf: string): number | null {
  const { xfIds } = indexOf(table);
  if (!xfIds.has(xf) && table.cellXfs.length + table.added.cellXfs.length >= MAX_FORMATS) return null;
  return intern(xfIds, table.cellXfs, table.added.cellXfs, xf);
}

/**
 * 빈 칸에 적을 서식 번호. 행이나 열의 서식이 걸린 자리에 0을 적으면 빈 칸이 그 서식을 물려받으므로, 0번을 복제한 항목의 번호를 준다.
 * 값만 지울 때와 `derive`의 결과를 빈 칸에 적을 때 거친다.
 */
export function ownFormat(table: StyleTable, sheet: Sheet, row: number, col: number, id: number): number {
  if (id !== 0 || !inheritedFormatId(sheet, row, col)) return id;
  const index = indexOf(table);
  if (index.plainId === undefined) {
    const { cellXfs, added } = table;
    const all = [...cellXfs, ...added.cellXfs];
    const twin = all.indexOf(all[0]!, 1);
    // shortcut: 서식 65,535개를 꽉 채운 파일에는 복제할 자리가 없어 0을 그대로 준다. 그런 파일이 나오면 읽을 때 자리를 남긴다.
    index.plainId = twin > 0 ? twin : all.length < MAX_FORMATS ? cellXfs.length + added.cellXfs.push(all[0]!) - 1 : 0;
  }
  return index.plainId;
}
