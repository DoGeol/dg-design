import { describe, expect, it } from "vitest";
import { MAX_COLS, MAX_ROWS } from "./address";
import { cutColumns, cutRows, ensureRows, KIND, putColumns, putRows, readCell, writeCell } from "./column-store";
import { createSheet } from "./sheet";
import type { Sheet } from "./types";

/** 5행 × 4열. 칸 값은 행 × 10 + 열이고 B열(1)은 비어 있다. */
function sample(): Sheet {
  const sheet = createSheet("표", 5, 4);
  for (let r = 0; r < 5; r++) {
    for (const c of [0, 2, 3]) writeCell(sheet, r, c, KIND.number, r * 10 + c, r + 1);
    sheet.rowHeight[r] = 20 + r;
    sheet.rowFormat[r] = 100 + r;
  }
  for (let c = 0; c < 4; c++) {
    sheet.colWidth[c] = 10 + c;
    sheet.colFormat[c] = 200 + c;
  }
  return sheet;
}

/** 화면에 뜻이 있는 것만 뽑는다. 용량(`rowCap`)은 달라도 같은 표다. */
function content(sheet: Sheet) {
  const { rowCount, colCount, colWidth, colFormat } = sheet;
  const cells = Array.from({ length: rowCount }, (_, r) =>
    Array.from({ length: colCount }, (_, c) => Object.values(readCell(sheet, r, c))),
  );
  const rows = Array.from({ length: rowCount }, (_, r) => [sheet.rowHeight[r], sheet.rowFormat[r]]);
  return structuredClone({ rowCount, colCount, colLength: sheet.cols.length, colWidth, colFormat, cells, rows });
}

const valuesOf = (sheet: Sheet, col: number) => Array.from({ length: sheet.rowCount }, (_, r) => readCell(sheet, r, col).v);

describe("칸", () => {
  it("쓴 칸만 열을 잡고, 빈 열은 0으로 읽힌다", () => {
    const sheet = sample();
    expect(readCell(sheet, 2, 3)).toEqual({ k: KIND.number, v: 23, s: 3 });
    expect(readCell(sheet, 2, 1)).toEqual({ k: KIND.empty, v: 0, s: 0 });
    expect(sheet.cols[1]).toBeUndefined();
  });

  it("용량 밖에 쓰면 자리를 늘리고 값을 지킨다", () => {
    const sheet = sample();
    writeCell(sheet, 5, 0, KIND.text, 7, 9);
    expect(sheet.rowCap).toBe(10);
    expect(sheet.rowCount).toBe(5);
    expect(readCell(sheet, 5, 0)).toEqual({ k: KIND.text, v: 7, s: 9 });
    expect(readCell(sheet, 4, 3).v).toBe(43);
    expect(sheet.rowHeight[4]).toBe(24);
    for (const plane of [sheet.rowHeight, sheet.rowFormat, sheet.cols[3]!.v, sheet.cols[3]!.k, sheet.cols[3]!.s]) {
      expect(plane).toHaveLength(10);
    }
  });

  it("용량은 2배씩 늘되 행 한계를 넘지 않는다", () => {
    const sheet = createSheet("표", 700_000, 1);
    ensureRows(sheet, 700_001);
    expect(sheet.rowCap).toBe(MAX_ROWS);
  });
});

describe("행", () => {
  it("잘라 내면 아래가 올라오고 남은 끝은 빈다", () => {
    const sheet = sample();
    const block = cutRows(sheet, 1, 2);
    expect(sheet.rowCount).toBe(3);
    expect(valuesOf(sheet, 0)).toEqual([0, 30, 40]);
    expect([...sheet.rowHeight]).toEqual([20, 23, 24, 0, 0]);
    expect([...sheet.rowFormat]).toEqual([100, 103, 104, 0, 0]);
    expect([...sheet.cols[0]!.k]).toEqual([1, 1, 1, 0, 0]);
    expect([...block.cols[0]!.v]).toEqual([10, 20]);
    expect(block.cols[1]).toBeUndefined();
  });

  it("빈 줄을 끼우면 아래로 밀고 새 줄은 비어 있다", () => {
    const sheet = sample();
    putRows(sheet, 2, 2);
    expect(sheet.rowCount).toBe(7);
    expect(valuesOf(sheet, 2)).toEqual([2, 12, 0, 0, 22, 32, 42]);
    expect(readCell(sheet, 2, 2)).toEqual({ k: 0, v: 0, s: 0 });
    expect([...sheet.rowHeight.subarray(0, 7)]).toEqual([20, 21, 0, 0, 22, 23, 24]);
    expect([...sheet.rowFormat.subarray(0, 7)]).toEqual([100, 101, 0, 0, 102, 103, 104]);
  });

  it.each([
    [0, 2],
    [1, 3],
    [3, 2],
    [0, 5],
  ])("%i번째부터 %i줄을 잘랐다 끼우면 처음과 같다", (at, count) => {
    const sheet = sample();
    const before = content(sheet);
    const block = cutRows(sheet, at, count);
    putRows(sheet, at, block);
    expect(content(sheet)).toEqual(before);
  });

  it.each([0, 2, 5])("%i번째에 빈 줄을 끼웠다 자르면 처음과 같다", (at) => {
    const sheet = sample();
    const before = content(sheet);
    putRows(sheet, at, 3);
    cutRows(sheet, at, 3);
    expect(content(sheet)).toEqual(before);
  });
});

describe("열", () => {
  it("떼어 내면 왼쪽으로 당기고 열 객체를 그대로 넘긴다", () => {
    const sheet = sample();
    const third = sheet.cols[2];
    const block = cutColumns(sheet, 1, 2);
    expect(sheet.colCount).toBe(2);
    expect(sheet.cols).toHaveLength(2);
    expect(valuesOf(sheet, 1)).toEqual([3, 13, 23, 33, 43]);
    expect([...sheet.colWidth.subarray(0, 3)]).toEqual([10, 13, NaN]);
    expect([...sheet.colFormat.subarray(0, 3)]).toEqual([200, 203, 0]);
    expect(block.cols[1]).toBe(third);
  });

  it("빈 열을 끼우면 오른쪽으로 밀고 새 열은 기본값이다", () => {
    const sheet = sample();
    putColumns(sheet, 1, 2);
    expect(sheet.colCount).toBe(6);
    expect(sheet.cols).toHaveLength(6);
    expect(valuesOf(sheet, 4)).toEqual([2, 12, 22, 32, 42]);
    expect([...sheet.colWidth.subarray(0, 7)]).toEqual([10, NaN, NaN, 11, 12, 13, NaN]);
    expect([...sheet.colFormat.subarray(0, 7)]).toEqual([200, 0, 0, 201, 202, 203, 0]);
  });

  it("끝까지 이어진 열 정보도 자르기와 끼우기를 되돌리면 처음과 같다", () => {
    const sheet = sample();
    sheet.colWidth.fill(9, 3);
    sheet.colFormat.fill(1, 3);
    const before = content(sheet);
    putColumns(sheet, 1, cutColumns(sheet, 1, 2));
    expect(content(sheet)).toEqual(before);
    putColumns(sheet, 2, 3);
    cutColumns(sheet, 2, 3);
    expect(content(sheet)).toEqual(before);
    expect(sheet.colWidth).toHaveLength(MAX_COLS);
  });

  it("떼어 둔 동안 용량이 늘었어도 되돌린 열의 끝 행에 쓸 수 있다", () => {
    const sheet = sample();
    const block = cutColumns(sheet, 0, 1);
    putRows(sheet, 5, 4);
    cutRows(sheet, 5, 4);
    putColumns(sheet, 0, block);
    writeCell(sheet, 8, 0, KIND.number, 80, 0);
    expect(readCell(sheet, 8, 0).v).toBe(80);
    expect(readCell(sheet, 4, 0).v).toBe(40);
  });
});
