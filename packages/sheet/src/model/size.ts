import { contentSize } from "./sheet";
import type { Sheet } from "./types";
import { MAX_PIXELS } from "./workbook";

/** Excel이 받는 행 높이(pt)와 열 너비(글자 수)의 끝. */
export const MAX_ROW_HEIGHT = 409.5;
export const MAX_COL_WIDTH = 255;

export const rowPx = (pt: number): number => Math.round((pt * 96) / 72);
/** 숫자 폭을 7px(Calibri 11)로 보고 푼다. */
export const colPx = (width: number): number => Math.trunc(((256 * width + 18) / 256) * 7);

/** 너비를 적지 않은 열의 너비(글자 수). `baseColWidth`는 표준의 식을 숫자 폭 7px로 푼다. */
export function defaultWidth({ defaultColWidth, baseColWidth }: Pick<Sheet, "defaultColWidth" | "baseColWidth">): number {
  return defaultColWidth ?? Math.trunc(((Math.ceil((baseColWidth * 7 + 5) / 8) * 8) / 7) * 256) / 256;
}

/** 시트가 `maxCells`에서 차지하는 몫. 모든 시트의 합이 한계를 넘으면 받은 파일이 다시 열리지 않는다. */
export function contentCells(sheet: Sheet): number {
  const { rows, cols } = contentSize(sheet);
  return rows * Math.max(cols, 1);
}

/** 표 전체의 높이나 너비가 브라우저의 좌표 한계를 넘는가. */
export function exceedsPixels(sheet: Sheet): boolean {
  const defaultRow = rowPx(sheet.defaultRowHeight);
  const defaultCol = colPx(defaultWidth(sheet));
  let height = 0;
  let width = 0;
  for (let r = 0; r < sheet.rowCount; r++) height += sheet.rowHeight[r] ? rowPx(sheet.rowHeight[r]!) : defaultRow;
  for (let c = 0; c < sheet.colCount; c++) width += Number.isNaN(sheet.colWidth[c]!) ? defaultCol : colPx(sheet.colWidth[c]!);
  return height > MAX_PIXELS || width > MAX_PIXELS;
}
