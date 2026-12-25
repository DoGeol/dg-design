import { rangesOverlap } from "../../model/merges";
import type { Merge, Range } from "../../model/types";
import type { VisibleCell, VisibleRow } from "./types";

/**
 * 창에 그릴 행과 칸. 병합에 가려진 칸은 없고, 병합은 왼쪽 위 칸의 행에 한 번 나온다.
 * 그 행이 창보다 위에 있으면 병합 칸만 든 행을 따로 준다.
 */
export function visibleRows(merges: readonly Merge[], window: Range): VisibleRow[] {
  const plain: VisibleCell[] = [];
  for (let col = window.c1; col <= window.c2; col++) plain.push({ col, rowSpan: 1, colSpan: 1 });
  const rows = new Map<number, VisibleCell[]>();
  for (let row = window.r1; row <= window.r2; row++) rows.set(row, plain);

  for (const merge of merges) {
    if (!rangesOverlap(merge, window)) continue;
    const { r1, c1, r2, c2 } = merge;
    for (let row = Math.max(r1, window.r1); row <= Math.min(r2, window.r2); row++)
      rows.set(row, rows.get(row)!.filter(({ col }) => col < c1 || col > c2));
    const cells = [...(rows.get(r1) ?? []), { col: c1, rowSpan: r2 - r1 + 1, colSpan: c2 - c1 + 1 }];
    rows.set(r1, cells.sort((a, b) => a.col - b.col));
  }
  // DOM 순서가 읽는 순서다.
  return [...rows].sort(([a], [b]) => a - b).map(([row, cells]) => ({ row, cells }));
}
