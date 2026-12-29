import { describe, expect, it } from "vitest";

import { parseTime, timeFormatter, toMinutes, toValue } from "./time";

const at = (value: string) => toMinutes(value)!;
const KO = { locale: "ko-KR" };

describe("시각 읽기", () => {
  it.each([
    ["930", "09:30"], ["1417", "14:17"], ["9", "09:00"], ["14", "14:00"], ["14:17", "14:17"], ["9:5", "09:05"], ["9.30", "09:30"],
    ["오후 3시", "15:00"], ["오후3시30분", "15:30"], ["3시 반", "03:30"], ["오전 12시", "00:00"], ["오후 12:10", "12:10"], ["오후 930", "21:30"],
    ["3pm", "15:00"], ["3:30 P.M.", "15:30"], ["am 7", "07:00"], ["0:05", "00:05"], ["12:30", "12:30"], [" 9 : 30 ", "09:30"],
  ])("%s는 %s다", (text, value) => {
    for (const hourCycle of [undefined, 12, 24] as const) {
      expect(toValue(parseTime(text, { ...KO, hourCycle })!), `${hourCycle}`).toBe(value);
    }
  });

  it.each(["abc", "25:00", "24:00", "9:60", "970", "오후 19시", "오후 0시", "오전 3시 오후", "12345", "3시 30분에", "-3"])("%s는 읽지 않는다", (text) => {
    expect(parseTime(text, KO)).toBeUndefined();
  });

  it("빈 칸은 null이다", () => {
    expect(parseTime("  ", KO)).toBeNull();
  });

  it("고를 수 없는 시각이면 열두 시간 다른 쪽을 본다. 오전·오후를 적었거나 양쪽 다 안 되면 그대로다", () => {
    const after = (minutes: number) => minutes > at("14:00");
    expect(parseTime("3:30", KO, after)).toBe(at("15:30"));
    expect(parseTime("1530", KO, after)).toBe(at("15:30"));
    expect(parseTime("오전 3:30", KO, after)).toBe(at("03:30"));
    expect(parseTime("1:30", KO, after)).toBe(at("01:30"));
    expect(parseTime("12:30", KO, (minutes) => minutes < at("06:00"))).toBe(at("00:30"));
  });

  it.each(["ko-KR", "en-US", "ja-JP", "de-DE", "fr-CA", "ar-EG", "fi", "da-DK", "bg", "es", "zh-CN"])("%s에서 스스로 보인 글자를 다시 읽는다", (locale) => {
    for (const hourCycle of [undefined, 12, 24] as const) {
      const { format } = timeFormatter({ locale, hourCycle });
      for (const value of ["00:00", "00:30", "09:05", "12:00", "12:30", "15:30", "23:59"]) {
        const text = format(at(value));
        expect(toValue(parseTime(text, { locale, hourCycle }) ?? -1), text).toBe(value);
      }
    }
  });

  it("값의 모양이 다르면 읽지 않고, 초는 버린다", () => {
    expect([toMinutes("09:30:15"), toMinutes("9:30"), toMinutes("24:00"), toMinutes(null)]).toEqual([570, undefined, undefined, undefined]);
  });

  it("12시간제는 앞의 0을 빼고 24시간제는 두 자리로 맞춘다", () => {
    expect(timeFormatter(KO).format(at("09:05"))).toBe("오전 9:05");
    expect(timeFormatter({ ...KO, hourCycle: 24 }).format(at("09:05"))).toBe("09:05");
    expect(timeFormatter({ ...KO, hourCycle: 24 }).format(0)).toBe("00:00");
  });
});
