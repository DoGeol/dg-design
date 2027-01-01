import { describe, expect, it } from "vitest";

import { fit, formatPercent, formatShort, heatLevel, niceTicks } from "./math";

describe("niceTicks", () => {
  it.each([
    [0, 413, [0, 100, 200, 300, 400, 500]],
    [0, 1070, [0, 250, 500, 750, 1000, 1250]],
    [0, 0.7, [0, 0.2, 0.4, 0.6, 0.8]],
    [0, 5, [0, 1, 2, 3, 4, 5]],
    [-30, 80, [-50, -25, 0, 25, 50, 75, 100]],
    [-8, -3, [-8, -6, -4, -2, 0]],
    [20, 90, [0, 20, 40, 60, 80, 100]],
    [0, 0, [0, 1]],
  ])("%s~%s", (min, max, ticks) => expect(niceTicks(min, max)).toEqual(ticks));
});

it("1만부터 줄여 쓰고, 1% 아래는 0%로 보이지 않게 한다", () => {
  expect([1250, 9999, 25_000, 123_000_000, -30_000].map(formatShort)).toEqual(["1,250", "9,999", "2.5만", "1.23억", "-3만"]);
  // 눈금의 글자가 선의 자리와 다르면 안 된다.
  expect(niceTicks(0, 12_000).map(formatShort)).toEqual(["0", "2,500", "5,000", "7,500", "1만", "1.25만"]);
  expect([formatPercent(1, 3), formatPercent(4, 1000), formatPercent(0, 10), formatPercent(3, 0)]).toEqual(["33%", "0.4%", "0%", "0%"]);
});

it("히트맵은 최댓값에 견준 네 단계이고 0 이하는 빈 칸이다", () => {
  expect([-1, 0, 1, 25, 26, 100].map((value) => heatLevel(value, 100))).toEqual([-1, -1, 0, 0, 1, 3]);
  expect(heatLevel(0, 0)).toBe(-1);
});

it("폭을 넘는 이름만 줄인다", () => {
  expect(fit("머그컵", 40)).toBe("머그컵");
  expect(fit("겨울 이불 세트", 60)).toBe("겨울 이…");
});
