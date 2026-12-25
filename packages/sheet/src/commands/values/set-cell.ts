import { activeSheet } from "../../editor/editor";
import { runOps } from "../../editor/history";
import type { Op } from "../../editor/ops";
import { MAX_TEXT_LENGTH } from "../../model/check";
import { formatIdAt } from "../../model/sheet";
import type { CellRef, CommandResult, Editor, Sheet, Workbook } from "../../model/types";
import { ownFormat } from "../../styles/derive";
import { commandRange } from "./clear";
import { type NewCell, editText, readInput, unixLines } from "./input";

/** `at`부터 `rows` × `cols`칸을 새로 채우는 조각. `cellAt`이 null을 주면 그만두고 null이다. */
export function cellsOp(
  { styles }: Workbook,
  sheet: Sheet,
  at: CellRef,
  rows: number,
  cols: number,
  cellAt: (row: number, col: number) => NewCell | null,
): Op | null {
  const columns = [];
  for (let c = 0; c < cols; c++) {
    const column = { v: new Float64Array(rows), k: new Uint8Array(rows), s: new Uint16Array(rows) };
    const col = at.col + c;
    for (let r = 0; r < rows; r++) {
      const cell = cellAt(r, c);
      if (!cell) return null;
      const row = at.row + r;
      column.k[r] = cell.k;
      column.v[r] = cell.v;
      // 빈 칸이 물려받을 서식과 같으면 적지 않는다. 적으면 빈 칸이 내용으로 세어져 표와 파일이 커진다.
      const inherited = sheet.rowFormat[row] || (sheet.colFormat[col] ?? 0);
      if (cell.k) column.s[r] = cell.s;
      else if (cell.s !== inherited) column.s[r] = ownFormat(styles, sheet, row, col, cell.s);
    }
    columns.push(column);
  }
  return { type: "cells", sheetId: sheet.id, row: at.row, col: at.col, columns };
}

/** 친 글자를 해석해 넣는다. 병합에 덮인 칸이면 왼쪽 위 칸에 넣는다. */
export function setCell(editor: Editor, { row, col }: CellRef, input: string): CommandResult {
  const target = commandRange(editor, { r1: row, c1: col, r2: row, c2: col });
  if (!target) return { ok: false, code: "out-of-range" };
  const at = { row: target.r1, col: target.c1 };
  const { workbook } = editor;
  const sheet = activeSheet(editor);
  const text = unixLines(input);
  // 편집 글자는 17자리까지 내는데 숫자로 읽는 것은 15자리까지다. 이 줄이 없으면 열었다 닫기만 해도 숫자가 글자가 된다.
  if (text === editText(workbook, sheet, at.row, at.col)) return { ok: true };
  if (text.length > MAX_TEXT_LENGTH) return { ok: false, code: "text-too-long" };
  const op = cellsOp(workbook, sheet, at, 1, 1, () => readInput(workbook, formatIdAt(sheet, at.row, at.col), text));
  return op ? runOps(editor, [op]) : { ok: false, code: "limit-exceeded" };
}
