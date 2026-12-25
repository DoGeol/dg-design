import type { StyleTable } from "../model/types";
import { decodeXString, parseXml } from "../xml/decode";
import { XmlError } from "../xml/scan";
import { readIndexedColors, readThemeColors } from "./colors";

/** 새 문서의 styles.xml. styles.xml이 없는 파일에도 쓴다. */
export const DEFAULT_STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

const ORDER = "numFmts fonts fills borders cellStyleXfs cellXfs cellStyles dxfs tableStyles colors extLst".split(" ");

/** 덧붙일 수 있는 묶음. 스키마의 차례다. */
export const SECTIONS = ["numFmts", "fonts", "fills", "cellXfs"] as const;

/** 원문에서 묶음이 있는 자리. 없는 묶음은 들어갈 자리에 빈 구간으로 둔다. */
interface Section {
  start: number;
  end: number;
  /** 실제 자식 수. `count` 속성이 틀린 파일이 있다. */
  count: number;
}

/** 서식 표에 딸린 찾아보기. 공개 타입에 넣지 않는다. */
interface StyleIndex {
  /** 원문이 쓰는 접두사(`x:` 따위). 덧붙이는 요소에도 붙인다. */
  prefix: string;
  sections: Record<(typeof SECTIONS)[number], Section>;
  indexedColors: string[];
  /** 항목의 원문 → 번호. 같은 항목을 다시 쓴다. */
  fontIds: Map<string, number>;
  fillIds: Map<string, number>;
  xfIds: Map<string, number>;
  /** 형식 코드 → 번호. */
  formatIds: Map<string, number>;
  /** 파일 어디에서든 쓰는 형식 번호. 정의가 없는 번호도 든다. */
  usedFormatIds: Set<number>;
  /** 0번과 모양이 같은 다른 번호. `ownFormat`이 처음 쓸 때 정한다. */
  plainId?: number;
}

const indexes = new WeakMap<StyleTable, StyleIndex>();

/** `parseStyles`가 만든 표에만 있다. */
export function indexOf(table: StyleTable): StyleIndex {
  return indexes.get(table)!;
}

function idsOf(items: readonly string[]): Map<string, number> {
  const ids = new Map<string, number>();
  items.forEach((item, id) => {
    if (!ids.has(item)) ids.set(item, id);
  });
  return ids;
}

/** styles.xml과 theme1.xml의 글자 → 서식 표. 깨졌으면 `XmlError`를 던진다. */
export function parseStyles(sourceXml: string, themeXml: string | null): StyleTable {
  const root = parseXml(sourceXml);
  if (root.name !== "styleSheet") throw new XmlError("Not a style sheet");
  // 지킬 것이 없고, `<styleSheet/>`에는 묶음을 끼울 자리도 없다.
  if (!root.children.length) return parseStyles(DEFAULT_STYLES, themeXml);

  const prefix = /^<([^\s/>]+:)?/.exec(sourceXml.slice(root.start))![1] ?? "";
  const find = (name: string) => root.children.find((item) => item.name === name);
  const section = (name: string): Section => {
    const own = find(name);
    if (own) return { start: own.start, end: own.end, count: own.children.length };
    const at = root.children.find((item) => ORDER.indexOf(item.name) > ORDER.indexOf(name))?.start ?? root.innerEnd;
    return { start: at, end: at, count: 0 };
  };
  const rawItems = (name: string) => find(name)?.children.map((item) => sourceXml.slice(item.start, item.end)) ?? [];

  const numFmts = new Map<number, string>();
  for (const { attrs } of find("numFmts")?.children ?? []) {
    const id = Number(attrs.get("numFmtId") ?? NaN);
    if (Number.isInteger(id)) numFmts.set(id, decodeXString(attrs.get("formatCode") ?? ""));
  }

  const p = prefix;
  const fonts = rawItems("fonts");
  const fills = rawItems("fills");
  const cellXfs = rawItems("cellXfs");
  const reservedFills = ["none", "gray125"].map((type) => `<${p}fill><${p}patternFill patternType="${type}"/></${p}fill>`);
  const table: StyleTable = {
    sourceXml,
    fonts,
    fills,
    borders: rawItems("borders"),
    numFmts,
    cellXfs,
    // 기본 자리가 빈 파일은 먼저 채운다. 안 그러면 처음 덧붙인 것이 문서 전체의 기본 서식이 된다.
    added: {
      fonts: fonts.length ? [] : [`<${p}font/>`],
      fills: reservedFills.slice(fills.length),
      numFmts: [],
      cellXfs: cellXfs.length ? [] : [`<${p}xf numFmtId="0" fontId="0" fillId="0"/>`],
    },
    themeColors: themeXml === null ? [] : readThemeColors(themeXml),
    resolved: [],
  };

  const formatIds = new Map<string, number>();
  for (const [id, code] of numFmts) if (!formatIds.has(code)) formatIds.set(code, id);
  // 정의가 빠진 번호를 쓰는 파일이 있다. 새 형식이 그 번호를 받으면 손대지 않은 칸의 모양이 바뀐다.
  const usedFormatIds = new Set(numFmts.keys());
  for (const name of ["cellStyleXfs", "cellXfs", "dxfs"])
    for (const item of find(name)?.children ?? [])
      for (const { attrs } of [item, ...item.children]) usedFormatIds.add(Number(attrs.get("numFmtId")));
  indexes.set(table, {
    prefix,
    sections: { numFmts: section("numFmts"), fonts: section("fonts"), fills: section("fills"), cellXfs: section("cellXfs") },
    indexedColors: readIndexedColors(find("colors")),
    fontIds: idsOf([...fonts, ...table.added.fonts]),
    // 0·1번은 Excel이 원문을 보지 않는 자리다. 원문이 같은 색을 줘도 이 번호를 쓰지 않게 비워 둔다.
    fillIds: idsOf(["", "", ...[...fills, ...table.added.fills].slice(2)]),
    xfIds: idsOf([...cellXfs, ...table.added.cellXfs]),
    formatIds,
    usedFormatIds,
  });
  return table;
}
