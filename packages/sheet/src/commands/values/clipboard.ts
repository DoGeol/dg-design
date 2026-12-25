import { activeSheet } from "../../editor/editor";
import { runOps } from "../../editor/history";
import type { Op } from "../../editor/ops";
import { getSelection } from "../../editor/selection";
import { MAX_COLS, MAX_ROWS } from "../../model/address";
import { MAX_TEXT_LENGTH } from "../../model/check";
import { readCell } from "../../model/column-store";
import { findMerge, rangesOverlap } from "../../model/merges";
import { formatIdAt } from "../../model/sheet";
import type { CellRef, Column, CommandResult, Editor, Range, Workbook } from "../../model/types";
import { clearRange, commandRange } from "./clear";
import { type NewCell, readInput, unixLines } from "./input";
import { getDisplayTexts } from "./read-values";
import { cellsOp } from "./set-cell";
import { formatTsv, parseTsv } from "./tsv";

/** 복사한 칸. 빈 칸의 `s`에는 행·열에서 물려받은 번호까지 적는다. */
interface Clip {
  text: string;
  rows: number;
  columns: Column[];
}

/** 문자열과 서식의 번호는 문서 안에서만 뜻이 있다. 그래서 편집기가 아니라 문서에 묶는다. */
const clips = new WeakMap<Workbook, Clip>();

/** 범위의 화면 글자를 준다. 같은 문서에 붙일 때 서식까지 옮기도록 사본도 기억한다. 범위가 표 밖이면 빈 글자다. */
export function copy(editor: Editor, range?: Range): string {
  const target = commandRange(editor, range);
  if (!target) return "";
  const { workbook } = editor;
  const sheet = activeSheet(editor);
  const { r1, c1 } = target;
  let { r2, c2 } = target;
  const merge = findMerge(sheet.merges, r1, c1);
  // 병합 하나만 고르면 값 하나다. 덮인 칸까지 실으면 다른 병합에 붙일 수 없고, 붙인 자리의 옆 칸을 지운다.
  if (merge?.r2 === r2 && merge.c2 === c2) [r2, c2] = [r1, c1];

  const rows = r2 - r1 + 1;
  const columns = Array.from({ length: c2 - c1 + 1 }, (_, c) => {
    const column = { v: new Float64Array(rows), k: new Uint8Array(rows), s: new Uint16Array(rows) };
    for (let r = 0; r < rows; r++) {
      const { k, v } = readCell(sheet, r1 + r, c1 + c);
      column.k[r] = k;
      column.v[r] = v;
      column.s[r] = formatIdAt(sheet, r1 + r, c1 + c);
    }
    return column;
  });
  const text = formatTsv(getDisplayTexts(workbook, sheet.id, { r1, c1, r2, c2 }));
  clips.set(workbook, { text: unixLines(text), rows, columns });
  return text;
}

/** 복사한 뒤 값을 지운다. */
export function cut(editor: Editor, range?: Range): string {
  const text = copy(editor, range);
  clearRange(editor, range);
  return text;
}

/**
 * `at`(안 주면 활성 셀)부터 붙이고 붙인 범위를 고른다. 이 문서에서 복사한 글자면 서식째, 밖에서 온 글자면 값만 붙인다.
 * 표 끝을 넘으면 행과 열을 더한다. 빈 글자는 붙일 것이 없는 것으로 본다.
 */
export function paste(editor: Editor, text: string, at?: CellRef): CommandResult {
  const { active, anchor, whole } = getSelection(editor);
  // 고른 줄의 첫 칸이 병합에 덮여 활성 셀이 밀렸다. 여러 칸을 붙이면 말없이 한 줄씩 어긋난다.
  const isShifted = !at && whole !== "none" && (active.row !== anchor.row || active.col !== anchor.col);
  at ??= active;
  const start = commandRange(editor, { r1: at.row, c1: at.col, r2: at.row, c2: at.col });
  if (!start) return { ok: false, code: "out-of-range" };
  const { workbook } = editor;
  const sheet = activeSheet(editor);
  const [row, col] = [start.r1, start.c1];

  let rows: number;
  let cols: number;
  let cellAt: (r: number, c: number) => NewCell | null;
  const clip = clips.get(workbook);
  if (clip && clip.text === unixLines(text)) {
    const { columns } = clip;
    [rows, cols] = [clip.rows, columns.length];
    cellAt = (r, c) => ({ k: columns[c]!.k[r]!, v: columns[c]!.v[r]!, s: columns[c]!.s[r]! });
  } else {
    if (!text) return { ok: true };
    const grid = parseTsv(text);
    rows = grid.length;
    cols = grid.reduce((most, cells) => Math.max(most, cells.length), 0);
    // 한 줄만 아주 긴 글자는 칸 수가 글자 수보다 훨씬 많다. 자리를 잡기 전에 막는다.
    if (rows * cols > workbook.limits.maxCells) return { ok: false, code: "limit-exceeded" };
    if (grid.some((cells) => cells.some((cell) => cell.length > MAX_TEXT_LENGTH))) return { ok: false, code: "text-too-long" };
    cellAt = (r, c) => readInput(workbook, formatIdAt(sheet, row + r, col + c), grid[r]![c] ?? "");
  }

  const target = { r1: row, c1: col, r2: row + rows - 1, c2: col + cols - 1 };
  if (target.r2 >= MAX_ROWS || target.c2 >= MAX_COLS) return { ok: false, code: "limit-exceeded" };
  // 값 하나는 병합에 붙일 수 있다. `start`가 병합의 왼쪽 위 칸이다.
  if (rows * cols > 1 && (isShifted || sheet.merges.some((merge) => rangesOverlap(merge, target)))) return { ok: false, code: "merge-conflict" };

  const op = cellsOp(workbook, sheet, { row, col }, rows, cols, cellAt);
  if (!op) return { ok: false, code: "limit-exceeded" };
  const ops: Op[] = [];
  const { id: sheetId, rowCount, colCount } = sheet;
  if (target.r2 >= rowCount) ops.push({ type: "rows", sheetId, at: rowCount, put: target.r2 + 1 - rowCount });
  if (target.c2 >= colCount) ops.push({ type: "cols", sheetId, grow: target.c2 + 1 - colCount });
  const focus = { row: target.r2, col: target.c2 };
  return runOps(editor, [...ops, op], { sheetId, anchor: { row, col }, focus, whole: "none" });
}
