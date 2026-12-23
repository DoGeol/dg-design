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
});

it("입력칸의 연·월·일을 뒤섞는 방향 표시 글자를 넣지 않는다", () => {
  const value = new CalendarDateTime(2026, 9, 27, 13, 30);
  for (const text of [formatDateInput(value, { locale: "ar-EG" }), formatTimeInput(value, { locale: "ar-EG" }), dateInputPlaceholder({ locale: "ar-EG" })]) {
    expect(text).not.toMatch(/[\u061C\u200E\u200F]/);
  }
});
