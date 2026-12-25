import { expect, it } from "vitest";
import type { StyleTable } from "./types";
import { addString, blankWorkbook, DEFAULT_LIMITS, emptyWorkbook, findSheet } from "./workbook";

const styles: StyleTable = {
  sourceXml: "",
  fonts: [],
  fills: [],
  borders: [],
  numFmts: new Map(),
  cellXfs: [],
  added: { fonts: [], fills: [], numFmts: [], cellXfs: [] },
  themeColors: [],
  resolved: [],
};

it("빈 문서는 100행 × 26열 시트 한 장이고 받은 서식 표를 쓴다", () => {
  const workbook = blankWorkbook(styles);
  expect(workbook.sheets.map(({ name, rowCount, colCount }) => ({ name, rowCount, colCount }))).toEqual([
    { name: "Sheet1", rowCount: 100, colCount: 26 },
  ]);
  expect(workbook.styles).toBe(styles);
  expect(workbook.limits).toEqual({ maxFileBytes: 104_857_600, maxUncompressedBytes: 268_435_456, maxCells: 4_000_000, historyBytes: 67_108_864 });
  expect(workbook.sheets[0]).toMatchObject({ defaultRowHeight: 15, defaultColWidth: null, baseColWidth: 8 });
  expect(emptyWorkbook(styles).sheets).toEqual([]);
});

it("준 한계만 바꾸고, undefined는 한계를 없애지 않는다", () => {
  const { limits } = blankWorkbook(styles, { maxCells: 10, maxFileBytes: undefined });
  expect(limits).toEqual({ ...DEFAULT_LIMITS, maxCells: 10 });
});

it("문자열은 덧붙이고 번호를 준다", () => {
  const workbook = blankWorkbook(styles);
  expect([addString(workbook, "가"), addString(workbook, "가")]).toEqual([0, 1]);
  expect(workbook.strings).toEqual(["가", "가"]);
});

it("번호로 시트를 찾는다", () => {
  const workbook = blankWorkbook(styles);
  const [sheet] = workbook.sheets;
  expect(findSheet(workbook, sheet!.id)).toBe(sheet);
  expect(findSheet(workbook, -1)).toBeUndefined();
});
