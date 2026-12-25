import type { SelectionState } from "../../editor/editor";
import { runOps } from "../../editor/history";
import { getActiveSheet, setSelection } from "../../editor/selection";
import { sheetNameError } from "../../model/check";
import { createSheet } from "../../model/sheet";
import type { CommandErrorCode, CommandResult, Editor, Fail, Ok, SheetId } from "../../model/types";
import { findSheet } from "../../model/workbook";

const START = { row: 0, col: 0 };
const topLeft = (sheetId: SheetId): SelectionState => ({ sheetId, anchor: START, focus: START, whole: "none" });

/** 겹치지 않는 가장 작은 번호의 이름. */
function freeName(others: string[]): string {
  let n = 1;
  while (sheetNameError(`Sheet${n}`, others)) n++;
  return `Sheet${n}`;
}

/** 빈 시트를 지금 시트 바로 뒤에 더하고 고른다. 순서를 바꾸는 명령이 없어서, 더할 때 자리를 고를 수 있게 한다. */
export function addSheet(editor: Editor, name?: string): Ok<{ sheetId: SheetId }> | Fail<CommandErrorCode> {
  const { sheets } = editor.workbook;
  const names = sheets.map((sheet) => sheet.name);
  const newName = name ?? freeName(names);
  const code = sheetNameError(newName, names);
  if (code) return { ok: false, code };
  const added = createSheet(newName);
  const next = sheets.flatMap((sheet) => (sheet.id === getActiveSheet(editor) ? [sheet, added] : [sheet]));
  const result = runOps(editor, [{ type: "sheets", sheets: next }], topLeft(added.id));
  return result.ok ? { ok: true, sheetId: added.id } : result;
}

/** 고른 시트를 지우면 다음 시트를, 마지막이었으면 앞 시트를 고른다. 없는 시트면 `out-of-range`다. */
export function removeSheet(editor: Editor, sheetId: SheetId): CommandResult {
  const { sheets } = editor.workbook;
  const index = sheets.findIndex((sheet) => sheet.id === sheetId);
  if (index < 0) return { ok: false, code: "out-of-range" };
  const neighbor = sheets[index + 1] ?? sheets[index - 1];
  if (!neighbor) return { ok: false, code: "last-sheet" };
  const after = sheetId === getActiveSheet(editor) ? topLeft(neighbor.id) : undefined;
  return runOps(editor, [{ type: "sheets", sheets: sheets.filter((sheet) => sheet.id !== sheetId) }], after);
}

/** 이름이 그대로면 아무 일도 하지 않는다. 없는 시트면 `out-of-range`다. */
export function renameSheet(editor: Editor, sheetId: SheetId, name: string): CommandResult {
  const { sheets } = editor.workbook;
  const sheet = findSheet(editor.workbook, sheetId);
  if (!sheet) return { ok: false, code: "out-of-range" };
  if (sheet.name === name) return { ok: true };
  const code = sheetNameError(name, sheets.filter((other) => other !== sheet).map((other) => other.name));
  if (code) return { ok: false, code };
  return runOps(editor, [{ type: "sheets", sheetId, name }]);
}

/** 시트를 고르고 A1으로 간다. 문서를 바꾸는 일이 아니라 실행 취소에 남지 않는다. 없는 시트면 그대로 둔다. */
export function selectSheet(editor: Editor, sheetId: SheetId): void {
  if (findSheet(editor.workbook, sheetId)) setSelection(editor, topLeft(sheetId));
}
