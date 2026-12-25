import { describe, expect, it } from "vitest";
import { MAX_COLS, MAX_ROWS } from "./address";
import { ensureRows, KIND, writeCell } from "./column-store";
import { contentSize, createSheet, fitTable, formatIdAt, usedRange } from "./sheet";

it("빈 시트는 100행 × 26열이고 열 배열을 잡지 않는다", () => {
  const sheet = createSheet("표");
  expect([sheet.rowCount, sheet.colCount, sheet.cols.length]).toEqual([100, 26, 26]);
  expect(sheet.cols.every((col) => col === undefined)).toBe(true);
  expect(sheet.colWidth.every(Number.isNaN)).toBe(true);
  expect(createSheet("표").id).not.toBe(sheet.id);
});

it("서식 번호는 칸, 행, 열 순서로 찾는다", () => {
  const sheet = createSheet("표");
  sheet.colFormat[1] = 7;
  sheet.rowFormat[2] = 5;
  writeCell(sheet, 3, 1, KIND.number, 1, 0);
  writeCell(sheet, 2, 1, KIND.empty, 0, 9);
  expect(formatIdAt(sheet, 0, 0)).toBe(0);
  expect(formatIdAt(sheet, 0, 1)).toBe(7);
  expect(formatIdAt(sheet, 2, 0)).toBe(5);
  expect(formatIdAt(sheet, 2, 1)).toBe(9);
  sheet.colFormat[4] = 7;
  expect(formatIdAt(sheet, 2, 4)).toBe(5);
  // 값이 든 칸의 0은 "기본 서식"이지 "없음"이 아니다.
  expect(formatIdAt(sheet, 3, 1)).toBe(0);
});

describe("쓰인 범위", () => {
  it("값이 든 칸만 센다", () => {
    const sheet = createSheet("표");
    expect(usedRange(sheet)).toBeNull();
    writeCell(sheet, 50, 20, KIND.empty, 0, 3);
    expect(usedRange(sheet)).toBeNull();
    writeCell(sheet, 4, 2, KIND.number, 0, 0);
    expect(usedRange(sheet)).toEqual({ r1: 4, c1: 2, r2: 4, c2: 2 });
    writeCell(sheet, 9, 5, KIND.text, 0, 0);
    writeCell(sheet, 2, 3, KIND.boolean, 0, 0);
    expect(usedRange(sheet)).toEqual({ r1: 2, c1: 2, r2: 9, c2: 5 });
  });

  it("내용의 크기는 서식만 든 칸, 병합, 행 서식까지 세고 행 높이는 세지 않는다", () => {
    const sheet = createSheet("표");
    expect(contentSize(sheet)).toEqual({ rows: 0, cols: 0 });
    writeCell(sheet, 0, 0, KIND.number, 1, 0);
    writeCell(sheet, 3, 6, KIND.empty, 0, 2);
    writeCell(sheet, 8, 9, KIND.empty, 0, 0);
    expect(contentSize(sheet)).toEqual({ rows: 4, cols: 7 });
    writeCell(sheet, 5, 1, KIND.number, 1, 0);
    expect(contentSize(sheet)).toEqual({ rows: 6, cols: 7 });
    sheet.merges.push({ r1: 1, c1: 1, r2: 9, c2: 8 });
    expect(contentSize(sheet)).toEqual({ rows: 10, cols: 9 });
    sheet.rowHeight[12] = 30;
    expect(contentSize(sheet).rows).toBe(10);
    sheet.rowFormat[20] = 1;
    expect(contentSize(sheet).rows).toBe(21);
    // 행 정보가 더 아래까지 있어도, 짧은 오른쪽 열을 놓치지 않는다.
    writeCell(sheet, 0, 15, KIND.number, 1, 0);
    expect(contentSize(sheet)).toEqual({ rows: 21, cols: 16 });
  });
});

describe("표의 크기 맞추기", () => {
  it("행 50, 열 5를 더하고 열은 26 아래로 내려가지 않는다", () => {
    const sheet = createSheet("표", 1, 1);
    writeCell(sheet, 2, 3, KIND.number, 1, 0);
    fitTable(sheet);
    expect([sheet.rowCount, sheet.colCount, sheet.cols.length]).toEqual([53, 26, 26]);
    expect(sheet.rowCap).toBeGreaterThanOrEqual(53);
    writeCell(sheet, 0, 40, KIND.number, 1, 0);
    fitTable(sheet);
    expect([sheet.colCount, sheet.cols.length]).toEqual([46, 46]);
    expect(0 in sheet.cols).toBe(true);
  });

  it("행과 열의 한계를 넘지 않는다", () => {
    const sheet = createSheet("표", 1, 1);
    ensureRows(sheet, MAX_ROWS);
    sheet.rowFormat[MAX_ROWS - 1] = 1;
    writeCell(sheet, 0, MAX_COLS - 1, KIND.number, 1, 0);
    fitTable(sheet);
    expect([sheet.rowCount, sheet.colCount, sheet.cols.length]).toEqual([MAX_ROWS, MAX_COLS, MAX_COLS]);
  });
});
