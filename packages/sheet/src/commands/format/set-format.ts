import { activeSheet } from "../../editor/editor";
import { runOps } from "../../editor/history";
import type { Op } from "../../editor/ops";
import { inheritedFormatId } from "../../model/sheet";
import type { Column, CommandResult, Editor, FormatPatch, Range, Sheet, StyleTable } from "../../model/types";
import { derive, ownFormat } from "../../styles/derive";
import { indexOf } from "../../styles/parse";
import { commandRange } from "../values/clear";

/** 서식 표를 지금으로 돌려놓는 함수. 거절된 명령이 덧붙인 것을 두면 표가 가득 차서 그 뒤의 명령까지 모두 거절된다. */
function markStyles(table: StyleTable): () => void {
  const { added, cellXfs } = table;
  const [fonts, fills, numFmts, xfs] = [added.fonts.length, added.fills.length, added.numFmts.length, added.cellXfs.length];
  return () => {
    const index = indexOf(table);
    for (const xml of added.fonts.splice(fonts)) index.fontIds.delete(xml);
    for (const xml of added.fills.splice(fills)) index.fillIds.delete(xml);
    for (const [id, code] of added.numFmts.splice(numFmts)) {
      index.usedFormatIds.delete(id);
      index.formatIds.delete(code);
    }
    const first = cellXfs.length + xfs;
    // `ownFormat`이 만든 복제는 원문이 0번과 같아서, 원문으로 지우면 0번을 잃는다.
    for (const xml of added.cellXfs.splice(xfs)) if (index.xfIds.get(xml)! >= first) index.xfIds.delete(xml);
    if (index.plainId! >= first) index.plainId = undefined;
  };
}

/** 서식 수의 한계를 넘으면 null. */
function formatOps(styles: StyleTable, sheet: Sheet, { r1, c1, r2, c2 }: Range, patch: FormatPatch): Op[] | null {
  const { id: sheetId, rowCount, colCount } = sheet;
  let isFull = false;
  const made = new Map<number, number>();
  const next = (id: number): number => {
    const known = made.get(id);
    if (known !== undefined || isFull) return known ?? id;
    const derived = derive(styles, id, patch);
    isFull = derived === null;
    made.set(id, derived ?? id);
    return derived ?? id;
  };

  // 줄 전체면 줄의 서식을 바꾼다. 빈 칸마다 적으면 표 끝까지 내용으로 세어져 파일이 커지고 한계에 걸린다.
  const isColumns = r1 === 0 && r2 === rowCount - 1;
  const isRows = !isColumns && c1 === 0 && c2 === colCount - 1;
  // 줄의 서식을 바꾼 뒤의 시트. 빈 칸이 무엇을 물려받을지는 이것으로 본다.
  const after = { ...sheet, rowFormat: sheet.rowFormat.slice(), colFormat: sheet.colFormat.slice() };
  if (isColumns) for (let c = c1; c <= c2; c++) after.colFormat[c] = next(sheet.colFormat[c]!);
  // 행의 서식은 표 밖의 열까지 덮는다. 처음 만들 때 그 열들이 갖던 서식에서 시작해야 배경과 글꼴이 남는다.
  // shortcut: 표 밖 열들의 서식이 여러 가지면 첫 열의 것만 지킨다. 그런 파일이 나오면 표를 그 열까지 넓혀 칸마다 적는다.
  const beyond = sheet.colFormat[colCount] ?? 0;
  if (isRows)
    for (let r = r1; r <= r2; r++) {
      const old = sheet.rowFormat[r]!;
      const id = next(old || beyond);
      if (id !== (old || beyond)) after.rowFormat[r] = id === beyond ? 0 : ownFormat(styles, sheet, r, colCount, id);
    }

  const columns = Array.from({ length: c2 - c1 + 1 }, (_, i): Partial<Column> | undefined => {
    const col = c1 + i;
    const column = sheet.cols[col];
    const s = column ? column.s.slice(r1, r2 + 1) : new Uint16Array(r2 - r1 + 1);
    let isChanged = false;
    for (let r = 0; r < s.length; r++) {
      const row = r1 + r;
      const old = s[r]!;
      const isEmpty = !column?.k[row];
      const isInherited = isEmpty && old === 0;
      let id = next(isInherited ? inheritedFormatId(sheet, row, col) : old);
      if (!isInherited && id === old) continue;
      if (isEmpty) id = ownFormat(styles, after, row, col, id);
      if (isEmpty && id === inheritedFormatId(after, row, col)) id = 0;
      if (id === old) continue;
      s[r] = id;
      isChanged = true;
    }
    return isChanged ? { s } : undefined;
  });
  if (isFull) return null;

  const ops: Op[] = [];
  const rowFormats = after.rowFormat.slice(r1, r2 + 1);
  const colFormats = after.colFormat.slice(c1, c2 + 1);
  if (rowFormats.some((id, i) => id !== sheet.rowFormat[r1 + i])) ops.push({ type: "format", sheetId, axis: "row", at: r1, formats: rowFormats });
  if (colFormats.some((id, i) => id !== sheet.colFormat[c1 + i])) ops.push({ type: "format", sheetId, axis: "column", at: c1, formats: colFormats });
  if (columns.some(Boolean)) ops.push({ type: "cells", sheetId, row: r1, col: c1, columns });
  return ops;
}

/**
 * 범위(안 주면 선택)의 서식에서 `patch`에 적은 것만 바꾼다. 칸마다 다른 나머지 서식은 그대로다.
 * 줄 전체면 빈 칸이 물려받을 줄의 서식을 바꾼다. 색이 `#RRGGBB`가 아니면 `TypeError`를 던진다.
 */
export function setFormat(editor: Editor, patch: FormatPatch, range?: Range): CommandResult {
  const target = commandRange(editor, range);
  if (!target) return { ok: false, code: "out-of-range" };
  const { styles } = editor.workbook;
  const restoreStyles = markStyles(styles);
  const ops = formatOps(styles, activeSheet(editor), target, patch);
  const result: CommandResult = ops ? runOps(editor, ops) : { ok: false, code: "limit-exceeded" };
  if (!result.ok) restoreStyles();
  return result;
}
