import { activeSheet } from "../../editor/editor";
import { runOps } from "../../editor/history";
import { commandLines } from "../../editor/selection";
import type { CommandResult, Editor } from "../../model/types";
import { type Axis, deleteFromMerges, insertIntoMerges, moveMergedValues } from "./shift-merges";

/** `at`이 표의 줄 수와 같으면 끝에 더한다. */
export function insertLines(editor: Editor, axis: Axis, start?: number, count?: number): CommandResult {
  const { id: sheetId, rowCount, colCount, merges } = activeSheet(editor);
  const { at, lines, isValid } = commandLines(editor, axis, start, count);
  if (!isValid || at > (axis === "row" ? rowCount : colCount)) return { ok: false, code: "out-of-range" };
  return runOps(editor, [
    axis === "row" ? { type: "rows", sheetId, at, put: lines } : { type: "cols", sheetId, at, put: lines },
    { type: "merges", sheetId, merges: insertIntoMerges(merges, axis, at, lines) },
  ]);
}

export function deleteLines(editor: Editor, axis: Axis, start?: number, count?: number): CommandResult {
  const sheet = activeSheet(editor);
  const { id: sheetId, rowCount, colCount, merges } = sheet;
  const { at, lines, isValid } = commandLines(editor, axis, start, count);
  const end = axis === "row" ? rowCount : colCount;
  if (!isValid || at + lines > end || lines === end) return { ok: false, code: "out-of-range" };
  return runOps(editor, [
    ...moveMergedValues(editor.workbook, sheet, axis, at, lines),
    axis === "row" ? { type: "rows", sheetId, at, cut: lines } : { type: "cols", sheetId, at, cut: lines },
    { type: "merges", sheetId, merges: deleteFromMerges(merges, axis, at, lines) },
  ]);
}
