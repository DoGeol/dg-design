import { describe, expect, it } from "vitest";

import { fitNumber, formatNumber, parseNumber } from "./number";

const fit = (value: number, step = 1, min?: number, max?: number) =>
  fitNumber(value, { min, max, step, grouping: true });

describe("parseNumber", () => {
  it.each([
    ["1,234,567", 1234567],
    [" １２ ", 12],
    ["－１．５", -1.5],
    ["\u22123,000", -3000],
    ["+7", 7],
    [".5", 0.5],
    ["5.", 5],
    ["  ", null],
    ["1e3", undefined],
    ["0x10", undefined],
    ["3만", undefined],
    ["10²", undefined],
    ["①②", undefined],
    ["12,000원", undefined],
    ["1.2.3", undefined],
    ["-", undefined],
  ])("%j", (text, expected) => {
    expect(parseNumber(text)).toBe(expected);
  });
});

describe("fitNumber", () => {
  it.each([
    ["max보다 크면 max", fit(500_000, 1, 0, 50_000), 50_000],
    ["min보다 작으면 min", fit(-3, 1, 1, 12), 1],
    ["max만 있으면 아래는 열려 있다", fit(-500, 1, undefined, 10), -500],
    ["min만 있으면 위는 열려 있다", fit(500, 1, 0), 500],
    ["범위 안은 그대로", fit(7, 1, 1, 12), 7],
    ["정수 칸은 반올림", fit(12.5), 13],
    ["음수도 0에서 먼 쪽으로", fit(-12.5), -13],
    ["한 자리로", fit(0.26, 0.1), 0.3],
    ["이진 오차로 내려가지 않는다", fit(1.005, 0.01), 1.01],
    ["더한 오차를 지운다", fit(0.1 + 0.2, 0.1), 0.3],
    ["step 배수로는 맞추지 않는다", fit(12, 5), 12],
    ["max가 step보다 잘면 안쪽 값", fit(500, 1, 0, 10.7), 10],
    ["max와 같은 수를 쳐도 넘지 않는다", fit(10.7, 1, 0, 10.7), 10],
    ["min이 step보다 잘면 안쪽 값", fit(0, 1, 0.3), 1],
    ["음수 min도 안쪽 값", fit(-99, 0.1, -1.25), -1.2],
    ["min이 max보다 크면 max를 넘지 않는다", fit(5, 1, 1, 0), 0],
    ["안전한 정수까지", fit(1e30), Number.MAX_SAFE_INTEGER],
    ["아래쪽도", fit(-Infinity), -Number.MAX_SAFE_INTEGER],
    ["더 큰 max를 줘도 안전한 정수까지", fit(1e30, 1, 0, 1e20), Number.MAX_SAFE_INTEGER],
    ["소수는 유효 숫자 15자리까지", fit(1e30, 0.01), 1e13],
    ["-0은 0", fit(-0.04, 0.1), 0],
  ])("%s", (_, actual, expected) => {
    // toBe는 0과 -0을 가른다.
    expect(actual).toBe(expected);
  });

  it("고친 값은 화면에 그대로 보이고 범위 안이다", () => {
    for (const step of [1, 0.1, 0.01, 0.5, 5]) {
      for (const [min, max] of [[-3.333, 7.777], [0.07, 1.07], [undefined, 9.999], [-0.004, undefined]] as const) {
        for (let n = -12; n < 12; n += 0.0737) {
          const value = fit(n, step, min, max);
          expect(value).toBeGreaterThanOrEqual(min ?? -Infinity);
          expect(value).toBeLessThanOrEqual(max ?? Infinity);
          expect(parseNumber(formatNumber(value, { step, grouping: true }))).toBe(value);
          expect(fit(value, step, min, max)).toBe(value);
        }
      }
    }
  });
});

describe("formatNumber", () => {
  it.each([
    [1234567, 1, true, "1,234,567"],
    [2026, 1, true, "2,026"],
    [2026, 1, false, "2026"],
    [1234.5, 0.1, true, "1,234.5"],
    [12.56, 1, true, "13"],
    [-0.04, 0.1, true, "0"],
    [null, 1, true, ""],
  ])("%s (step %s, grouping %s)", (value, step, grouping, expected) => {
    expect(formatNumber(value, { step, grouping })).toBe(expected);
  });
});
