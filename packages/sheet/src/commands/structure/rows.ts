import type { CommandResult, Editor } from "../../model/types";
import { deleteLines, insertLines } from "./lines";

/** `at`행 위에 빈 행을 넣는다. 안 주면 선택한 행 위에 선택한 수만큼 넣는다. `at`이 표의 행 수와 같으면 끝에 더한다. */
export function insertRows(editor: Editor, at?: number, count?: number): CommandResult {
  return insertLines(editor, "row", at, count);
}

/** 행을 지운다. 안 주면 선택한 행이다. 모든 행을 지울 수는 없다(`out-of-range`). */
export function deleteRows(editor: Editor, start?: number, count?: number): CommandResult {
  return deleteLines(editor, "row", start, count);
}
