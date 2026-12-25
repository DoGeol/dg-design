import type { CommandResult, Editor } from "../../model/types";
import { deleteLines, insertLines } from "./lines";

/** `at`열 왼쪽에 빈 열을 넣는다. 안 주면 선택한 열 왼쪽에 선택한 수만큼 넣는다. `at`이 표의 열 수와 같으면 끝에 더한다. */
export function insertColumns(editor: Editor, at?: number, count?: number): CommandResult {
  return insertLines(editor, "col", at, count);
}

/** 열을 지운다. 안 주면 선택한 열이다. 모든 열을 지울 수는 없다(`out-of-range`). */
export function deleteColumns(editor: Editor, start?: number, count?: number): CommandResult {
  return deleteLines(editor, "col", start, count);
}
