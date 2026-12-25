import { expandRange, findMerge } from "../model/merges";
import type { CellRef, Editor, Merge, Selection, Sheet, Workbook } from "../model/types";
import { findSheet } from "../model/workbook";
import { createWorkbook } from "../styles/create-workbook";
import type { HistoryEntry } from "./history";

/** 고른 것. 나머지(`active`·`range`)는 지금 문서에서 구한다. */
export type SelectionState = Pick<Selection, "sheetId" | "anchor" | "focus" | "whole">;

/** 명령 하나에 한 번 온다. `document`면 선택도 함께 바뀌었을 수 있다. */
export type EditorEvent = { type: "document" | "selection" };

interface EditorState extends Editor {
  workbook: Workbook;
  selection: Selection;
  /** 앞의 `cursor`개는 되돌릴 묶음, 나머지는 다시 할 묶음이다. */
  history: HistoryEntry[];
  cursor: number;
  /** 되돌리거나 다시 하며 돌아온 선택. */
  replayed?: Selection;
  listeners: Set<(event: EditorEvent) => void>;
}

/** 공개 타입에 없는 상태. 이 폴더 밖에서는 쓰지 않는다. */
export const stateOf = (editor: Editor) => editor as EditorState;

export function emit(editor: Editor, type: EditorEvent["type"]): void {
  for (const listener of stateOf(editor).listeners) listener({ type });
}

/**
 * 머리글로 고른 줄에서 활성 셀이 될 첫 칸. 앞줄에서 시작한 병합에 덮인 칸은 건너뛴다.
 * 병합의 왼쪽 위 칸으로 보내면, 제목이 A1:H1인 표에서 H열을 고르고 친 글자가 A1에 들어간다.
 */
function firstOwnCell(merges: readonly Merge[], from: CellRef, whole: "rows" | "columns", firstLine: number): CellRef {
  const [line, lineEnd, start, end] = whole === "rows" ? (["r1", "r2", "c1", "c2"] as const) : (["c1", "c2", "r1", "r2"] as const);
  const at = whole === "rows" ? from.row : from.col;
  let next = 0;
  for (const merge of merges.filter((m) => m[line] < firstLine && m[lineEnd] >= at).sort((a, b) => a[start] - b[start])) {
    if (merge[start] > next) break;
    next = merge[end] + 1;
  }
  return whole === "rows" ? { row: at, col: next } : { row: next, col: at };
}

/** 선택을 지금 문서에 맞춘다: 표 안으로 당기고, 줄 전체는 표 끝까지 늘리고, 칸으로 고른 범위는 걸친 병합까지 넓힌다. 늘 새 객체다. */
export function fitSelection(workbook: Workbook, { sheetId, anchor, focus, whole }: SelectionState): Selection {
  const sheet = findSheet(workbook, sheetId) ?? workbook.sheets[0]!;
  const fit = (index: number, count: number, isWhole: boolean, end: number) =>
    isWhole ? end : Math.min(Math.max(index, 0), count - 1);
  const isWholeRow = whole === "rows" || whole === "all";
  const isWholeColumn = whole === "columns" || whole === "all";
  const { rowCount, colCount } = sheet;
  let from = { row: fit(anchor.row, rowCount, isWholeColumn, 0), col: fit(anchor.col, colCount, isWholeRow, 0) };
  let to = { row: fit(focus.row, rowCount, isWholeColumn, rowCount - 1), col: fit(focus.col, colCount, isWholeRow, colCount - 1) };

  let merge = findMerge(sheet.merges, from.row, from.col);
  // 병합 하나를 고르면 그 줄을 모두 고른 것이다. 안 그러면 세 줄짜리 병합을 고르고 행을 지울 때 한 줄만 지워진다.
  if (merge && whole === "none" && from.row === to.row && from.col === to.col) {
    from = { row: merge.r1, col: merge.c1 };
    to = { row: merge.r2, col: merge.c2 };
  }
  const range = {
    r1: Math.min(from.row, to.row),
    c1: Math.min(from.col, to.col),
    r2: Math.max(from.row, to.row),
    c2: Math.max(from.col, to.col),
  };
  let active = from;
  if (merge && (whole === "rows" || whole === "columns")) {
    const own = firstOwnCell(sheet.merges, from, whole, whole === "rows" ? range.r1 : range.c1);
    // 줄이 통째로 덮였으면 갈 칸이 없어 병합의 왼쪽 위 칸에 둔다.
    if (own.row < rowCount && own.col < colCount) {
      active = own;
      merge = findMerge(sheet.merges, own.row, own.col);
    }
  }
  return {
    sheetId: sheet.id,
    active: merge ? { row: merge.r1, col: merge.c1 } : active,
    anchor: from,
    focus: to,
    // 머리글로 고른 줄은 넓히지 않는다. 제목이 병합된 표에서 열 하나를 지우면 표 전체가 지워진다.
    range: whole === "rows" || whole === "columns" ? range : expandRange(sheet.merges, range),
    whole,
  };
}

const START = { row: 0, col: 0 };
/** 문서를 연 때의 선택: 첫 시트의 A1. */
const firstSelection = (workbook: Workbook) =>
  fitSelection(workbook, { sheetId: workbook.sheets[0]!.id, anchor: START, focus: START, whole: "none" });

/** 문서를 주지 않으면 빈 문서로 시작한다. */
export function createEditor(workbook: Workbook = createWorkbook()): Editor {
  const state: EditorState = { workbook, selection: firstSelection(workbook), history: [], cursor: 0, listeners: new Set() };
  return state;
}

/** 문서를 바꾼다. 실행 취소 기록을 비우고 첫 시트의 A1을 고른다. */
export function loadWorkbook(editor: Editor, workbook: Workbook): void {
  Object.assign(stateOf(editor), { workbook, selection: firstSelection(workbook), history: [], cursor: 0 });
  emit(editor, "document");
}

/** 바뀔 때마다 부른다. 돌려준 함수를 부르면 끊는다. */
export function subscribe(editor: Editor, listener: (event: EditorEvent) => void): () => void {
  const { listeners } = stateOf(editor);
  // 같은 함수를 두 번 등록해도 하나씩 끊기게 감싼다.
  const own = (event: EditorEvent) => listener(event);
  listeners.add(own);
  return () => void listeners.delete(own);
}

/** 고른 시트. */
export function activeSheet(editor: Editor): Sheet {
  return findSheet(editor.workbook, stateOf(editor).selection.sheetId)!;
}
