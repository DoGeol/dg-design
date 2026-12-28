import { CalendarDate } from "@internationalized/date";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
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

const day = (text: string) => screen.getAllByRole("button").find((cell) => cell.dataset.date === `2026-12-${text}` && !cell.dataset.outside)!;
const picked = () => screen.getAllByRole("button").filter((cell) => cell.dataset.selected).map((cell) => cell.dataset.date!.slice(-2));

/** user-event는 누른 힘과 크기를 0으로 보내 화면 낭독기의 누르기로 보인다. 진짜 마우스가 보내는 값을 낸다. */
const mouse = (type: string, target: Element, init: PointerEventInit = {}) =>
  fireEvent(target, new PointerEvent(type, { bubbles: true, pointerType: "mouse", pointerId: 1, width: 1, height: 1, pressure: 0.5, detail: 1, button: 0, relatedTarget: document.body, ...init }));

function Range({ start = 8, end = 12, onLog, ...props }: { start?: number; end?: number; onLog: (text: string) => void } & Partial<React.ComponentProps<typeof DateRangePickerCalendar>>) {
  const [value, setValue] = React.useState<{ start: CalendarDate; end: CalendarDate | null }>({ start: new CalendarDate(2026, 12, start), end: new CalendarDate(2026, 12, end) });
  return (
    <DateRangePickerCalendar locale="ko-KR" ariaLabel="기간" autoFocus={false} {...props} value={value}
      onChange={(range) => { onLog(`${range.start.day}~${range.end.day}`); setValue(range); }}
      onAnchorChange={(date) => { onLog(`${date.day}~`); setValue({ start: date, end: null }); }} />
  );
}

describe("기간을 고르는 방법", () => {
  it("끌면 놓은 날까지 한 번에 고르고, 고른 기간의 끝을 끌면 그 끝만 옮긴다", () => {
    const log: string[] = [];
    render(<Range onLog={(text) => log.push(text)} />);
    mouse("pointerdown", day("16"));
    mouse("pointerout", day("16"));
    mouse("pointerover", day("18"));
    expect(picked()).toEqual(["16", "17", "18"]);
    mouse("pointerup", day("18"));
    mouse("pointerdown", day("18"));
    mouse("pointerout", day("18"));
    mouse("pointerover", day("20"));
    // 칸 밖에서 놓으면 마지막으로 가리킨 날로 끝낸다.
    mouse("pointerup", document.body);
    expect(log).toEqual(["16~18", "16~20"]);
  });

  it("고른 기간의 끝을 그 자리에서 놓으면 거기서 새로 시작한다", () => {
    const log: string[] = [];
    render(<Range onLog={(text) => log.push(text)} />);
    for (const date of ["12", "14"]) {
      mouse("pointerdown", day(date));
      mouse("pointerup", day(date));
    }
    expect(log).toEqual(["12~", "12~14"]);
  });

  it("고르는 중에 오른쪽 버튼으로 눌러도 끝나지 않는다", () => {
    const log: string[] = [];
    render(<Range onLog={(text) => log.push(text)} />);
    mouse("pointerdown", day("16"));
    mouse("pointerup", day("16"));
    mouse("pointerdown", day("20"), { button: 2 });
    mouse("pointerup", day("20"), { button: 2 });
    expect(log).toEqual(["16~"]);
  });

  it("손가락으로 밀면 스크롤이다. 고르지 않는다", () => {
    const log: string[] = [];
    render(<Range onLog={(text) => log.push(text)} />);
    mouse("pointerdown", day("23"), { pointerType: "touch" });
    mouse("pointercancel", day("23"), { pointerType: "touch" });
    expect(log).toEqual([]);
    expect(picked()).toEqual(["08", "09", "10", "11", "12"]);
  });
});

it("이름은 그레고리력으로 읽는다. 태국의 기본 달력은 연도가 543년 크다", () => {
  render(<DatePickerCalendar locale="th-TH" ariaLabel="วันที่" value={null} focusedValue={new CalendarDate(2026, 12, 24)} onChange={() => {}} />);
  expect(day("24").getAttribute("aria-label")).toContain("2026");
});

it("고른 뒤에 무엇을 골랐는지 읽고, 문구는 앱이 바꾼다", async () => {
  const user = userEvent.setup();
  const Demo = () => {
    const [value, setValue] = React.useState(new CalendarDate(2026, 12, 24));
    return <DatePickerCalendar locale="de-DE" ariaLabel="Datum" value={value} onChange={setValue}
      messages={{ selected: (date) => `${date} ausgewählt`, selectedDate: (date) => `Ausgewähltes Datum: ${date}` }} />;
  };
  render(<Demo />);
  const said = () => screen.getAllByRole("status").at(-1)!.textContent;
  expect(said()).toBe("");
  await user.click(day("10"));
  expect(said()).toBe("Ausgewähltes Datum: Donnerstag, 10. Dezember 2026");
  expect(day("10").getAttribute("aria-label")).toBe("Donnerstag, 10. Dezember 2026 ausgewählt");
});

it("9999년 12월에서도 그 달의 끝까지 간다", async () => {
  const user = userEvent.setup();
  render(<DatePickerCalendar locale="ko-KR" ariaLabel="날짜" value={new CalendarDate(9999, 12, 20)} onChange={() => {}} />);
  await user.click(screen.getByRole("button", { name: "다음 달" }));
  document.querySelector<HTMLElement>('[data-date="9999-12-20"]')!.focus();
  await user.keyboard("{End}{ArrowRight}");
  expect((document.activeElement as HTMLElement).dataset.date).toBe("9999-12-31");
});
