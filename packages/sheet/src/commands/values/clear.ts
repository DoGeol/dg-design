import { activeSheet } from "../../editor/editor";
import { runOps } from "../../editor/history";
import { getSelection } from "../../editor/selection";
import { expandRange } from "../../model/merges";
import type { Column, CommandResult, Editor, Range } from "../../model/types";
import { ownFormat } from "../../styles/derive";

/** 명령이 다룰 범위. 준 범위는 걸친 병합까지 넓힌다. 안 주면 선택의 범위 그대로다. 표 밖이거나 거꾸로면 null. */
export function commandRange(editor: Editor, range?: Range): Range | null {
  if (!range) return getSelection(editor).range;
  const { merges, rowCount, colCount } = activeSheet(editor);
  const { r1, c1, r2, c2 } = range;
  const isInside = r1 >= 0 && c1 >= 0 && r1 <= r2 && c1 <= c2 && r2 < rowCount && c2 < colCount;
  return isInside && [r1, c1, r2, c2].every(Number.isInteger) ? expandRange(merges, range) : null;
}

/** 값만 지운다. 보이는 서식은 그대로다. */
export function clearRange(editor: Editor, range?: Range): CommandResult {
  const target = commandRange(editor, range);
  if (!target) return { ok: false, code: "out-of-range" };
  const { r1, c1, r2, c2 } = target;
  const sheet = activeSheet(editor);
  const columns = sheet.cols.slice(c1, c2 + 1).map((column, i): Partial<Column> | undefined => {
    if (!column?.k.subarray(r1, r2 + 1).some(Boolean)) return undefined;
    const s = column.s.slice(r1, r2 + 1);
    let isChanged = false;
    for (let r = r1; r <= r2; r++) {
      if (!column.k[r]) continue;
      const own = ownFormat(editor.workbook.styles, sheet, r, c1 + i, column.s[r]!);
      isChanged ||= own !== column.s[r];
      s[r - r1] = own;
    }
    const cleared = { v: new Float64Array(r2 - r1 + 1), k: new Uint8Array(r2 - r1 + 1) };
    return isChanged ? { ...cleared, s } : cleared;
  });
  return runOps(editor, columns.some(Boolean) ? [{ type: "cells", sheetId: sheet.id, row: r1, col: c1, columns }] : []);
}
