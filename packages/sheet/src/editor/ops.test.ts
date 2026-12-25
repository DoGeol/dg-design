import { expect, it } from "vitest";
import { KIND, writeCell } from "../model/column-store";
import { createSheet } from "../model/sheet";
import { createWorkbook } from "../styles/create-workbook";
import { applyOp, opBytes } from "./ops";

it("지운 줄의 자료를 센다. 자리만 적은 조각은 세지 않는다", () => {
  const workbook = createWorkbook();
  const sheet = workbook.sheets[0]!;
  for (const c of [0, 3]) writeCell(sheet, 5, c, KIND.number, 1, 0);
  const undoRows = applyOp(workbook, { type: "rows", sheetId: sheet.id, at: 0, cut: 50 });
  expect(opBytes(workbook, undoRows)).toBeGreaterThanOrEqual(2 * 50 * 11 + 50 * 10);
  expect(opBytes(workbook, applyOp(workbook, undoRows))).toBe(0);
  const undoCols = applyOp(workbook, { type: "cols", sheetId: sheet.id, at: 0, cut: 1 });
  expect(opBytes(workbook, undoCols)).toBeGreaterThanOrEqual(100 * 11 + 10);
});

it("시트는 문서에서 빠진 것만 센다", () => {
  const workbook = createWorkbook();
  const sheet = createSheet("큰 시트", 1000);
  writeCell(sheet, 0, 0, KIND.number, 1, 0);
  const undoAdd = applyOp(workbook, { type: "sheets", sheets: [...workbook.sheets, sheet] });
  expect(opBytes(workbook, undoAdd)).toBe(0);
  const redoAdd = applyOp(workbook, undoAdd);
  expect(opBytes(workbook, redoAdd)).toBeGreaterThanOrEqual(1000 * 21 + 16_384 * 10);
});
