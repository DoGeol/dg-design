import type { Op } from "../../editor/ops";
import { ensureColumn, readCell } from "../../model/column-store";
import { formatIdAt } from "../../model/sheet";
import type { Column, Merge, Sheet, StyleTable, Workbook } from "../../model/types";
import { ownFormat } from "../../styles/derive";
import { xfXml } from "../../styles/resolve";

export type Axis = "row" | "col";

/** 병합의 처음 줄과 끝 줄을 저마다의 함수로 옮긴 새 병합. */
function moveLines(merge: Merge, axis: Axis, first: (line: number) => number, last: (line: number) => number): Merge {
  const { r1, c1, r2, c2 } = merge;
  return axis === "row" ? { r1: first(r1), c1, r2: last(r2), c2 } : { r1, c1: first(c1), r2, c2: last(c2) };
}

/** `at`에 `count`줄을 넣은 뒤의 병합 목록. */
export function insertIntoMerges(merges: readonly Merge[], axis: Axis, at: number, count: number): Merge[] {
  const move = (line: number) => (line >= at ? line + count : line);
  return merges.map((merge) => moveLines(merge, axis, move, move));
}

/** `at`부터 `count`줄을 지운 뒤의 병합 목록. 다 지워졌거나 한 칸만 남은 병합은 빠진다. */
export function deleteFromMerges(merges: readonly Merge[], axis: Axis, at: number, count: number): Merge[] {
  const first = (line: number) => (line < at ? line : Math.max(line - count, at));
  const last = (line: number) => (line < at ? line : Math.max(line - count, at - 1));
  return merges
    .map((merge) => moveLines(merge, axis, first, last))
    .filter(({ r1, c1, r2, c2 }) => r1 <= r2 && c1 <= c2 && (r1 < r2 || c1 < c2));
}

/** 테두리 말고는 같은 서식인가. 화면에 그리지 않는 회전과 들여쓰기도 받은 파일에는 남아야 해서 원문을 견준다. */
function isSameButBorder(styles: StyleTable, a: number, b: number): boolean {
  const rest = (id: number) => xfXml(styles, id).replace(/\s(?:borderId|applyBorder)\s*=\s*(?:"[^"]*"|'[^']*')/g, "");
  return a === b || rest(a) === rest(b);
}

/**
 * 왼쪽 위 칸은 지워지지만 병합의 일부가 남을 때, 그 값을 지우고 남는 첫 줄로 옮기는 조각. 한 칸만 남아 병합이 풀려도 값은 옮긴다. 옮길 것이 없으면 빈 목록이다.
 * 줄을 지우기 전의 자리로 적으므로 지우는 조각보다 먼저 적용한다.
 */
export function moveMergedValues({ styles }: Workbook, sheet: Sheet, axis: Axis, at: number, count: number): Op[] {
  const next = at + count;
  const start = axis === "row" ? "r1" : "c1";
  const cut = sheet.merges.filter(
    (merge) => merge[start] >= at && merge[start] < next && merge[axis === "row" ? "r2" : "c2"] >= next,
  );
  let top = Infinity;
  let bottom = 0;
  for (const { r1 } of cut) {
    top = Math.min(top, axis === "row" ? next : r1);
    bottom = Math.max(bottom, axis === "row" ? next : r1);
  }
  // 새 왼쪽 위 칸은 모두 한 줄에 있다. 조각을 병합마다 두면 열을 지울 때 수만 개가 될 수 있어 하나로 묶는다.
  const columns: Column[] = [];
  for (const { r1, c1 } of cut) {
    const [row, col] = axis === "row" ? [next, c1] : [r1, next];
    const { k, v } = readCell(sheet, r1, c1);
    const from = formatIdAt(sheet, r1, c1);
    const to = formatIdAt(sheet, row, col);
    // 덮여 있던 칸의 테두리는 병합의 바깥 선이다. 나머지 서식이 다를 때만 서식까지 옮긴다.
    const isSame = isSameButBorder(styles, from, to);
    if (!k && isSame) continue;
    const old = ensureColumn(sheet, col);
    const column = (columns[col] ??= {
      v: old.v.slice(top, bottom + 1),
      k: old.k.slice(top, bottom + 1),
      s: old.s.slice(top, bottom + 1),
    });
    column.k[row - top] = k;
    column.v[row - top] = v;
    column.s[row - top] = isSame ? to : k ? from : ownFormat(styles, sheet, row, col, from);
  }
  return columns.length ? [{ type: "cells", sheetId: sheet.id, row: top, col: 0, columns }] : [];
}
