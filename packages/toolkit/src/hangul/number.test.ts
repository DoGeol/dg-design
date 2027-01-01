import { describe, expect, it } from "vitest";

import { mixNumber, readAmount, readCount, readDays, readNumber, readOrder } from "./number";

describe("readNumber", () => {
  it.each([
    [0, "영"],
    [1, "일"],
    [10, "십"],
    [1234, "천이백삼십사"],
    [1111, "천백십일"],
    [10000, "만"],
    [10001, "만 일"],
    [110000, "십일만"],
    [100010000, "일억 일만"],
    [10000000, "천만"],
    [1e12, "일조"],
    // 한글 맞춤법 제44항의 예
    [1234567898, "십이억 삼천사백오십육만 칠천팔백구십팔"],
    [-3, "마이너스 삼"],
    [-0, "영"],
    [3.14, "삼 점 일사"],
    [-0.05, "마이너스 영 점 영오"],
    [1e-7, "영 점 영영영영영영일"],
    [1.5e-7, "영 점 영영영영영영일오"],
    [Number.MAX_SAFE_INTEGER, "구천칠조 천구백구십이억 오천사백칠십사만 구백구십일"],
  ])("%s → %s", (n, expected) => expect(readNumber(n)).toBe(expected));

  it("안전한 정수를 넘으면 bigint로 읽는다", () => {
    expect(readNumber(10n ** 20n)).toBe("일해");
    expect(readNumber(-(10n ** 16n) - 1n)).toBe("마이너스 일경 일");
    expect(readNumber(10n ** 52n - 1n)).toMatch(/^구천구백구십구극 .* 구천구백구십구$/);
  });

  it.each([NaN, Infinity, -Infinity, 2 ** 53, 1e21, 10n ** 52n])("%s은 RangeError를 던진다", (n) => {
    expect(() => readNumber(n)).toThrow(RangeError);
    expect(() => readAmount(n)).toThrow(RangeError);
    expect(() => mixNumber(n)).toThrow(RangeError);
  });
});

it("readAmount는 일을 모두 적고 붙여 쓴다", () => {
  // 한글 맞춤법 제44항 해설의 예
  expect(`일금: ${readAmount(315678)}원정`).toBe("일금: 삼십일만오천육백칠십팔원정");
  expect(`돈: ${readAmount(1765000)}원`).toBe("돈: 일백칠십육만오천원");
  expect(readAmount(11110000)).toBe("일천일백일십일만");
  expect(readAmount(10000)).toBe("일만");
  expect(readAmount(0)).toBe("영");
});

it("mixNumber는 만, 억만 한글로 섞는다", () => {
  expect(mixNumber(1234567898)).toBe("12억 3456만 7898"); // 한글 맞춤법 제44항의 예
  expect([0, 999, 10000, 12340000, 100000001, -50000].map(mixNumber)).toEqual(["0", "999", "1만", "1234만", "1억 1", "-5만"]);
  expect([0.5, 12345.67, 10000.5].map(mixNumber)).toEqual(["0.5", "1만 2345.67", "1만 0.5"]);
  expect(mixNumber(10n ** 20n)).toBe("1해");
});

describe("우리말로 세는 수", () => {
  it("readCount는 단위가 없으면 홀로 쓰는 꼴이다", () => {
    expect([0, 1, 2, 3, 4, 5, 10, 20, 21, 99].map((n) => readCount(n))).toEqual(
      ["영", "하나", "둘", "셋", "넷", "다섯", "열", "스물", "스물하나", "아흔아홉"],
    );
  });

  it("readCount는 단위가 있으면 그 앞에 오는 꼴이다", () => {
    expect([0, 1, 2, 3, 4, 5, 11, 20, 21, 30].map((n) => readCount(n, "개"))).toEqual(
      ["영 개", "한 개", "두 개", "세 개", "네 개", "다섯 개", "열한 개", "스무 개", "스물한 개", "서른 개"],
    );
    expect(readCount(3, "")).toBe("세");
    expect([1, 2, 11].map((n) => readCount(n, "번째"))).toEqual(["첫 번째", "두 번째", "열한 번째"]);
  });

  it("백부터는 윗자리를 한자어로 읽는다", () => {
    expect([100, 103, 1234, 10000, 10003, 12120].map((n) => readCount(n, "개"))).toEqual(
      ["백 개", "백세 개", "천이백서른네 개", "만 개", "만 세 개", "만 이천백스무 개"],
    );
    expect(readCount(120)).toBe("백스물");
  });

  it("readOrder는 차례를 읽는다", () => {
    expect([1, 2, 3, 4, 5, 10, 11, 12, 13, 20, 22, 32, 100, 102].map(readOrder)).toEqual(
      ["첫째", "둘째", "셋째", "넷째", "다섯째", "열째", "열한째", "열두째", "열셋째", "스무째", "스물두째", "서른두째", "백째", "백두째"],
    );
  });

  it("readDays는 날수를 읽는다", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(readDays).join(" ")).toBe("하루 이틀 사흘 나흘 닷새 엿새 이레 여드레 아흐레 열흘");
    expect([11, 15, 20, 21, 29, 30, 45, 0].map(readDays)).toEqual(
      ["열하루", "열닷새", "스무날", "스무하루", "스무아흐레", "삼십 일", "사십오 일", "영 일"],
    );
  });

  it("셀 수 없는 수는 RangeError를 던진다", () => {
    for (const n of [-1, 1.5, NaN, Infinity, 2 ** 53]) {
      for (const read of [readCount, readOrder, readDays]) expect(() => read(n)).toThrow(RangeError);
    }
    expect(() => readOrder(0)).toThrow(RangeError);
  });
});
