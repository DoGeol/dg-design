import { colPx, defaultWidth, rowPx } from "../../model/size";
import type { Sheet } from "../../model/types";
import type { Axis } from "./types";

function buildAxis(count: number, sizeAt: (index: number) => number): Axis {
  const offsets = new Float64Array(count + 1);
  for (let i = 0; i < count; i++) offsets[i + 1] = offsets[i]! + sizeAt(i);
  return { count, offsets };
}

/** 높이나 행 수가 바뀌면 통째로 다시 만든다. */
export function rowAxis(sheet: Sheet): Axis {
  const fallback = rowPx(sheet.defaultRowHeight);
  return buildAxis(sheet.rowCount, (r) => (sheet.rowHeight[r] ? rowPx(sheet.rowHeight[r]!) : fallback));
}

/** 너비나 열 수가 바뀌면 통째로 다시 만든다. */
export function colAxis(sheet: Sheet): Axis {
  const fallback = colPx(defaultWidth(sheet));
  return buildAxis(sheet.colCount, (c) => (Number.isNaN(sheet.colWidth[c]!) ? fallback : colPx(sheet.colWidth[c]!)));
}

/** px가 놓인 줄. 표를 벗어나면 첫 줄이나 끝 줄이다. */
export function indexAt({ count, offsets }: Axis, px: number): number {
  let low = 0;
  let high = count - 1;
  while (low < high) {
    const middle = (low + high + 1) >>> 1;
    if (offsets[middle]! <= px) low = middle;
    else high = middle - 1;
  }
  return low;
}

/** `first`부터 `last`까지(끝 포함)의 길이. */
export function spanPx({ offsets }: Axis, first: number, last: number): number {
  return offsets[last + 1]! - offsets[first]!;
}
