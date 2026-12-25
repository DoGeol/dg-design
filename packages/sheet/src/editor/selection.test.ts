import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSheet } from "../model/sheet";
import type { Editor, Range } from "../model/types";
import { createWorkbook } from "../styles/create-workbook";
import { createEditor, loadWorkbook, subscribe } from "./editor";
import { canUndo, runOps } from "./history";
import {
  extendSelection, getActiveSheet, getSelection, moveSelection, select, selectAll, selectColumns, selectRows, selectedLines, setSelection,
} from "./selection";

let editor: Editor;
/** B4:C6 */
const merge: Range = { r1: 3, c1: 1, r2: 5, c2: 2 };
beforeEach(() => {
  const workbook = createWorkbook();
  workbook.sheets[0]!.merges = [merge];
  editor = createEditor(workbook);
});
const cell = (row: number, col: number) => ({ row, col });
const range = (r1: number, c1: number, r2: number, c2: number): Range => ({ r1, c1, r2, c2 });

it("새 편집기는 빈 문서의 A1을 고르고 있다", () => {
  const fresh = createEditor();
  const [sheet] = fresh.workbook.sheets;
  expect(getActiveSheet(fresh)).toBe(sheet!.id);
  expect(getSelection(fresh)).toEqual({
    sheetId: sheet!.id, active: cell(0, 0), anchor: cell(0, 0), focus: cell(0, 0), range: range(0, 0, 0, 0), whole: "none",
  });
});

describe("고르기", () => {
  it("범위는 거꾸로 끌어도 바로 서고 시작 칸이 활성 셀이다", () => {
    select(editor, range(9, 6, 7, 4));
    expect(getSelection(editor)).toMatchObject({ active: cell(9, 6), anchor: cell(9, 6), focus: cell(7, 4), range: range(7, 4, 9, 6) });
  });

  it("병합 안의 칸을 고르면 병합 전체이고 왼쪽 위가 활성 셀이다", () => {
    select(editor, cell(5, 2));
    expect(getSelection(editor)).toMatchObject({ active: cell(3, 1), range: merge });
    expect(selectedLines(editor, "row")).toEqual({ start: 3, count: 3 });
    expect(selectedLines(editor, "col")).toEqual({ start: 1, count: 2 });
  });

  it("범위가 걸친 병합까지 넓어진다", () => {
    select(editor, range(4, 2, 8, 2));
    expect(getSelection(editor)).toMatchObject({ active: cell(3, 1), anchor: cell(4, 2), focus: cell(8, 2), range: range(3, 1, 8, 2) });
  });

  it("표 밖은 표 안으로 당긴다", () => {
    select(editor, range(-1, -5, 1000, 1000));
    expect(getSelection(editor).range).toEqual(range(0, 0, 99, 25));
  });

  it("줄 전체는 표 끝까지이고, 걸친 병합으로 넓어지지 않는다", () => {
    selectColumns(editor, 2, 3);
    expect(getSelection(editor)).toMatchObject({ whole: "columns", active: cell(0, 2), range: range(0, 2, 99, 4) });
    expect(selectedLines(editor, "col")).toEqual({ start: 2, count: 3 });
    selectRows(editor, 5);
    expect(getSelection(editor)).toMatchObject({ whole: "rows", active: cell(5, 0), range: range(5, 0, 5, 25) });
    expect(selectedLines(editor, "row")).toEqual({ start: 5, count: 1 });
    selectAll(editor);
    expect(getSelection(editor)).toMatchObject({ whole: "all", active: cell(0, 0), range: range(0, 0, 99, 25) });
  });

  it("줄을 넣어 표가 커지면 줄 전체 선택도 늘어난다", () => {
    selectColumns(editor, 6);
    runOps(editor, [{ type: "rows", sheetId: getActiveSheet(editor), at: 0, put: 10 }]);
    expect(getSelection(editor)).toMatchObject({ whole: "columns", range: range(0, 6, 109, 6) });
  });
});

describe("방향키", () => {
  it.each([
    ["아래", 1, 0, cell(6, 1)],
    ["위", -1, 0, cell(2, 1)],
    ["오른쪽", 0, 1, cell(3, 3)],
    ["왼쪽", 0, -1, cell(3, 0)],
    ["한 화면 아래", 20, 0, cell(25, 1)],
  ])("병합에서 %s로 나간다", (_, rows, cols, expected) => {
    select(editor, cell(4, 1));
    moveSelection(editor, rows, cols);
    expect(getSelection(editor)).toMatchObject({ active: expected, range: range(expected.row, expected.col, expected.row, expected.col) });
  });

  it("병합에 들어가면 왼쪽 위로 가고, 표의 끝에서는 멈춘다", () => {
    select(editor, cell(5, 3));
    moveSelection(editor, 0, -1);
    expect(getSelection(editor)).toMatchObject({ active: cell(3, 1), range: merge });
    select(editor, cell(99, 25));
    moveSelection(editor, 1, 0);
    moveSelection(editor, 0, 1);
    expect(getSelection(editor).active).toEqual(cell(99, 25));
  });
});

describe("Shift+방향키", () => {
  it("끝만 옮기고 활성 셀은 그대로 둔다", () => {
    select(editor, cell(10, 10));
    extendSelection(editor, 2, 0);
    extendSelection(editor, 0, -1);
    expect(getSelection(editor)).toMatchObject({ active: cell(10, 10), range: range(10, 9, 12, 10) });
    extendSelection(editor, -1, 0);
    expect(getSelection(editor).range).toEqual(range(10, 9, 11, 10));
  });

  it("병합에서 누를 때마다 범위가 바뀐다", () => {
    select(editor, cell(4, 2));
    const seen = [[-1, 0], [1, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0, -1]].map(([rows, cols]) => {
      extendSelection(editor, rows!, cols!);
      return Object.values(getSelection(editor).range);
    });
    expect(seen).toEqual([[2, 1, 5, 2], [3, 1, 5, 2], [3, 1, 6, 2], [3, 1, 5, 2], [3, 1, 5, 3], [3, 1, 5, 2], [3, 0, 5, 2]]);
  });

  it("위에서 병합을 덮은 범위는 한 번에 병합 앞까지 준다", () => {
    select(editor, range(1, 1, 4, 1));
    expect(getSelection(editor).range).toEqual(range(1, 1, 5, 2));
    extendSelection(editor, -1, 0);
    expect(getSelection(editor).range).toEqual(range(1, 1, 2, 1));
  });

  it("줄 전체는 줄 방향으로 늘리면 줄 전체로 남는다", () => {
    selectRows(editor, 10);
    extendSelection(editor, 1, 0);
    expect(getSelection(editor)).toMatchObject({ whole: "rows", range: range(10, 0, 11, 25) });
    extendSelection(editor, 0, -1);
    expect(getSelection(editor)).toMatchObject({ whole: "none", range: range(10, 0, 11, 24) });
  });

  it("표의 끝이면 아무 일도 하지 않는다", () => {
    select(editor, cell(99, 25));
    const before = getSelection(editor);
    extendSelection(editor, 1, 0);
    extendSelection(editor, 0, 1);
    extendSelection(editor, 0, 0);
    expect(getSelection(editor)).toBe(before);
  });
});

describe("알림", () => {
  it("선택은 한 번 알리고 기록에 남지 않는다. 끊으면 오지 않는다", () => {
    const listener = vi.fn();
    const stop = subscribe(editor, listener);
    const stopTwin = subscribe(editor, listener);
    stopTwin();
    const before = getSelection(editor);
    select(editor, cell(1, 1));
    extendSelection(editor, 1, 0);
    expect(listener.mock.calls).toEqual([[{ type: "selection" }], [{ type: "selection" }]]);
    expect(canUndo(editor)).toBe(false);
    expect(getSelection(editor)).not.toBe(before);
    stop();
    selectAll(editor);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("문서를 바꾸면 기록을 비우고 첫 시트의 A1로 가며 한 번 알린다", () => {
    select(editor, cell(7, 7));
    runOps(editor, [{ type: "merges", sheetId: getActiveSheet(editor), merges: [] }]);
    const listener = vi.fn();
    subscribe(editor, listener);
    const next = createWorkbook();
    next.sheets.push(createSheet("둘째"));
    loadWorkbook(editor, next);
    expect(editor.workbook).toBe(next);
    expect(getSelection(editor)).toMatchObject({ sheetId: next.sheets[0]!.id, active: cell(0, 0) });
    expect(canUndo(editor)).toBe(false);
    expect(listener.mock.calls).toEqual([[{ type: "document" }]]);
    setSelection(editor, { ...getSelection(editor), sheetId: next.sheets[1]!.id });
    expect(getActiveSheet(editor)).toBe(next.sheets[1]!.id);
  });
});
