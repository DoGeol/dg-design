import { expandRange, sameRange } from "../model/merges";
import type { CellRef, Editor, Range, Selection, SheetId } from "../model/types";
import { type SelectionState, activeSheet, emit, fitSelection, stateOf } from "./editor";

/** 바뀌기 전까지 같은 객체다. 문서나 선택이 바뀌면 값이 같아도 새 객체라, 화면이 바뀜을 아는 표시로 쓸 수 있다. */
export function getSelection(editor: Editor): Selection {
  return stateOf(editor).selection;
}

export function getActiveSheet(editor: Editor): SheetId {
  return getSelection(editor).sheetId;
}

/** 시트까지 골라 바꾼다. 문서를 바꾸는 일이 아니라 실행 취소에 남지 않는다. */
export function setSelection(editor: Editor, next: SelectionState): void {
  stateOf(editor).selection = fitSelection(editor.workbook, next);
  emit(editor, "selection");
}

/** 칸이나 범위를 고른다. 범위의 `r1`·`c1`이 시작(활성 셀)이고 `r2`·`c2`가 끝이다. 거꾸로 끌었으면 시작이 더 커도 된다. */
export function select(editor: Editor, target: CellRef | Range): void {
  const [anchor, focus] =
    "row" in target ? [target, target] : [{ row: target.r1, col: target.c1 }, { row: target.r2, col: target.c2 }];
  setSelection(editor, { sheetId: getActiveSheet(editor), anchor, focus, whole: "none" });
}

export function selectRows(editor: Editor, start: number, count = 1): void {
  const [anchor, focus] = [{ row: start, col: 0 }, { row: start + count - 1, col: 0 }];
  setSelection(editor, { sheetId: getActiveSheet(editor), anchor, focus, whole: "rows" });
}

export function selectColumns(editor: Editor, start: number, count = 1): void {
  const [anchor, focus] = [{ row: 0, col: start }, { row: 0, col: start + count - 1 }];
  setSelection(editor, { sheetId: getActiveSheet(editor), anchor, focus, whole: "columns" });
}

export function selectAll(editor: Editor): void {
  const anchor = { row: 0, col: 0 };
  setSelection(editor, { sheetId: getActiveSheet(editor), anchor, focus: anchor, whole: "all" });
}

/** 활성 셀을 옮긴다. 병합에서는 그 끝을 지나 나간다. */
export function moveSelection(editor: Editor, rows: number, cols: number): void {
  const { active } = getSelection(editor);
  const { r2, c2 } = expandRange(activeSheet(editor).merges, { r1: active.row, c1: active.col, r2: active.row, c2: active.col });
  select(editor, { row: (rows > 0 ? r2 : active.row) + rows, col: (cols > 0 ? c2 : active.col) + cols });
}

/** 시작은 두고 끝을 옮겨 범위를 바꾼다(Shift+방향키). */
export function extendSelection(editor: Editor, rows: number, cols: number): void {
  if (!rows && !cols) return;
  const now = getSelection(editor);
  const { rowCount, colCount } = activeSheet(editor);
  const whole = (now.whole === "rows" && !cols) || (now.whole === "columns" && !rows) ? now.whole : "none";
  let focus = { row: now.focus.row + rows, col: now.focus.col + cols };
  let next = fitSelection(editor.workbook, { ...now, focus, whole });
  // 끝이 병합 안에서 움직이면 범위가 그대로다. 눌러도 아무 일이 없는 키가 되지 않게 범위가 바뀔 때까지 간다.
  // shortcut: 한 줄씩 가며 병합을 모두 훑는다. 수천 줄짜리 병합과 수천 개의 병합이 함께 든 파일에서 느리면 병합의 끝으로 바로 건너뛴다.
  while (sameRange(now.range, next.range)) {
    focus = { row: focus.row + Math.sign(rows), col: focus.col + Math.sign(cols) };
    if (focus.row < 0 || focus.row >= rowCount || focus.col < 0 || focus.col >= colCount) return;
    next = fitSelection(editor.workbook, { ...now, focus, whole });
  }
  setSelection(editor, next);
}

/** 줄 명령이 줄 번호를 받지 않았을 때의 줄. 칸으로 고른 범위는 걸친 병합까지 넓어지므로 넓히기 전의 줄을 준다. */
export function selectedLines(editor: Editor, axis: "row" | "col"): { start: number; count: number } {
  const { anchor, focus } = getSelection(editor);
  return { start: Math.min(anchor[axis], focus[axis]), count: Math.abs(anchor[axis] - focus[axis]) + 1 };
}

/** 명령이 다룰 줄. 안 주면 선택한 줄이고, 시작만 주면 한 줄이다. */
export function commandLines(editor: Editor, axis: "row" | "col", start?: number, count?: number): { at: number; lines: number; isValid: boolean } {
  const selected = selectedLines(editor, axis);
  const at = start ?? selected.start;
  const lines = count ?? (start === undefined ? selected.count : 1);
  return { at, lines, isValid: Number.isInteger(at) && Number.isInteger(lines) && at >= 0 && lines >= 1 };
}
