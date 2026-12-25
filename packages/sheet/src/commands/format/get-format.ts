import { cellFormat } from "../../editor/cell-read";
import { activeSheet } from "../../editor/editor";
import { getSelection } from "../../editor/selection";
import { findMerge } from "../../model/merges";
import type { CellFormat, Editor } from "../../model/types";

/** 칸의 지금 서식. 안 주면 활성 셀이다. 병합에 덮인 칸이면 왼쪽 위 칸의 것이다. 돌려준 객체는 고치지 않는다. */
export function getFormat(editor: Editor, { row, col } = getSelection(editor).active): CellFormat {
  const sheet = activeSheet(editor);
  const merge = findMerge(sheet.merges, row, col);
  return cellFormat(editor.workbook, sheet, merge?.r1 ?? row, merge?.c1 ?? col);
}
