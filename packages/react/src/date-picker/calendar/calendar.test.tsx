import { CalendarDate } from "@internationalized/date";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DatePickerCalendar, DateRangePickerCalendar } from "./Calendar";

describe("DatePicker calendars", () => {
  it("selects a date by keyboard and exposes a named grid", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { container } = render(<DatePickerCalendar locale="en-US" ariaLabel="Appointment date"
      value={new CalendarDate(2026, 9, 14)} onChange={onChange} />);
    expect(screen.getByRole("grid").getAttribute("aria-label")).toBeTruthy();
    const selected = container.querySelector<HTMLElement>('[data-date="2026-09-14"]')!;
    selected.focus();
    await user.keyboard("{ArrowRight}{Enter}");
    expect(onChange).toHaveBeenCalledWith(new CalendarDate(2026, 9, 15));
  });

  it.each([
    ["ko-KR", new CalendarDate(2026, 11, 1), "2026년 11월 1 일 일요일"],
    ["ko-KR", new CalendarDate(2026, 9, 9), "2026년 9월 9 일 수요일"],
    ["ja-JP", new CalendarDate(2026, 11, 21), "2026年11月21 日土曜日"],
    ["en-US", new CalendarDate(2026, 11, 1), "Sunday, November 1, 2026"],
  ])("%s 날짜 칸의 이름에 보이는 숫자가 낱말로 들어 있다", (locale, date, name) => {
    const { container } = render(<DatePickerCalendar locale={locale} ariaLabel="날짜" value={null} focusedValue={date} onChange={() => {}} />);
    expect(container.querySelector(`[data-date="${date}"]`)?.getAttribute("aria-label")).toBe(name);
  });

  it("고른 범위의 끝은 마지막에 나오는 제 날짜를 띄운다", () => {
    const range = { start: new CalendarDate(2026, 9, 27), end: new CalendarDate(2026, 9, 30) };
    const { container } = render(<DateRangePickerCalendar locale="ko-KR" ariaLabel="기간" value={range} onChange={() => {}} focusedValue={range.start} />);
    const name = container.querySelector('[data-date="2026-09-27"]')!.getAttribute("aria-label")!;
    expect(name.match(/27 일/g)).toHaveLength(1);
    expect(name.lastIndexOf("27 일")).toBeGreaterThan(name.indexOf("30일"));
  });

  it("shows two months and prevents a range crossing an unavailable date", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { container } = render(<DateRangePickerCalendar locale="ko-KR" ariaLabel="여행 기간"
      value={null} onChange={onChange} focusedValue={new CalendarDate(2026, 9, 14)}
      visibleMonths={2} isDateUnavailable={(date) => date.day === 15} />);
    expect(screen.getAllByRole("grid")).toHaveLength(2);
    expect(container.querySelector('[data-date="2026-09-15"]')?.getAttribute("aria-disabled")).toBe("true");
    await user.click(container.querySelector('[data-date="2026-09-14"]')!);
    await user.click(container.querySelector('[data-date="2026-09-16"]')!);
    expect(onChange).not.toHaveBeenCalled();
  });
});
