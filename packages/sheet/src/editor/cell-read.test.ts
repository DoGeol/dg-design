import { expect, it } from "vitest";
import { ERROR_NAMES, KIND, writeCell } from "../model/column-store";
import { addString } from "../model/workbook";
import { createWorkbook } from "../styles/create-workbook";
import { derive } from "../styles/derive";
import { cellFormat, cellText, cellValue } from "./cell-read";

const workbook = createWorkbook();
const sheet = workbook.sheets[0]!;
const percent = derive(workbook.styles, 0, { numberFormat: { kind: "percent", decimals: 1 } })!;
const date = derive(workbook.styles, 0, { numberFormat: { kind: "date" }, bold: true })!;
const bothOf = (row: number) => [cellValue(workbook, sheet, row, 0), cellText(workbook, sheet, row, 0)];

it.each([
  ["빈 칸", KIND.empty, 0, 0, null, ""],
  ["숫자", KIND.number, 0.256, percent, 0.256, "25.6%"],
  ["글자", KIND.text, addString(workbook, "가\n나"), percent, "가\n나", "가\n나"],
  ["참", KIND.boolean, 1, 0, true, "TRUE"],
  ["거짓", KIND.boolean, 0, 0, false, "FALSE"],
  ["오류", KIND.error, ERROR_NAMES.indexOf("#N/A"), percent, "#N/A", "#N/A"],
  // 2026-12-25 13:30, 끝자리가 조금 모자란 수
  ["날짜", KIND.number, 46381.5625 - 1e-9, date, new Date(2026, 11, 25, 13, 30), "2026-12-25"],
  ["날짜로 못 읽는 수", KIND.number, -1, date, -1, "-1"],
])("%s", (_, k, v, s, value, text) => {
  writeCell(sheet, 0, 0, k, v, s);
  expect(bothOf(0)).toEqual([value, text]);
});

it("1904 기준 문서는 날짜가 4년 뒤다", () => {
  const old = createWorkbook();
  old.date1904 = true;
  const s = derive(old.styles, 0, { numberFormat: { kind: "date" } })!;
  writeCell(old.sheets[0]!, 0, 0, KIND.number, 1, s);
  expect(cellValue(old, old.sheets[0]!, 0, 0)).toEqual(new Date(1904, 0, 2));
  expect(cellText(old, old.sheets[0]!, 0, 0)).toBe("1904-01-02");
});

it("빈 칸은 행과 열의 서식을 물려받고, 배열이 없는 열도 읽힌다", () => {
  sheet.colFormat[9] = date;
  sheet.rowFormat[50] = percent;
  expect(cellFormat(workbook, sheet, 3, 9)).toMatchObject({ bold: true, numberFormat: { kind: "date" } });
  expect(cellFormat(workbook, sheet, 50, 9).numberFormat).toMatchObject({ kind: "percent", decimals: 1 });
  expect([cellValue(workbook, sheet, 3, 9), cellText(workbook, sheet, 3, 9)]).toEqual([null, ""]);
});
