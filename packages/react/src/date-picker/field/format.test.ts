import { CalendarDate, CalendarDateTime } from "@internationalized/date";
import { describe, expect, it } from "vitest";
import { dateInputPlaceholder, formatDateInput, formatTimeInput, normalizeDateInput, normalizeTimeInput } from "./format";

describe("DatePicker input formats", () => {
  it("uses locale date order while accepting canonical ISO", () => {
    const date = new CalendarDate(2026, 9, 27);
    expect(formatDateInput(date, { locale: "en-US" })).toContain("09/27/2026");
    expect(formatDateInput(date, { locale: "ko-KR" })).toContain("2026");
    expect(normalizeDateInput("09/27/2026", { locale: "en-US" })).toEqual({ valid: true, value: "2026-09-27" });
    expect(normalizeDateInput("2026. 09. 27.", { locale: "ko-KR" })).toEqual({ valid: true, value: "2026-09-27" });
    expect(normalizeDateInput("2026-09-27", { locale: "en-US" })).toEqual({ valid: true, value: "2026-09-27" });
    expect(dateInputPlaceholder({ locale: "en-US" })).toContain("YYYY");
  });

  it("preserves incomplete inputs and handles 12/24 hour formats", () => {
    expect(normalizeDateInput("09/27", { locale: "en-US" })).toMatchObject({ valid: false, error: { code: "incomplete-input" } });
    expect(normalizeTimeInput("01:30 PM", { locale: "en-US", hourCycle: 12 })).toEqual({ valid: true, value: "13:30" });
    expect(normalizeTimeInput("13:30", { locale: "en-US", hourCycle: 24 })).toEqual({ valid: true, value: "13:30" });
    expect(normalizeTimeInput("25:90", { locale: "en-US", hourCycle: 24 })).toEqual({ valid: true, value: "25:90" });
    expect(formatDateInput(new CalendarDateTime(2026, 9, 27, 12, 30), { locale: "en-US" })).toContain("09/27/2026");
  });

  it.each([
    "ko-KR", "en-US", "ar", "ar-EG", "ar-SA", "bg", "mk", "ky", "da", "da-DK", "fi", "fr-CA", "id", "si", "ja-JP", "de-DE", "es",
  ])("%s에서 스스로 표시한 날짜와 시간을 다시 읽는다", (locale) => {
    for (const hourCycle of [undefined, 12, 24] as const) {
      const format = { locale, hourCycle };
      for (const hour of [0, 9, 12, 14, 23]) {
        // 3월 4일은 월·일 순서가 바뀌면 다른 날짜가 된다.
        const value = new CalendarDateTime(2026, 3, 4, hour, 30);
        const date = formatDateInput(value, format);
        const time = formatTimeInput(value, format);
        expect(normalizeDateInput(date, format), date).toEqual({ valid: true, value: "2026-03-04" });
        expect(normalizeTimeInput(time, format), time).toEqual({ valid: true, value: value.toString().slice(11, 16) });
      }
    }
  });

  it("숫자만 친 날짜와 네 자리로 시작하는 ISO 순서를 로케일과 무관하게 읽는다", () => {
    for (const locale of ["ko-KR", "en-US", "de-DE"]) {
      expect(normalizeDateInput("20260927", { locale })).toEqual({ valid: true, value: "2026-09-27" });
      expect(normalizeDateInput("2026-9-7", { locale })).toEqual({ valid: true, value: "2026-09-07" });
      expect(normalizeDateInput("2026092", { locale })).toMatchObject({ error: { code: "incomplete-input" } });
      expect(normalizeDateInput("202609271", { locale })).toMatchObject({ error: { code: "invalid-input" } });
    }
  });

  it("오전·오후 없이 친 시각은 뜻이 하나일 때만 24시간제로 읽는다", () => {
    const format = { locale: "ko-KR" };
    expect(normalizeTimeInput("14:30", format)).toEqual({ valid: true, value: "14:30" });
    expect(normalizeTimeInput("00:05", format)).toEqual({ valid: true, value: "00:05" });
    // "옿"은 "오후"를 조합하는 중간 글자다.
    for (const text of ["2:30", "12:30", "1", "옿", "오후 2:3"]) {
      expect(normalizeTimeInput(text, format), text).toMatchObject({ error: { code: "incomplete-input" } });
    }
    expect(normalizeTimeInput("25:30", format)).toMatchObject({ error: { code: "invalid-input" } });
  });

  it.each([
    ["19시", "19:00"], ["0시", "00:00"], ["오후 3시", "15:00"], ["오전 12시", "00:00"], ["오후 7시 30분", "19:30"],
    ["오후3시5분", "15:05"], ["오후 7시 30", "19:30"], ["오후 3시 반", "15:30"], ["19시 05분", "19:05"],
  ])("한국어로 쓴 %s를 읽는다", (text, value) => {
    for (const hourCycle of [undefined, 12, 24] as const) {
      expect(normalizeTimeInput(text, { locale: "ko-KR", hourCycle }), `${hourCycle}`).toEqual({ valid: true, value });
    }
  });

  it("오전·오후가 없는 한국어 시각은 24시간제 칸에서만 그대로 읽는다", () => {
    for (const [text, value] of [["7시", "07:00"], ["7시 30분", "07:30"]] as const) {
      expect(normalizeTimeInput(text, { locale: "ko-KR" })).toMatchObject({ error: { code: "incomplete-input", missingPeriod: true } });
      expect(normalizeTimeInput(text, { locale: "ko-KR", hourCycle: 24 })).toEqual({ valid: true, value });
    }
    expect(normalizeTimeInput("오후 19시", { locale: "ko-KR" })).toMatchObject({ error: { code: "invalid-input" } });
    expect(normalizeTimeInput("오후 3시 75분", { locale: "ko-KR" })).toEqual({ valid: true, value: "15:75" });
  });

  it("한국어 시각을 조합하는 중간 글자는 미완성이라 오류를 띄우지 않는다", () => {
    // 두벌식 입력기가 "오후 3시 30분", "오전 3시반"을 만들며 거치는 글자들
    const typing = ["ㅇ", "오", "옿", "오후", "오후 3", "오후 3ㅅ", "오후 3시 3", "오후 3시 30ㅂ", "오후 3시 30부",
      "옺", "오저", "오전 3십", "오전 3시바", "오전 3시 ㅂ"];
    for (const hourCycle of [12, 24] as const) {
      for (const text of typing) {
        expect(normalizeTimeInput(text, { locale: "ko-KR", hourCycle }), `${hourCycle} ${text}`)
          .toMatchObject({ error: { code: "incomplete-input" } });
      }
    }
    for (const text of ["1", "19", "19ㅅ", "19시 3", "19십"]) {
      expect(normalizeTimeInput(text, { locale: "ko-KR", hourCycle: 24 }), text).toMatchObject({ error: { code: "incomplete-input" } });
    }
  });
});

it("입력칸의 연·월·일을 뒤섞는 방향 표시 글자를 넣지 않는다", () => {
  const value = new CalendarDateTime(2026, 9, 27, 13, 30);
  for (const text of [formatDateInput(value, { locale: "ar-EG" }), formatTimeInput(value, { locale: "ar-EG" }), dateInputPlaceholder({ locale: "ar-EG" })]) {
    expect(text).not.toMatch(/[\u061C\u200E\u200F]/);
  }
});
