import { describe, expect, it } from "vitest";
import { KIND, writeCell } from "../model/column-store";
import { createSheet, formatIdAt } from "../model/sheet";
import type { FormatPatch, StyleTable } from "../model/types";
import { checkStyles } from "../testing/check-styles";
import { READABLE } from "../testing/fixtures";
import { FILL_COLORS } from "../testing/fixtures/colors";
import { MAIN, PLAIN_STYLES, XML } from "../testing/fixtures/base";
import { THEME_XML } from "../testing/fixtures/theme";
import { parseXml as strictParse } from "../testing/xml-tree";
import { createWorkbook } from "./create-workbook";
import { derive, ownFormat } from "./derive";
import { DEFAULT_STYLES, parseStyles } from "./parse";
import { defaultFont, resolveFormat } from "./resolve";
import { serializeStyles } from "./serialize";

const EXCEL = String(READABLE.excel2016["xl/styles.xml"]);
const COLORS = String(READABLE.colors["xl/styles.xml"]);

/** 검사기가 본 문제. `original`이 있으면 기존 항목이 글자 그대로인지도 본다. */
function issuesOf(xml: string, original?: string): string[] {
  const issues: string[] = [];
  checkStyles({ root: strictParse(xml), source: xml }, original, (code, message) => issues.push(`${code}: ${message}`));
  return issues;
}

const must = (table: StyleTable, id: number, patch: FormatPatch) => {
  const next = derive(table, id, patch);
  expect(next).not.toBeNull();
  return next!;
};
const addedCounts = ({ added }: StyleTable) => [added.fonts, added.fills, added.numFmts, added.cellXfs].map((list) => list.length);

/** 안쪽만 적은 styles.xml. */
const sheetOf = (inner: string) => `${XML}<styleSheet ${MAIN}>${inner}</styleSheet>`;
const FILLS = `<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>`;

describe("서식 풀기", () => {
  it("Excel이 쓴 꼴의 글꼴·채움·테두리·정렬을 읽는다", () => {
    const table = parseStyles(EXCEL, THEME_XML);
    expect(resolveFormat(table, 0)).toEqual({
      bold: false, italic: false, underline: false, strike: false,
      color: "#101010", fill: null, horizontal: "general", vertical: "bottom", wrap: false,
      numberFormat: { kind: "general", decimals: 0, comma: false, code: "General" },
      fontName: null, fontSize: null, border: {},
    });
    expect(resolveFormat(table, 3)).toEqual({
      bold: true, italic: true, underline: true, strike: true,
      color: "#FFFFFF", fill: "#1550A9", horizontal: "center", vertical: "top", wrap: true,
      numberFormat: { kind: "general", decimals: 0, comma: false, code: "General" },
      fontName: "맑은 고딕", fontSize: 14,
      border: {
        top: { width: 3, style: "double", color: null },
        right: { width: 2, style: "solid", color: "#FF0000" },
        bottom: { width: 1, style: "dashed", color: "#4472C4" },
        left: { width: 1, style: "solid", color: null },
      },
    });
    expect(defaultFont(table)).toEqual({ name: "Calibri", size: 11 });
  });

  it("숫자 형식의 종류와 코드를 읽는다", () => {
    const table = parseStyles(EXCEL, THEME_XML);
    expect([1, 2, 4, 5].map((id) => resolveFormat(table, id).numberFormat)).toEqual([
      { kind: "date", decimals: 0, comma: false, code: "yyyy\\-mm\\-dd" },
      { kind: "percent", decimals: 2, comma: false, code: "0.00%" },
      { kind: "number", decimals: 0, comma: true, code: "#,##0" },
      expect.objectContaining({ kind: "other", code: `[>=1000]#\\ ?/?;[Red]"작음"` }),
    ]);
  });

  it("테마 번호·tint·색 번호·rgb를 푼다", () => {
    const table = parseStyles(COLORS, THEME_XML);
    const fills = FILL_COLORS.map((_, i) => resolveFormat(table, i + 1).fill);
    expect(fills.slice(0, 12)).toEqual([
      "#FEFEFE", "#101010", "#E7E6E6", "#1F3864", "#4472C4", "#ED7D31",
      "#A5A5A5", "#FFC000", "#5B9BD5", "#70AD47", "#0563C1", "#954F72",
    ]);
    // 기억한 Excel의 값: 4472C4의 40% 밝게는 8EA9DB, 25% 어둡게는 2F5597(±1)이다.
    expect(fills.slice(12, 14)).toEqual(["#8FAADC", "#2F5597"]);
    expect(fills.slice(16)).toEqual(["#FF0000", "#C0C0C0", "#00B050", "#C00000"]);
    // 글꼴 색 auto="1"은 기본 글자색이다.
    expect(resolveFormat(table, 3).color).toBeNull();
  });

  it("파일이 바꿔 적은 색 번호 표를 따르고, 테마가 없으면 테마 색은 자동이다", () => {
    const table = parseStyles(String(READABLE.indexedColors["xl/styles.xml"]), null);
    expect([5, 17, 18].map((id) => resolveFormat(table, id).fill)).toEqual([null, "#00000A", "#000016"]);
  });

  it("꺼진 표시, 겹밑줄, 무늬, 그라데이션, 양쪽 맞춤", () => {
    const fills = [
      `<patternFill patternType="none"><fgColor rgb="FF111111"/></patternFill>`,
      `<patternFill patternType="gray125"/>`,
      `<patternFill patternType="darkGrid"><fgColor rgb="FF111111"/><bgColor rgb="FF222222"/></patternFill>`,
      `<gradientFill degree="90"><stop position="0"><color rgb="FF333333"/></stop><stop position="1"><color rgb="FF444444"/></stop></gradientFill>`,
      `<patternFill patternType="solid"><fgColor rgb="FF12345"/></patternFill>`,
    ];
    const table = parseStyles(
      sheetOf(
        `<fonts count="2"><font><sz val="10"/></font><font><b val="0"/><i val="true"/><u val="double"/><strike val="false"/></font></fonts><fills count="5">${fills.map((fill) => `<fill>${fill}</fill>`).join("")}</fills><cellXfs count="6">${fills.map((_, i) => `<xf fontId="1" fillId="${i}"/>`).join("")}<xf numFmtId="999" fontId="9" fillId="9" borderId="9"><alignment horizontal="justify" vertical="distributed"/></xf></cellXfs>`,
      ),
      null,
    );
    expect(fills.map((_, i) => resolveFormat(table, i).fill)).toEqual([null, null, "#222222", "#333333", null]);
    expect(resolveFormat(table, 0)).toMatchObject({ bold: false, italic: true, underline: true, strike: false, fontSize: null });
    // 번호가 표 밖이면 기본 모양이다.
    expect(resolveFormat(table, 5)).toMatchObject({
      bold: false, fill: null, border: {}, horizontal: "general", vertical: "middle", numberFormat: { kind: "general" },
    });
  });
});

it("채움 0번은 원문이 무엇이든 채움 없음이다. 배경색을 지우면 색이 사라진다", () => {
  const solid = (rgb: string) => `<fill><patternFill patternType="solid"><fgColor rgb="${rgb}"/><bgColor indexed="64"/></patternFill></fill>`;
  const table = parseStyles(
    PLAIN_STYLES.replace(/<fills.*<\/fills>/, `<fills count="3">${solid("FF000000")}${solid("FF111111")}${solid("FFC0C0C0")}</fills>`).replace(`xfId="0"/></cellXfs>`, `xfId="0"/><xf fillId="2"/></cellXfs>`),
    null,
  );
  expect([0, 1, must(table, 1, { fill: null })].map((id) => resolveFormat(table, id).fill)).toEqual([null, "#C0C0C0", null]);
  // 예약된 0·1번과 원문이 같은 색을 줘도 새 항목을 쓴다
  for (const fill of ["#000000", "#111111"]) expect(resolveFormat(table, must(table, 0, { fill })).fill).toBe(fill);
  expect(table.added.fills).toEqual([solid("FF000000"), solid("FF111111")]);
});

describe("파생", () => {
  it("바꾼 것만 바뀌고 나머지는 남는다", () => {
    const table = parseStyles(EXCEL, THEME_XML);
    const patch: FormatPatch = {
      bold: false, italic: false, underline: false, strike: false, color: "#ff8800", fill: "#ffee00",
      horizontal: "right", vertical: "middle", wrap: false, numberFormat: { kind: "number", decimals: 3, comma: true },
    };
    const before = resolveFormat(table, 3);
    const id = must(table, 3, patch);
    expect(id).toBe(6);
    expect(resolveFormat(table, id)).toEqual({
      ...before, ...patch, color: "#FF8800", fill: "#FFEE00",
      numberFormat: { kind: "number", decimals: 3, comma: true, code: "#,##0.000" },
    });
    expect(resolveFormat(table, 3)).toBe(before);
    expect(table.added.cellXfs).toEqual([
      `<xf numFmtId="166" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyNumberFormat="1"><alignment horizontal="right" vertical="center" wrapText="0"/></xf>`,
    ]);
  });

  it("새 글꼴의 자식은 Excel의 차례로 들어간다", () => {
    const table = parseStyles(EXCEL, THEME_XML);
    let id = 0;
    for (const patch of [{ underline: true }, { strike: true }, { italic: true }, { bold: true }]) id = must(table, id, patch);
    expect(table.added.fonts.at(-1)).toBe(
      `<font><b/><i/><strike/><u/><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font>`,
    );
    must(table, id, { color: "#123456" });
    expect(table.added.fonts.at(-1)).toContain(`<sz val="11"/><color rgb="FF123456"/><name`);
    must(table, id, { color: null });
    expect(table.added.fonts.at(-1)).toContain(`<sz val="11"/><name`);
  });

  it("껐다 켜도, 다른 칸에 같은 것을 줘도 항목이 늘지 않는다", () => {
    const table = parseStyles(EXCEL, THEME_XML);
    const patches: FormatPatch[] = [
      { bold: true, fill: "#FFFF00", horizontal: "center", numberFormat: { kind: "percent", decimals: 1 } },
      { bold: false, fill: null, horizontal: "general", numberFormat: { kind: "general" } },
    ];
    let id = 0;
    for (const patch of patches) id = must(table, id, patch);
    const counts = addedCounts(table);
    expect(counts).toEqual([1, 1, 1, 2]);
    for (let i = 0; i < 6; i++) id = must(table, id, patches[i % 2]!);
    expect(addedCounts(table)).toEqual(counts);
  });

  it("지금과 같은 값을 주면 번호가 그대로다", () => {
    const table = parseStyles(COLORS, THEME_XML);
    for (const id of [0, 5, 13]) {
      const { bold, italic, underline, strike, color, fill, horizontal, vertical, wrap } = resolveFormat(table, id);
      expect(derive(table, id, { bold, italic, underline, strike, color, fill, horizontal, vertical, wrap })).toBe(id);
      expect(derive(table, id, { bold: undefined, fill: undefined, color: undefined })).toBe(id);
    }
    expect(addedCounts(table)).toEqual([0, 0, 0, 0]);
  });

  it("보호와 정렬의 다른 속성을 남기고, general로 보이던 양쪽 맞춤도 바꾼다", () => {
    const xf = `<xf numFmtId="0" fontId="0" fillId="1" borderId="0" quotePrefix='1'><alignment horizontal="justify" textRotation="45"/><protection locked="0"/></xf>`;
    const table = parseStyles(PLAIN_STYLES.replace(`xfId="0"/></cellXfs>`, `xfId="0"/>${xf}<xf><protection locked="0"/></xf></cellXfs>`), null);
    must(table, 1, { horizontal: "general", fill: null });
    must(table, 2, { wrap: true });
    expect(table.added.cellXfs).toEqual([
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" quotePrefix='1' applyFill="1" applyAlignment="1"><alignment horizontal="general" textRotation="45"/><protection locked="0"/></xf>`,
      `<xf applyAlignment="1"><alignment wrapText="1"/><protection locked="0"/></xf>`,
    ]);
  });

  it("숫자 형식은 내장 번호를 먼저 쓰고, 있는 형식을 다시 쓴다", () => {
    const table = parseStyles(EXCEL, null);
    const formatOf = (numberFormat: FormatPatch["numberFormat"], from = 0) => {
      const id = must(table, from, { numberFormat });
      const xml = [...table.cellXfs, ...table.added.cellXfs][id]!;
      return [Number(/numFmtId="(\d+)"/.exec(xml)![1]), resolveFormat(table, id).numberFormat.code];
    };
    const number = (decimals: number, comma: boolean) => formatOf({ kind: "number", decimals, comma });
    expect([number(0, false), number(2, false), number(0, true), number(2, true)]).toEqual([[1, "0"], [2, "0.00"], [3, "#,##0"], [4, "#,##0.00"]]);
    expect(formatOf({ kind: "percent", decimals: 0 })).toEqual([9, "0%"]);
    expect(formatOf({ kind: "percent", decimals: 2 })).toEqual([10, "0.00%"]);
    expect(formatOf({ kind: "general" }, 2)).toEqual([0, "General"]);
    expect(formatOf({ kind: "date" })).toEqual([166, "yyyy-mm-dd"]);
    expect(formatOf({ kind: "date" }, 2)).toEqual([166, "yyyy-mm-dd"]);
    expect(number(-1, false)).toEqual([1, "0"]);
    expect(number(99, false)[1]).toBe(`0.${"0".repeat(30)}`);
  });

  it("파일이 내장 번호의 뜻을 바꿨으면 그 번호를 쓰지 않는다", () => {
    const table = parseStyles(PLAIN_STYLES.replace("<fonts", `<numFmts count="1"><numFmt numFmtId="3" formatCode="0.0"/></numFmts><fonts`), null);
    const id = must(table, 0, { numberFormat: { kind: "number", decimals: 0, comma: true } });
    expect(table.added.numFmts).toEqual([[164, "#,##0"]]);
    expect(resolveFormat(table, id).numberFormat.code).toBe("#,##0");
  });

  it("정의 없이 쓰이던 번호를 새 형식에 주지 않는다", () => {
    const source = PLAIN_STYLES.replace(`xfId="0"/></cellXfs>`, `xfId="0"/><xf numFmtId="164"/><xf numFmtId="4294967295"/></cellXfs>`)
      .replace(`<xf numFmtId="0"`, `<xf numFmtId="165"`)
      .replace("</cellStyles>", `</cellStyles><dxfs count="1"><dxf><numFmt numFmtId="166" formatCode="0"/></dxf></dxfs>`);
    const table = parseStyles(source, null);
    must(table, 0, { numberFormat: { kind: "date" } });
    must(table, 0, { numberFormat: { kind: "percent", decimals: 1 } });
    expect(table.added.numFmts).toEqual([[167, "yyyy-mm-dd"], [168, "0.0%"]]);
    expect(resolveFormat(table, 1).numberFormat.code).toBe("General");
  });

  it("서식이 걸린 행·열의 빈 칸에는 0 대신 모양이 같은 번호를 준다", () => {
    const table = parseStyles(PLAIN_STYLES, null);
    const sheet = createSheet("표");
    const yellow = must(table, 0, { fill: "#FFFF00" });
    sheet.colFormat[1] = yellow;
    sheet.rowFormat[2] = yellow;
    expect(ownFormat(table, sheet, 0, 0, 0)).toBe(0);
    expect(ownFormat(table, sheet, 0, 1, yellow)).toBe(yellow);
    const plain = ownFormat(table, sheet, 0, 1, 0);
    expect(resolveFormat(table, plain)).toEqual(resolveFormat(table, 0));
    writeCell(sheet, 0, 1, KIND.empty, 0, plain);
    expect(formatIdAt(sheet, 0, 1)).toBe(plain);
    // 한 번만 덧붙이고, 다시 읽은 파일에서는 있던 것을 찾아 쓴다
    expect(ownFormat(table, sheet, 2, 0, 0)).toBe(plain);
    expect(table.added.cellXfs).toHaveLength(2);
    const again = parseStyles(serializeStyles(table), null);
    expect(ownFormat(again, sheet, 0, 1, 0)).toBe(plain);
    expect(again.added.cellXfs).toEqual([]);
  });

  it("서식이 65,535개면 새 서식은 거절하고 있는 서식은 준다", () => {
    const xfs = Array.from({ length: 65_534 }, (_, i) => `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" n="${i}"/>`);
    const table = parseStyles(PLAIN_STYLES.replace(/<cellXfs.*<\/cellXfs>/, `<cellXfs>${xfs.join("")}</cellXfs>`), null);
    expect(derive(table, 0, { bold: true })).toBe(65_534);
    expect(derive(table, 0, { italic: true })).toBeNull();
    expect(derive(table, 0, { bold: true })).toBe(65_534);
    expect(table.cellXfs.length + table.added.cellXfs.length).toBe(65_535);
  });

  it("#RRGGBB가 아닌 색은 파일에 들어가기 전에 던진다", () => {
    const { styles } = createWorkbook();
    for (const color of ["red", "#fff", "", `#112233"/><x`]) {
      expect(() => derive(styles, 0, { color })).toThrow(TypeError);
      expect(() => derive(styles, 0, { fill: color })).toThrow(TypeError);
    }
    expect(addedCounts(styles)).toEqual([0, 0, 0, 0]);
  });
});

describe("덧붙여 쓰기", () => {
  const ALL: FormatPatch = {
    bold: true, italic: true, underline: true, strike: true, color: "#112233", fill: "#445566",
    horizontal: "left", vertical: "top", wrap: true, numberFormat: { kind: "date" },
  };

  it("바꾼 것이 없으면 원문 그대로다", () => {
    for (const [name, parts] of Object.entries(READABLE)) {
      const source = String(parts["xl/styles.xml" as keyof typeof parts]);
      expect(serializeStyles(parseStyles(source, null)), name).toBe(source);
    }
  });

  it("견본마다 기존 항목이 글자 그대로고, 다시 읽으면 같다", () => {
    for (const [name, parts] of Object.entries(READABLE)) {
      const source = String(parts["xl/styles.xml" as keyof typeof parts]);
      const table = parseStyles(source, THEME_XML);
      const ids = [...table.cellXfs.keys()];
      const made = ids.flatMap((id) => [must(table, id, ALL), must(table, id, { bold: true }), must(table, id, { numberFormat: { kind: "percent", decimals: 4 } })]);
      const xml = serializeStyles(table);
      expect(issuesOf(xml, source), name).toEqual([]);
      const again = parseStyles(xml, THEME_XML);
      for (const id of [...ids, ...made]) expect(resolveFormat(again, id), `${name} ${id}`).toEqual(resolveFormat(table, id));
      expect(serializeStyles(again), name).toBe(xml);
    }
  });

  it("틀린 count, 없는 count, 스스로 닫힌 묶음, 들여쓰기, BOM", () => {
    const source = `\ufeff<?xml version="1.0"?>\n<styleSheet ${MAIN}>\n  <!-- 색 -->\n  <numFmts count="0" />\n  <fonts count='7'>\n    <font>\n      <name val="가&amp;나"/>\n    </font>\n  </fonts>\n  ${FILLS}\n  <borders count="1"><border/></borders>\n  <cellXfs>\n    <xf />\n  </cellXfs>\n</styleSheet>\n`;
    const table = parseStyles(source, null);
    expect(must(table, 0, ALL)).toBe(1);
    const xml = serializeStyles(table);
    expect(xml).toContain(`<numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy-mm-dd"/></numFmts>`);
    expect(xml).toContain(`<fonts count="2">\n    <font>\n      <name val="가&amp;나"/>\n    </font>\n  <font>`);
    expect(xml).toContain(`<cellXfs count="2">\n    <xf />\n  <xf fontId="1"`);
    expect(xml.startsWith(`\ufeff<?xml version="1.0"?>\n<styleSheet`)).toBe(true);
    expect(issuesOf(xml.slice(1), source.slice(1).replace("count='7'", `count="1"`))).toEqual([]);
    expect(resolveFormat(parseStyles(xml, null), 1)).toEqual(resolveFormat(table, 1));
  });

  it("접두사가 붙은 파일에는 덧붙이는 것에도 접두사를 붙인다", () => {
    const source = PLAIN_STYLES.replace(MAIN, MAIN.replace("xmlns=", "xmlns:x=")).replace(/<(\/?)(?=[a-zA-Z])/g, "<$1x:");
    const table = parseStyles(source, null);
    const id = must(table, 0, ALL);
    const xml = serializeStyles(table);
    expect(xml.match(/<\/?(?!x:|\/|\?)/g)).toBeNull();
    expect(issuesOf(xml, source)).toEqual([]);
    expect(resolveFormat(parseStyles(xml, null), id)).toEqual(resolveFormat(table, id));
  });

  it("묶음이 없는 파일은 제자리에 새로 만들고, 처음 덧붙인 것이 기본 서식이 되지 않는다", () => {
    for (const inner of [`<cellStyles count="1"><cellStyle name="Normal" xfId="0"/></cellStyles>`, `<fills count="1"><fill><patternFill patternType="none"/></fill></fills><dxfs/>`]) {
      const source = sheetOf(inner);
      const table = parseStyles(source, null);
      const plain = resolveFormat(table, 0);
      const id = must(table, 0, ALL);
      expect(id).toBe(1);
      const xml = serializeStyles(table);
      expect(issuesOf(xml, source)).toEqual([]);
      const again = parseStyles(xml, null);
      expect(resolveFormat(again, 0)).toEqual(plain);
      expect(resolveFormat(again, id)).toEqual(resolveFormat(table, id));
    }
  });

  it("빈 styleSheet는 기본 styles로 바꾸고, 다른 뿌리는 거절한다", () => {
    expect(parseStyles(`<styleSheet ${MAIN}/>`, null).sourceXml).toBe(DEFAULT_STYLES);
    expect(() => parseStyles("<worksheet/>", null)).toThrow("Not a style sheet");
  });
});

describe("createWorkbook", () => {
  it("빈 시트 한 장과 규칙에 맞는 기본 styles를 준다", () => {
    const workbook = createWorkbook({ limits: { maxCells: 10 } });
    expect(workbook.sheets.map(({ rowCount, colCount }) => [rowCount, colCount])).toEqual([[100, 26]]);
    expect(workbook.limits.maxCells).toBe(10);
    expect(serializeStyles(workbook.styles)).toBe(DEFAULT_STYLES);
    expect(issuesOf(DEFAULT_STYLES)).toEqual([]);
    expect(defaultFont(workbook.styles)).toEqual({ name: "Calibri", size: 11 });
  });

  it("문서마다 서식 표가 따로다", () => {
    const [a, b] = [createWorkbook(), createWorkbook()];
    derive(a.styles, 0, { bold: true });
    expect(b.styles.added.cellXfs).toEqual([]);
    expect(derive(b.styles, 0, { italic: true })).toBe(1);
  });
});
