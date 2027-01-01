import { describe, expect, it } from "vitest";
import { ERROR_NAMES, KIND, readCell } from "../model/column-store";
import { formatIdAt, usedRange } from "../model/sheet";
import type { Sheet, Workbook } from "../model/types";
import { formatValue } from "../numfmt/format";
import { resolveFormat } from "../styles/resolve";
import { DROPPED_COUNTS, READABLE, REJECTED } from "../testing/fixtures";
import { FILL_COLORS } from "../testing/fixtures/colors";
import { type Parts, unzipFixture, zipFixture } from "../testing/zip-fixture";
import { getDropped, readXlsx } from "./read";

async function open(parts: Parts): Promise<Workbook> {
  const result = await readXlsx(new Blob([zipFixture(parts)]));
  if (!result.ok) throw new Error(JSON.stringify(result));
  return result.workbook;
}

/** 칸의 값을 사람이 적기 쉬운 꼴로. 빈 칸은 null, 오류는 이름이다. */
function at({ strings }: Workbook, sheet: Sheet, row: number, col: number): string | number | boolean | null {
  const { k, v } = readCell(sheet, row, col);
  if (k === KIND.text) return strings[v]!;
  if (k === KIND.boolean) return v === 1;
  if (k === KIND.error) return ERROR_NAMES[v]!;
  return k === KIND.number ? v : null;
}

function grid(workbook: Workbook, index = 0) {
  const sheet = workbook.sheets[index]!;
  const { r2, c2 } = usedRange(sheet)!;
  return Array.from({ length: r2 + 1 }, (_, r) => Array.from({ length: c2 + 1 }, (_, c) => at(workbook, sheet, r, c)));
}

const counts = (workbook: Workbook) => Object.fromEntries(getDropped(workbook).map(({ kind, count }) => [kind, count]));

describe("견본 읽기", () => {
  it("Excel 2016 꼴", async () => {
    const workbook = await open(READABLE.excel2016);
    const sheet = workbook.sheets[0]!;
    expect(workbook.sheets.map(({ name }) => name)).toEqual(["매출 & 비용"]);
    expect(grid(workbook)).toEqual([
      ["이름", "금액", null, null, null, null, null, null],
      ["사과", 1234.5, 46380, 0.125, true, "#N/A", -9876543, 0.1],
      ["이름", 1.0000000000000001e-7, 46380.75, null, false, null, null, null],
    ]);
    expect(readCell(sheet, 0, 7)).toEqual({ k: KIND.empty, v: 0, s: 3 });
    expect([1, 2, 3, 6, 7].map((c) => readCell(sheet, 1, c).s)).toEqual([0, 1, 2, 4, 5]);
    expect([...sheet.rowHeight.slice(0, 3)]).toEqual([30, 0, 0]);
    expect([...sheet.colWidth.slice(0, 5)]).toEqual([15.7109375, NaN, 10.42578125, 10.42578125, NaN]);
    expect([sheet.rowCount, sheet.colCount]).toEqual([53, 26]);
    expect(resolveFormat(workbook.styles, 3)).toMatchObject({ bold: true, color: "#FFFFFF", fill: "#1550A9", wrap: true });
    // 테마는 바이트 그대로 남는다
    const theme = unzipFixture(zipFixture(READABLE.excel2016)).find(({ name }) => name === "xl/theme/theme1.xml")!.data;
    expect(Buffer.from(workbook.themeXml!).equals(theme)).toBe(true);
    expect(getDropped(workbook)).toEqual([]);
  });

  it("수식 칸은 저장된 값이고 수식을 센다", async () => {
    const workbook = await open(READABLE.formulas);
    expect(grid(workbook)).toEqual([[1, 6], [2, "합계"], [3, true], [null, "#DIV/0!"], [null, 2], [null, 4]]);
    const sheetId = workbook.sheets[0]!.id;
    expect(getDropped(workbook)).toEqual([
      { kind: "formula", count: 7, sheetId },
      { kind: "formula-without-value", count: 1, sheetId },
    ]);
  });

  it("글자", async () => {
    const workbook = await open(READABLE.text);
    expect(grid(workbook)).toEqual([
      ["합계", " 안쪽"],
      ["합계", "안쪽 글자"],
      ["東京", "계산된 글자"],
      ["  앞뒤 공백 ", null],
      ["줄1\r\n줄2", null],
      ["_x000D_", null],
      ["", null],
      ['<b>&"한😀', null],
      ["두 조각", null],
    ]);
    const { v } = readCell(workbook.sheets[0]!, 1, 1);
    expect([...workbook.richStrings]).toEqual([
      [1, `<r><rPr><b/><sz val="11"/><color rgb="FFFF0000"/><rFont val="Calibri"/><family val="2"/></rPr><t>합</t></r><r><t>계</t></r>`],
      [8, `<r><t xml:space="preserve">두 </t></r><r><rPr><i/></rPr><t>조각</t></r>`],
      [v, `<r><rPr><b/></rPr><t xml:space="preserve">안쪽 </t></r><r><t>글자</t></r>`],
    ]);
  });

  it("1904 기준 날짜", async () => {
    const workbook = await open(READABLE.date1904);
    expect(workbook.date1904).toBe(true);
    const { code } = resolveFormat(workbook.styles, 1).numberFormat;
    const texts = [0, 1].map((r) => formatValue(readCell(workbook.sheets[0]!, r, 0).v, code, workbook.date1904));
    expect(texts[0]).toMatch(/2026/);
    expect(texts[1]).toMatch(/1904/);
  });

  it("너비·높이·줄 서식, 숨긴 줄은 펼치고 센다", async () => {
    const workbook = await open(READABLE.colsRows);
    const [first, second] = workbook.sheets as [Sheet, Sheet];
    expect([...first.colWidth.slice(0, 9)]).toEqual([12.5, 12.5, 12.5, NaN, NaN, 9.140625, 9.140625, 9.140625, 9.140625]);
    expect([first.colFormat[6], first.colFormat[7], first.colFormat[16383], first.colWidth[16383]]).toEqual([0, 1, 1, 9.140625]);
    expect([...first.rowHeight.slice(0, 8)]).toEqual([0, 33.75, 0, 0, 0, 0, 50, 0]);
    expect([...first.rowFormat.slice(0, 3)]).toEqual([0, 1, 0]);
    // 값이 있는 칸은 제 서식(0), 빈 칸은 행이나 열의 서식
    expect([formatIdAt(first, 1, 1), formatIdAt(first, 1, 2), formatIdAt(first, 0, 8)]).toEqual([0, 1, 1]);
    expect([first.defaultRowHeight, first.defaultColWidth, first.baseColWidth]).toEqual([15, null, 10]);
    expect([second.defaultRowHeight, second.defaultColWidth]).toEqual([21, 20]);
    expect([first.isDefaultRowHeightCustom, second.isDefaultRowHeightCustom]).toEqual([false, true]);
    expect(first.dropped).toEqual([
      { kind: "hidden-rows", count: 3, sheetId: first.id },
      { kind: "hidden-columns", count: 4, sheetId: first.id },
      { kind: "grouping", count: 4, sheetId: first.id },
    ]);
    // 적힌 두 줄 말고는 모두 숨어 있었다
    expect(second.dropped).toEqual([{ kind: "hidden-rows", count: 1048574, sheetId: second.id }]);
  });

  it("병합. 덮인 칸의 서식은 남는다", async () => {
    const workbook = await open(READABLE.merges);
    const sheet = workbook.sheets[0]!;
    expect(sheet.merges).toEqual([
      { r1: 0, c1: 0, r2: 1, c2: 2 },
      { r1: 0, c1: 3, r2: 2, c2: 3 },
      { r1: 4, c1: 1, r2: 4, c2: 2 },
    ]);
    expect(grid(workbook)).toEqual([
      [1, null, null, 4],
      [null, null, null, null],
      [3, null, null, null],
      [null, null, null, null],
      [null, true, null, null],
    ]);
    expect(readCell(sheet, 1, 2)).toEqual({ k: 0, v: 0, s: 1 });
    expect(getDropped(workbook)).toEqual([]);
  });

  it("테마 색과 색 번호", async () => {
    const [plain, own] = [await open(READABLE.colors), await open(READABLE.indexedColors)];
    const fillOf = (workbook: Workbook, color: string) =>
      resolveFormat(workbook.styles, readCell(workbook.sheets[0]!, FILL_COLORS.indexOf(color), 0).s).fill;
    expect(plain.styles.themeColors).toHaveLength(12);
    expect(fillOf(plain, `theme="4"`)).toBe(plain.styles.themeColors[4]);
    expect([fillOf(plain, `indexed="10"`), fillOf(own, `indexed="10"`)]).toEqual(["#FF0000", "#00000A"]);
    expect(fillOf(plain, `rgb="FF00B050"`)).toBe("#00B050");
  });

  it("빠지는 것 한 벌을 센다", async () => {
    const workbook = await open(READABLE.dropped);
    expect(workbook.sheets.map(({ name }) => name)).toEqual(["데이터", "숨김"]);
    expect(grid(workbook, 1)).toEqual([["품목", "수량"], ["숨은 시트의 값", 7]]);
    expect(counts(workbook)).toEqual(DROPPED_COUNTS);
    // 시트를 지우면 그 시트의 것도 목록에서 빠지게 시트마다 든다
    expect(workbook.dropped.map(({ kind }) => kind)).toEqual(["chart-sheet", "defined-name", "macro"]);
    expect(workbook.sheets[1]!.dropped.map(({ kind }) => kind)).toEqual(["hidden-sheet", "table"]);
  });

  it("해가 없는 것만 있으면 목록이 비었다", async () => {
    expect(getDropped(await open(READABLE.harmless))).toEqual([]);
  });

  it("다른 도구가 쓴 꼴", async () => {
    const workbook = await open(READABLE.otherTool);
    expect(workbook.sheets.map(({ name }) => name)).toEqual(["접두사", "자리 없음"]);
    const values = [["이름", 1.5, null, null], [true, -2000, null, null], [null, null, null, "끝"], [46380, 46380 + 64830 / 86400, null, null]];
    expect([grid(workbook, 0), grid(workbook, 1)]).toEqual([values, values]);
    const sheet = workbook.sheets[0]!;
    expect([sheet.colWidth[0], sheet.rowHeight[0], sheet.merges]).toEqual([20, 24, [{ r1: 2, c1: 0, r2: 2, c2: 1 }]]);
    expect(getDropped(workbook)).toEqual([]);
  });
});

describe("거절", () => {
  it.each(Object.entries(REJECTED))("%s", async (_, { file, code, reason, maxUncompressedBytes }) => {
    const limits = maxUncompressedBytes === undefined ? {} : { maxUncompressedBytes };
    const result = await readXlsx(new Blob([file]), { limits });
    expect(result).toMatchObject({ ok: false, code });
    if (reason) expect(result).toMatchObject({ detail: { reason } });
    if (code === "too-large") expect(result).toMatchObject({ detail: { limit: "uncompressedBytes" } });
  });
});
