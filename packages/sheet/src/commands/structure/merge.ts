import { activeSheet } from "../../editor/editor";
import { runOps } from "../../editor/history";
import type { Op } from "../../editor/ops";
import { expandRange, rangesOverlap, sameRange } from "../../model/merges";
import { formatIdAt } from "../../model/sheet";
import type { CommandResult, Editor, Range } from "../../model/types";
import { commandRange } from "../values/clear";
import { cellsOp } from "../values/set-cell";

/**
 * 범위를 한 칸으로 합친다. 왼쪽 위 칸의 값만 남고, 나머지 칸은 서식만 남는다. 범위 안의 옛 병합은 새 병합이 된다.
 * 한 칸이거나 이미 그대로 병합된 범위면 아무 일도 하지 않는다.
 */
export function mergeCells(editor: Editor, range?: Range): CommandResult {
  const target = commandRange(editor, range);
  if (!target) return { ok: false, code: "out-of-range" };
  const { r1, c1, r2, c2 } = target;
  const sheet = activeSheet(editor);
  const { id: sheetId, merges } = sheet;
  // 머리글로 고른 줄은 병합을 가로지를 수 있다. 넓혀서 합치면 고르지 않은 줄의 값까지 사라진다.
  if (!sameRange(expandRange(merges, target), target)) return { ok: false, code: "merge-conflict" };
  const isDone = merges.some((merge) => sameRange(merge, target));
  if (isDone || (r1 === r2 && c1 === c2)) return { ok: true };

  const ops: Op[] = [];
  for (let col = c1; col <= c2; col++) {
    const from = col === c1 ? r1 + 1 : r1;
    // 값이 있는 열만 고친다. 넓은 빈 범위를 합칠 때 빈 열의 배열이 생기지 않는다.
    if (!sheet.cols[col]?.k.subarray(from, r2 + 1).some(Boolean)) continue;
    const blank = (row: number) => ({ k: 0, v: 0, s: formatIdAt(sheet, from + row, col) });
    ops.push(cellsOp(editor.workbook, sheet, { row: from, col }, r2 - from + 1, 1, blank)!);
  }
  const others = merges.filter((merge) => !rangesOverlap(merge, target));
  return runOps(editor, [...ops, { type: "merges", sheetId, merges: [...others, target] }]);
}

/** 범위에 든 병합을 모두 푼다. 값은 왼쪽 위 칸에 남는다. 병합이 없으면 아무 일도 하지 않는다. */
export function unmergeCells(editor: Editor, range?: Range): CommandResult {
  const target = commandRange(editor, range);
  if (!target) return { ok: false, code: "out-of-range" };
  const { id: sheetId, merges } = activeSheet(editor);
  const others = merges.filter((merge) => !rangesOverlap(merge, target));
  return runOps(editor, others.length < merges.length ? [{ type: "merges", sheetId, merges: others }] : []);
}
