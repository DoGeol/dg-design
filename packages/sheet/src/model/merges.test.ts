import { describe, expect, it } from "vitest";
import { MAX_COLS } from "./address";
import { expandRange, findMerge, hasOverlap, rangesOverlap } from "./merges";
import type { Range } from "./types";

const range = (r1: number, c1: number, r2: number, c2: number): Range => ({ r1, c1, r2, c2 });

it("덮인 칸 어디서든 병합을 찾는다", () => {
  const merges = [range(0, 0, 1, 1), range(3, 2, 5, 2)];
  expect(findMerge(merges, 1, 1)).toBe(merges[0]);
  expect(findMerge(merges, 5, 2)).toBe(merges[1]);
  expect(findMerge(merges, 2, 2)).toBeUndefined();
  expect(findMerge(merges, 5, 3)).toBeUndefined();
});

it("끝 칸 하나만 닿아도 겹친 것이고, 맞붙은 것은 아니다", () => {
  expect(rangesOverlap(range(0, 0, 2, 2), range(2, 2, 3, 3))).toBe(true);
  expect(rangesOverlap(range(0, 0, 2, 2), range(3, 0, 4, 2))).toBe(false);
  expect(rangesOverlap(range(0, 0, 2, 2), range(0, 3, 2, 4))).toBe(false);
});

describe("범위 넓히기", () => {
  it("걸친 병합까지 넓히고, 넓어져서 새로 걸친 병합도 담는다", () => {
    // 두 번째 병합은 첫 번째 때문에 넓어진 뒤에야 걸친다. 목록 순서는 거꾸로다.
    const merges = [range(3, 3, 6, 4), range(1, 1, 3, 3)];
    expect(expandRange(merges, range(0, 0, 1, 1))).toEqual(range(0, 0, 6, 4));
  });

  it.each([
    ["아래", range(0, 0, 2, 0), range(0, 0, 0, 0)],
    ["위", range(0, 0, 2, 0), range(2, 0, 2, 0)],
    ["오른쪽", range(0, 0, 0, 2), range(0, 0, 0, 0)],
    ["왼쪽", range(0, 0, 0, 2), range(0, 2, 0, 2)],
  ])("%s로만 삐져나온 병합도 담는다", (_, merge, selected) => {
    expect(expandRange([merge], selected)).toEqual(merge);
  });

  it("걸치지 않거나 이미 담은 병합에는 그대로다", () => {
    expect(expandRange([range(5, 5, 6, 6)], range(0, 0, 4, 9))).toEqual(range(0, 0, 4, 9));
    expect(expandRange([range(1, 1, 2, 2)], range(0, 0, 4, 4))).toEqual(range(0, 0, 4, 4));
  });
});

describe("겹침 검사", () => {
  it("맞붙은 병합은 겹치지 않는다", () => {
    expect(hasOverlap([])).toBe(false);
    expect(hasOverlap([range(0, 0, 1, 1), range(0, 2, 1, 3), range(2, 0, 3, 3)])).toBe(false);
    expect(hasOverlap([range(0, MAX_COLS - 2, 0, MAX_COLS - 1), range(1, 0, 1, MAX_COLS - 1)])).toBe(false);
  });

  it("한 칸이라도 겹치면 순서와 상관없이 찾는다", () => {
    const pairs = [
      [range(0, 0, 2, 2), range(2, 2, 3, 3)],
      [range(0, 0, 9, 0), range(4, 0, 5, 1)],
      [range(0, 0, 1, 1), range(0, 0, 1, 1)],
      [range(0, 0, 0, MAX_COLS - 1), range(0, MAX_COLS - 1, 1, MAX_COLS - 1)],
    ];
    for (const [a, b] of pairs) {
      expect(hasOverlap([a!, b!])).toBe(true);
      expect(hasOverlap([b!, a!])).toBe(true);
    }
  });

  it("짝마다 견준 결과와 같다", () => {
    let seed = 1;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    let overlapping = 0;
    for (let round = 0; round < 500; round++) {
      const merges = Array.from({ length: 4 }, () => {
        const r1 = random(10);
        const c1 = random(10);
        return range(r1, c1, r1 + random(4), c1 + random(4));
      });
      const expected = merges.some((a, i) => merges.some((b, j) => i < j && rangesOverlap(a, b)));
      expect(hasOverlap(merges)).toBe(expected);
      if (expected) overlapping++;
    }
    expect(overlapping).toBeGreaterThan(50);
    expect(overlapping).toBeLessThan(450);
  });
});
