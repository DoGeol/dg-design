import { describe, expect, it } from "vitest";
import { KIND, cutColumns, cutRows, writeCell } from "../model/column-store";
import { createSheet } from "../model/sheet";
import type { Sheet, Workbook } from "../model/types";
import { derive } from "../styles/derive";
import { putText, sampleBook } from "./sample-book";
import { differences } from "./same-document";

it("따로 만든 같은 문서는 같다", () => {
  expect(differences(sampleBook(), sampleBook())).toEqual([]);
});

it("글자가 같으면 문자열 번호가 달라도 같다", () => {
  const other = sampleBook();
  putText(other, 0, 0, 1, "글자");
  expect(differences(sampleBook(), other)).toEqual([]);
});

describe("한 군데만 달라도 그 자리를 알려 준다", () => {
  const changes: [where: string, change: (workbook: Workbook, sheet: Sheet) => void][] = [
    ["날짜 기준", (workbook) => (workbook.date1904 = false)],
    ["테마", (workbook) => (workbook.themeXml = new Uint8Array([1]))],
    ["styles.xml", ({ styles }) => derive(styles, 0, { bold: true })],
    ["시트", ({ sheets }) => (sheets[1]!.name = "다른 이름")],
    ["시트", ({ sheets }) => sheets.push(createSheet("더"))],
    ["Sheet1!defaultRowHeight", (_, sheet) => (sheet.defaultRowHeight = 16)],
    ["Sheet1!defaultColWidth", (_, sheet) => (sheet.defaultColWidth = 9)],
    ["Sheet1!병합", (_, sheet) => sheet.merges.pop()],
    ["Sheet1!B열 너비", (_, sheet) => (sheet.colWidth[1] = NaN)],
    ["Sheet1!XFD열 서식", (_, sheet) => (sheet.colFormat[16_383] = 0)],
    ["Sheet1!21행 높이", (_, sheet) => (sheet.rowHeight[20] = 33)],
    ["Sheet1!25행 서식", (_, sheet) => (sheet.rowFormat[24] = 0)],
    ["Sheet1!A4", (_, sheet) => (sheet.cols[0]!.v[3] = 0.3)],
    ["Sheet1!A1", (_, sheet) => (sheet.cols[0]!.k[0] = KIND.boolean)],
    ["Sheet1!B3", (workbook) => putText(workbook, 0, 2, 1, "앞뒤")],
    ["Sheet1!D4", (_, sheet) => (sheet.cols[3]!.v[3] = sheet.cols[3]!.v[4]!)],
    ["Sheet1!C23", (_, sheet) => (sheet.cols[2]!.s[22] = 0)],
    ["Sheet1!Z100", (_, sheet) => writeCell(sheet, 99, 25, KIND.number, 1, 0)],
    ["Sheet1!A2", (_, sheet) => cutRows(sheet, 1, 1)],
    ["Sheet1!A1", (_, sheet) => cutColumns(sheet, 0, 1)],
  ];
  it.each(changes)("%s", (where, change) => {
    const other = sampleBook();
    change(other, other.sheets[0]!);
    for (const found of [differences(sampleBook(), other), differences(other, sampleBook())])
      expect(found.map((line) => line.slice(0, line.indexOf(": ")))).toContain(where);
  });
});
