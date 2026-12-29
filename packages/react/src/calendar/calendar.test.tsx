import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DatePicker } from "../date-picker/DatePicker";
import { Field } from "../field/Field";
import { Calendar, parseDate, RangeCalendar, type CalendarDate, type CalendarProps, type CalendarRange, type RangeCalendarProps } from "./Calendar";

const day = (date: string) => document.querySelector<HTMLElement>(`[data-date="${date}"]:not([data-outside])`)!;
const title = () => screen.getByRole("heading", { level: 2 }).textContent;

function Single({ initial = "2026-12-24", onValueChange, ...props }: Partial<Omit<CalendarProps, "value">> & { initial?: string | null }) {
  const [value, setValue] = React.useState<CalendarDate | null>(initial ? parseDate(initial) : null);
  return <Calendar aria-label="방문일" locale="ko-KR" timeZone="Asia/Seoul" value={value} onValueChange={(next) => { setValue(next); onValueChange?.(next); }} {...props} />;
}

function Range({ initial = null, onValueChange, ...props }: Partial<Omit<RangeCalendarProps, "value">> & { initial?: CalendarRange | null }) {
  const [value, setValue] = React.useState(initial);
  return <RangeCalendar aria-label="쉬는 날" locale="ko-KR" timeZone="Asia/Seoul" value={value} onValueChange={(next) => { setValue(next); onValueChange?.(next); }} {...props} />;
}

afterEach(() => vi.useRealTimers());

describe("Calendar", () => {
  it("그려져도 포커스를 빼앗지 않는다. DatePicker는 열릴 때 날짜 칸으로 간다", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Single />);
    await act(async () => {});
    expect(document.activeElement).toBe(document.body);
    unmount();

    render(<DatePicker kind="date" locale="ko-KR" label="방문일" defaultValue={parseDate("2026-12-24")} />);
    await user.click(screen.getByRole("button", { name: /방문일/ }));
    await waitFor(() => expect(document.activeElement).toBe(day("2026-12-24")));
  });

  it("화살표는 옮기기만 하고 Enter가 한 번 고른다. 처리한 키는 화면 단축키까지 올라가지 않는다", async () => {
    const user = userEvent.setup();
    const [change, shortcut] = [vi.fn(), vi.fn()];
    window.addEventListener("keydown", shortcut);
    render(<Single onValueChange={change} />);
    act(() => day("2026-12-24").focus());
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(day("2026-12-31"));
    expect(change).not.toHaveBeenCalled();
    await user.keyboard("{ArrowRight}");
    expect(title()).toBe("2027년 1월");
    await user.keyboard("{Enter}");
    expect(change.mock.calls.map(([date]) => String(date))).toEqual(["2027-01-01"]);
    expect(shortcut).not.toHaveBeenCalled();
    window.removeEventListener("keydown", shortcut);
  });

  it("한계 밖, 막힌 날, 앞뒤 달의 흐린 날은 눌러도 부르지 않는다", async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    render(<Single onValueChange={change} minValue={parseDate("2026-12-10")} isDateUnavailable={(date) => date.day === 25} />);
    await user.click(day("2026-12-09"));
    await user.click(day("2026-12-25"));
    await user.click(document.querySelector<HTMLElement>("[data-outside]")!);
    expect(change).not.toHaveBeenCalled();
    expect(day("2026-12-25").getAttribute("aria-disabled")).toBe("true");
    await user.click(day("2026-12-26"));
    expect(change).toHaveBeenCalledTimes(1);
  });

  it("값이 밖에서 바뀌면 그 달을 보이고 포커스는 그대로다. 비우거나 같은 날이면 보던 달에 머문다", async () => {
    const user = userEvent.setup();
    const view = (value: string | null) => <Calendar aria-label="방문일" locale="ko-KR" timeZone="Asia/Seoul" value={value ? parseDate(value) : null} onValueChange={() => {}} />;
    const { rerender } = render(view("2026-12-24"));
    rerender(view("2027-03-02"));
    expect(title()).toBe("2027년 3월");
    expect(document.activeElement).toBe(document.body);
    await user.click(screen.getByRole("button", { name: "다음 달" }));
    expect(title()).toBe("2027년 4월");
    rerender(view("2027-03-02"));
    expect(title()).toBe("2027년 4월");
    rerender(view(null));
    expect(title()).toBe("2027년 4월");
  });

  it("readOnly면 고르지 못하고 고른 날 표시와 달 이동은 남는다", async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    render(<Single readOnly onValueChange={change} />);
    await user.click(day("2026-12-10"));
    expect(change).not.toHaveBeenCalled();
    expect(day("2026-12-24").hasAttribute("data-selected")).toBe(true);
    await user.click(screen.getByRole("button", { name: "이전 달" }));
    expect(title()).toBe("2026년 11월");
  });

  it("getDayNote가 돌려준 글은 이름 뒤에 붙고 점이 찍힌다. 앞뒤 달의 흐린 날에는 없다", () => {
    render(<Single getDayNote={(date) => (date.day === 1 || date.day === 14 ? "일정 2건" : undefined)} />);
    expect(day("2026-12-14").getAttribute("aria-label")).toMatch(/12월 14 일 월요일, 일정 2건$/);
    expect(day("2026-12-14").hasAttribute("data-note")).toBe(true);
    expect(day("2026-12-15").hasAttribute("data-note")).toBe(false);
    const next = document.querySelector('[data-date="2027-01-01"]')!;
    expect(next.hasAttribute("data-note")).toBe(false);
    expect(next.getAttribute("aria-label")).not.toContain("일정");
  });

  it("Field의 라벨과 오류를 달력에 잇는다", () => {
    render(
      <Field.Root>
        <Field.Label>방문일</Field.Label>
        <Calendar locale="ko-KR" timeZone="Asia/Seoul" value={parseDate("2026-12-24")} onValueChange={() => {}} />
        <Field.ErrorMessage>쉬는 날입니다.</Field.ErrorMessage>
      </Field.Root>,
    );
    const application = screen.getByRole("application", { name: /방문일/ });
    expect(screen.getByRole("grid", { name: /방문일/ })).toBeTruthy();
    expect(document.getElementById(application.getAttribute("aria-describedby")!)!.textContent).toBe("쉬는 날입니다.");
  });

  it("이름이 없으면 개발 콘솔에 알린다", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<Calendar value={null} onValueChange={() => {}} />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("[Calendar] An accessible name is required"));
    warn.mockRestore();
  });
});

describe("RangeCalendar", () => {
  const texts = (change: ReturnType<typeof vi.fn>) => change.mock.calls.map(([range]) => `${range.start}~${range.end}`);

  it("첫 날을 고르면 끝을 비워 알리고, 두 번째에 둘 다 채운다. 거꾸로 골라도 순서를 맞춘다", async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    render(<Range initial={{ start: parseDate("2026-12-01"), end: parseDate("2026-12-02") }} onValueChange={change} />);
    await user.click(day("2026-12-18"));
    await user.click(day("2026-12-14"));
    expect(texts(change)).toEqual(["2026-12-18~null", "2026-12-14~2026-12-18"]);
    expect(document.querySelectorAll("[data-selected]")).toHaveLength(5);
    expect(day("2026-12-14").hasAttribute("data-range-start")).toBe(true);
    expect(day("2026-12-18").hasAttribute("data-range-end")).toBe(true);
  });

  it("앱이 하루짜리로 바꾸면 그 하루가 고른 기간이다", async () => {
    const user = userEvent.setup();
    function OneDayFirst() {
      const [value, setValue] = React.useState<CalendarRange | null>(null);
      return <RangeCalendar aria-label="쉬는 날" locale="ko-KR" value={value ?? { start: parseDate("2026-12-01"), end: null }} onValueChange={({ start, end }) => setValue({ start, end: end ?? start })} />;
    }
    render(<OneDayFirst />);
    await user.click(day("2026-12-01"));
    expect(document.querySelectorAll("[data-selected]")).toHaveLength(1);
    expect(day("2026-12-01").hasAttribute("data-range-start") && day("2026-12-01").hasAttribute("data-range-end")).toBe(true);
  });

  it("키보드로 고르다 달력을 떠나도 끝을 채우지 않는다", async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    render(<><Range initial={{ start: parseDate("2026-12-01"), end: parseDate("2026-12-02") }} onValueChange={change} /><button>다음</button></>);
    act(() => day("2026-12-01").focus());
    await user.keyboard("{ArrowDown}{Enter}{ArrowRight}");
    await user.tab();
    expect(texts(change)).toEqual(["2026-12-08~null"]);
  });
});

describe("서버 렌더링", () => {
  const app = (timeZone?: string) => <Calendar aria-label="방문일" locale="ko-KR" timeZone={timeZone} value={null} onValueChange={() => {}} />;
  const hydrate = async (html: string, node: React.ReactNode) => {
    const box = document.body.appendChild(document.createElement("div"));
    box.innerHTML = html;
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const root = await act(async () => hydrateRoot(box, node, { onRecoverableError: () => {} }));
    const errors = error.mock.calls.length;
    error.mockRestore();
    const today = [...box.querySelectorAll("[data-today]")].map((cell) => cell.getAttribute("data-date"));
    const named = [...box.querySelectorAll('[aria-label^="오늘"]')].map((cell) => cell.getAttribute("data-date"));
    act(() => root.unmount());
    box.remove();
    return { errors, today, named };
  };

  it("한국 시간 1월 1일 새벽에 그려도 어긋난다는 경고가 없고 오늘이 맞다", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-31T18:00:00Z") });
    expect(await hydrate(renderToString(app("Asia/Seoul")), app("Asia/Seoul"))).toEqual({ errors: 0, today: ["2027-01-01"], named: ["2027-01-01"] });
    expect((await hydrate(renderToString(app()), app())).errors).toBe(0);
  });

  it("2주 전에 만든 화면도 오늘은 지금 날짜 한 칸뿐이다", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-10T03:00:00Z") });
    const html = renderToString(app("Asia/Seoul"));
    vi.setSystemTime(new Date("2026-12-24T03:00:00Z"));
    const { today, named } = await hydrate(html, app("Asia/Seoul"));
    expect([today, named]).toEqual([["2026-12-24"], ["2026-12-24"]]);
  });
});

it("언어를 주지 않으면 한국어다", () => {
  render(<Calendar aria-label="날짜" value={null} onValueChange={() => {}} />);
  expect(screen.getAllByRole("columnheader", { hidden: true }).map((cell) => cell.textContent).join("")).toContain("일월화수목금토");
});
