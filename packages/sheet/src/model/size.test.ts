import { expect, it } from "vitest";
import { KIND, writeCell } from "./column-store";
import { createSheet } from "./sheet";
import { MAX_COL_WIDTH, MAX_ROW_HEIGHT, colPx, contentCells, defaultWidth, exceedsPixels, rowPx } from "./size";

it("파일의 단위를 px로 푼다", () => {
  expect([15, 16.5, 12.8, MAX_ROW_HEIGHT].map(rowPx)).toEqual([20, 22, 17, 546]);
  expect([9.140625, 0.5, MAX_COL_WIDTH].map(colPx)).toEqual([64, 3, 1785]);
  // 기본 너비는 8px의 배수다
  expect([8, 10].map((baseColWidth) => colPx(defaultWidth({ defaultColWidth: null, baseColWidth })))).toEqual([64, 80]);
  expect(defaultWidth({ defaultColWidth: 11.5, baseColWidth: 8 })).toBe(11.5);
});

it("시트의 몫은 내용의 행 × 열이다", () => {
  const sheet = createSheet("표");
  expect(contentCells(sheet)).toBe(0);
  sheet.rowHeight[60] = 30;
  writeCell(sheet, 9, 3, KIND.number, 1, 0);
  expect(contentCells(sheet)).toBe(40);
  // 행 서식만 있는 시트도 자리를 쓴다
  const rows = createSheet("표");
  rows.rowFormat[9] = 1;
  expect(contentCells(rows)).toBe(10);
});

it("표의 높이와 너비를 줄마다 더해 한계와 견준다", () => {
  // 409.5pt는 546px: 30,727행이면 16,776,942px, 한 행 더면 넘는다
  const tall = createSheet("표", 30_727);
  tall.rowHeight.fill(MAX_ROW_HEIGHT);
  expect(exceedsPixels(tall)).toBe(false);
  const taller = createSheet("표", 30_728);
  taller.rowHeight.fill(MAX_ROW_HEIGHT);
  expect(exceedsPixels(taller)).toBe(true);
  // 표 밖의 열은 세지 않는다. 1,785px짜리 9,399열이면 16,777,215px이다
  const wide = createSheet("표", 1, 9_399);
  wide.colWidth.fill(MAX_COL_WIDTH);
  expect(exceedsPixels(wide)).toBe(false);
  wide.colCount++;
  expect(exceedsPixels(wide)).toBe(true);
});
