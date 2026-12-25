import type { Range } from "../../model/types";
import { indexAt } from "./axis";
import type { Axis, Viewport } from "./types";

// 화면 밖에 미리 그려 두는 줄. 행을 20으로 늘리면 느린 프레임이 뚜렷이 는다.
const OVERSCAN_ROWS = 6;
const OVERSCAN_COLS = 2;

/** 그릴 범위. 줄이 없는 축은 끝이 -1이다. */
export function visibleWindow(rows: Axis, cols: Axis, { top, left, width, height }: Viewport): Range {
  return {
    r1: Math.max(0, indexAt(rows, top) - OVERSCAN_ROWS),
    c1: Math.max(0, indexAt(cols, left) - OVERSCAN_COLS),
    r2: Math.min(rows.count - 1, indexAt(rows, top + height) + OVERSCAN_ROWS),
    c2: Math.min(cols.count - 1, indexAt(cols, left + width) + OVERSCAN_COLS),
  };
}
