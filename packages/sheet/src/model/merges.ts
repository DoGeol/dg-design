import { MAX_COLS } from "./address";
import type { Merge, Range } from "./types";

export function rangesOverlap(a: Range, b: Range): boolean {
  return a.r1 <= b.r2 && b.r1 <= a.r2 && a.c1 <= b.c2 && b.c1 <= a.c2;
}

/** 칸을 덮는 병합. 없으면 `undefined`. */
export function findMerge(merges: readonly Merge[], row: number, col: number): Merge | undefined {
  // shortcut: 목록을 모두 훑는다(10만 개에 0.1ms 남짓). 느려지면 행으로 나눈 색인을 둔다.
  return merges.find((m) => m.r1 <= row && row <= m.r2 && m.c1 <= col && col <= m.c2);
}

export const sameRange = (a: Range, b: Range): boolean => a.r1 === b.r1 && a.c1 === b.c1 && a.r2 === b.r2 && a.c2 === b.c2;

/** 걸친 병합이 통째로 들어갈 때까지 범위를 넓힌다. */
export function expandRange(merges: readonly Merge[], range: Range): Range {
  let { r1, c1, r2, c2 } = range;
  // 넓어진 범위에 다른 병합이 새로 걸칠 수 있어, 더 넓어지지 않을 때까지 돈다.
  // shortcut: 계단처럼 꼬리를 무는 병합이 거꾸로 적혀 있으면 병합 수의 제곱으로 느려진다. 그런 파일이 나오면 색인을 둔다.
  for (let changed = true; changed; ) {
    changed = false;
    for (const m of merges) {
      if (m.r1 > r2 || r1 > m.r2 || m.c1 > c2 || c1 > m.c2) continue;
      if (m.r1 >= r1 && m.r2 <= r2 && m.c1 >= c1 && m.c2 <= c2) continue;
      r1 = Math.min(r1, m.r1);
      c1 = Math.min(c1, m.c1);
      r2 = Math.max(r2, m.r2);
      c2 = Math.max(c2, m.c2);
      changed = true;
    }
  }
  return { r1, c1, r2, c2 };
}

/** 서로 겹치는 병합이 있는가. 병합은 열 한계 안에 있어야 한다. */
export function hasOverlap(merges: readonly Merge[]): boolean {
  if (merges.length < 2) return false;
  // 위에서 아래로 내려가며 열마다 어느 행까지 덮였는지 적는다. 병합끼리 견주면 많을 때 제곱으로 느려진다.
  const coveredTo = new Int32Array(MAX_COLS).fill(-1);
  for (const m of [...merges].sort((a, b) => a.r1 - b.r1)) {
    for (let c = m.c1; c <= m.c2; c++) {
      if (coveredTo[c]! >= m.r1) return true;
      coveredTo[c] = m.r2;
    }
  }
  return false;
}
