import { MAX_COLS, MAX_ROWS } from "../model/address";
import { contentCells, exceedsPixels } from "../model/size";
import type { CommandResult, Editor, Workbook } from "../model/types";
import { MAX_SHEETS, findSheet } from "../model/workbook";
import { type SelectionState, emit, fitSelection, stateOf } from "./editor";
import { type Op, applyOp, opBytes } from "./ops";

export interface HistoryEntry {
  /** 되돌릴 차례면 역 조각, 다시 할 차례면 원래 조각이다. 적용할 순서대로 둔다. */
  ops: Op[];
  bytes: number;
  before: SelectionState;
  after: SelectionState;
}

/** 조각을 차례로 적용하고 역 조각을 거꾸로 모은다. 자리를 잡기도 전에 행·열의 한계를 넘는 조각을 만나면 멈춘다. */
function applyAll(workbook: Workbook, ops: Op[]): { inverse: Op[]; done: boolean } {
  const inverse: Op[] = [];
  for (const op of ops) {
    if ("put" in op && typeof op.put === "number") {
      const { rowCount, colCount } = findSheet(workbook, op.sheetId)!;
      if (op.type === "rows" ? rowCount + op.put > MAX_ROWS : colCount + op.put > MAX_COLS) return { inverse, done: false };
    }
    inverse.unshift(applyOp(workbook, op));
  }
  return { inverse, done: true };
}

/**
 * 읽기가 거절하는 크기 가운데 시트 수, 전체 px, 칸 수를 본다. 넘으면 받은 파일이 다시 열리지 않는다.
 * shortcut: 풀린 바이트와 서식 항목의 수는 재지 않아, 받은 파일이 `too-large`로 다시 열리지 않는 문서도 만들 수 있다
 * (10만 × 20칸에 서로 다른 40자 한글, 또는 글자색과 배경색이 모두 다른 칸 4만 개). 그런 표를 다루게 되면 읽기의 한계를 올린다.
 */
function exceedsLimits({ sheets, limits }: Workbook): boolean {
  if (sheets.length > MAX_SHEETS || sheets.some(exceedsPixels)) return true;
  return sheets.reduce((sum, sheet) => sum + contentCells(sheet), 0) > limits.maxCells;
}

const bytesOf = (workbook: Workbook, ops: Op[]) => ops.reduce((sum, op) => sum + opBytes(workbook, op), 0);

/** 예산을 넘으면 오래된 묶음부터, 그다음 가장 나중에 다시 할 묶음부터 버린다. 방금 돌린 `latest`번째는 남긴다. */
function trim(editor: Editor, latest: number): void {
  const state = stateOf(editor);
  const { history } = state;
  const budget = state.workbook.limits.historyBytes;
  let total = history.reduce((sum, entry) => sum + entry.bytes, 0);
  for (; total > budget && latest > 0; latest--) {
    total -= history.shift()!.bytes;
    state.cursor--;
  }
  while (total > budget && history.length > latest + 1) total -= history.pop()!.bytes;
}

/**
 * 명령 하나를 돌린다. 조각을 적용하고, 묶음 하나로 기록하고, 한 번 알린다.
 * 조각은 앞의 조각을 적용한 뒤의 문서를 기준으로 적는다. 하나도 없으면 아무 일도 하지 않는다.
 * 크기의 한계를 넘으면 문서를 그대로 되돌리고 `limit-exceeded`를 준다. 그 밖의 검사는 부르는 쪽이 먼저 한다.
 * `after`를 주지 않으면 지금 선택을 바뀐 문서에 맞춘다.
 */
export function runOps(editor: Editor, ops: Op[], after?: SelectionState): CommandResult {
  if (!ops.length) return { ok: true };
  const state = stateOf(editor);
  const { workbook, selection: before } = state;
  const { inverse, done } = applyAll(workbook, ops);
  if (!done || exceedsLimits(workbook)) {
    applyAll(workbook, inverse);
    return { ok: false, code: "limit-exceeded" };
  }
  state.selection = fitSelection(workbook, after ?? before);
  state.history.length = state.cursor;
  state.history.push({ ops: inverse, bytes: bytesOf(workbook, inverse), before, after: state.selection });
  state.cursor = state.history.length;
  trim(editor, state.cursor - 1);
  emit(editor, "document");
  return { ok: true };
}

function replay(editor: Editor, step: -1 | 1): boolean {
  const state = stateOf(editor);
  const { workbook } = state;
  const index = step < 0 ? state.cursor - 1 : state.cursor;
  const entry = state.history[index];
  if (!entry) return false;
  entry.ops = applyAll(workbook, entry.ops).inverse;
  entry.bytes = bytesOf(workbook, entry.ops);
  state.selection = state.replayed = fitSelection(workbook, step < 0 ? entry.before : entry.after);
  state.cursor += step;
  trim(editor, index);
  emit(editor, "document");
  return true;
}

/** 되돌릴 것이 없으면 아무 일도 하지 않고 false를 준다. */
export function undo(editor: Editor): boolean {
  return replay(editor, -1);
}

export function redo(editor: Editor): boolean {
  return replay(editor, 1);
}

/** 지금 선택이 되돌리거나 다시 하며 돌아온 것인가. 앱의 버튼으로 되돌려도 표가 바뀐 자리를 보이는 데 쓴다. */
export function isReplayed(editor: Editor): boolean {
  const { selection, replayed } = stateOf(editor);
  return selection === replayed;
}

export function canUndo(editor: Editor): boolean {
  return stateOf(editor).cursor > 0;
}

export function canRedo(editor: Editor): boolean {
  const { history, cursor } = stateOf(editor);
  return cursor < history.length;
}
