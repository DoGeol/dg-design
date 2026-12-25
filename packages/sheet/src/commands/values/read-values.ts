import { cellText, cellValue } from "../../editor/cell-read";
import { usedRange } from "../../model/sheet";
import type { CellValue, Range, Sheet, SheetId, Workbook } from "../../model/types";
import { findSheet } from "../../model/workbook";

export function getSheets(workbook: Workbook): { id: SheetId; name: string; rowCount: number; colCount: number }[] {
  return workbook.sheets.map(({ id, name, rowCount, colCount }) => ({ id, name, rowCount, colCount }));
}

/** 값이 든 칸을 모두 담는 가장 작은 범위. 값이 없거나 그런 시트가 없으면 null. */
export function getUsedRange(workbook: Workbook, sheetId: SheetId): Range | null {
  const sheet = findSheet(workbook, sheetId);
  return sheet ? usedRange(sheet) : null;
}

type ReadCell<T> = (workbook: Workbook, sheet: Sheet, row: number, col: number) => T;

function readRange<T>(workbook: Workbook, sheetId: SheetId, range: Range | null | undefined, read: ReadCell<T>): T[][] {
  const sheet = findSheet(workbook, sheetId);
  if (!sheet || !range) return [];
  const { r1, c1, r2, c2 } = range;
  const rows: T[][] = [];
  for (let r = r1; r <= r2; r++) {
    const cells: T[] = [];
    for (let c = c1; c <= c2; c++) cells.push(read(workbook, sheet, r, c));
    rows.push(cells);
  }
  return rows;
}

/** 값. 날짜 서식의 숫자는 표에 보이는 시각이 로컬 시각인 `Date`다. 범위를 안 주면 쓰인 범위, 표 밖의 칸은 null이다. */
export function getValues(workbook: Workbook, sheetId: SheetId, range?: Range): CellValue[][] {
  return readRange(workbook, sheetId, range ?? getUsedRange(workbook, sheetId), cellValue);
}

/** 화면에 보이는 글자. */
export function getDisplayTexts(workbook: Workbook, sheetId: SheetId, range?: Range): string[][] {
  return readRange(workbook, sheetId, range ?? getUsedRange(workbook, sheetId), cellText);
}
