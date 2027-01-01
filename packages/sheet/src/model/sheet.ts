import { MAX_COLS, MAX_ROWS } from "./address";
import { ensureRows } from "./column-store";
import type { Range, Sheet } from "./types";

const SPARE_ROWS = 50;
const SPARE_COLS = 5;
const MIN_COLS = 26;

let lastSheetId = 0;

/** 빈 시트. 번호는 문서와 상관없이 늘 새것이라, 지운 시트를 되돌려도 겹치지 않는다. */
export function createSheet(name: string, rowCount = 100, colCount = MIN_COLS): Sheet {
  return {
    id: ++lastSheetId,
    name,
    rowCount,
    colCount,
    rowCap: rowCount,
    cols: new Array<undefined>(colCount).fill(undefined),
    rowHeight: new Float64Array(rowCount),
    rowFormat: new Uint16Array(rowCount),
    colWidth: new Float64Array(MAX_COLS).fill(NaN),
    colFormat: new Uint16Array(MAX_COLS),
    defaultRowHeight: 15,
    isDefaultRowHeightCustom: false,
    defaultColWidth: null,
    baseColWidth: 8,
    merges: [],
    dropped: [],
  };
}

/** 칸에 걸린 서식 번호. 빈 칸은 행, 열의 서식을 차례로 물려받는다. */
export function formatIdAt(sheet: Sheet, row: number, col: number): number {
  const column = sheet.cols[col];
  const own = column?.s[row] ?? 0;
  if (own !== 0 || column?.k[row]) return own;
  return inheritedFormatId(sheet, row, col);
}

/** 빈 칸이 물려받는 서식 번호. 행이 열을 이긴다. */
export const inheritedFormatId = (sheet: Sheet, row: number, col: number): number => sheet.rowFormat[row] || (sheet.colFormat[col] ?? 0);

/** 값이 든 칸을 모두 담는 가장 작은 범위. 서식만 있는 칸은 세지 않는다. */
export function usedRange(sheet: Sheet): Range | null {
  let used: Range | null = null;
  sheet.cols.forEach((col, c) => {
    const first = col ? col.k.findIndex((kind) => kind !== 0) : -1;
    if (!col || first < 0) return;
    let last = col.k.length - 1;
    while (!col.k[last]) last--;
    used = used
      ? { r1: Math.min(used.r1, first), c1: used.c1, r2: Math.max(used.r2, last), c2: c }
      : { r1: first, c1: c, r2: last, c2: c };
  });
  return used;
}

/**
 * 내용의 크기: 값·서식이 든 칸, 병합, 서식이 있는 행까지. 열 너비와 행 높이는 세지 않는다.
 * 높이를 세면, 비어 있는 마지막 행(1048576)에 높이를 적는 LibreOffice와 한셀의 작은 파일이 한계를 넘는다.
 */
export function contentSize(sheet: Sheet): { rows: number; cols: number } {
  let rows = 0;
  let cols = 0;
  for (const merge of sheet.merges) {
    rows = Math.max(rows, merge.r2 + 1);
    cols = Math.max(cols, merge.c2 + 1);
  }
  for (let r = sheet.rowCap - 1; r >= rows; r--) if (sheet.rowFormat[r]) rows = r + 1;
  for (let c = sheet.cols.length - 1; c >= 0; c--) {
    const col = sheet.cols[c];
    if (!col) continue;
    // 이미 센 열보다 오른쪽이면 한 칸이라도 있는지 끝까지 본다. 아니면 더 긴지만 본다.
    const stop = c < cols ? rows : 0;
    let r = col.k.length - 1;
    while (r >= stop && !col.k[r] && !col.s[r]) r--;
    if (r < stop) continue;
    rows = Math.max(rows, r + 1);
    cols = Math.max(cols, c + 1);
  }
  return { rows, cols };
}

/** 칸을 다 채운 뒤 표의 크기를 내용 + 여유로 맞춘다. */
export function fitTable(sheet: Sheet): void {
  const { rows, cols } = contentSize(sheet);
  sheet.rowCount = Math.min(rows + SPARE_ROWS, MAX_ROWS);
  sheet.colCount = Math.min(Math.max(cols + SPARE_COLS, MIN_COLS), MAX_COLS);
  ensureRows(sheet, sheet.rowCount);
  sheet.cols = Array.from({ length: sheet.colCount }, (_, c) => sheet.cols[c]);
}
