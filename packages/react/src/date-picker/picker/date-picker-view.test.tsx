import { CalendarDate, CalendarDateTime, parseZonedDateTime } from "@internationalized/date";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Field } from "../../field/Field";
import { DatePicker, DateRangePicker } from "./DatePicker";

const trigger = () => document.querySelector<HTMLButtonElement>(".dds-date-picker__trigger")!;
const description = (root: ParentNode = document) => {
  const ids = root.querySelector(".dds-date-picker__trigger")!.getAttribute("aria-describedby");
  return ids?.split(" ").map((id) => root.querySelector(`[id="${id}"]`)!.textContent) ?? [];
};
const stars = (root: ParentNode = document) =>
  [...root.querySelectorAll('[aria-hidden="true"]')].filter((element) => element.textContent === "*");
const day = (date: string) => document.querySelector<HTMLElement>(`[data-date="${date}"]:not([data-outside])`)!;
const selected = () => [...document.querySelectorAll<HTMLElement>("[data-selected]:not([data-outside])")].map((cell) => cell.dataset.date);
const box = (name: string) => screen.getByRole<HTMLInputElement>("textbox", { name });
const alerts = () => screen.queryAllByRole("alert").map((alert) => alert.textContent);

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("닫힌 필드", () => {
  it("required는 라벨 옆 별표와 읽히는 설명이 된다", () => {
    render(<DatePicker kind="date" locale="ko-KR" label="마감일" description="오늘 이후만" required defaultValue={null} />);
    expect(stars()).toHaveLength(1);
    expect(description()).toEqual(["필수", "오늘 이후만"]);
    expect(screen.getByRole("button", { name: "마감일 선택 안 함" })).toBe(trigger());
  });

  it("바깥 Field가 라벨·필수·오류를 맡으면 별표를 겹쳐 그리지 않고 트리거에 잇는다", async () => {
    const user = userEvent.setup();
    const ui = <Field.Root required>
      <Field.Label>정산일</Field.Label>
      <DatePicker kind="date" locale="ko-KR" id="settle" label="날짜" required defaultValue={null} />
      <Field.ErrorMessage>정산일을 고르세요.</Field.ErrorMessage>
    </Field.Root>;
    const server = document.createElement("div");
    server.innerHTML = renderToString(ui);
    expect(server.querySelector("label")!.htmlFor).toBe("settle");
    render(ui);
    expect(stars()).toHaveLength(1);
    expect(description()).toEqual(["필수", "정산일을 고르세요."]);
    expect(trigger().hasAttribute("data-invalid")).toBe(true);
    await user.click(screen.getByText("정산일"));
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("바깥 Field의 required만으로도 빈 값을 확정하지 못한다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Field.Root required>
      <Field.Label>정산일</Field.Label>
      <DatePicker kind="date" locale="ko-KR" label="날짜" defaultValue={new CalendarDate(2026, 9, 10)} onValueChange={onValueChange} />
    </Field.Root>);
    await user.click(trigger());
    await user.click(screen.getByRole("button", { name: "지우기" }));
    expect(alerts()).toEqual(["날짜를 선택하세요."]);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("id는 트리거에 붙어 밖에 둔 라벨로 열고 닫는다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<><label htmlFor="due">마감</label>
      <DatePicker kind="date" locale="ko-KR" id="due" label="날짜" defaultValue={null} onValueChange={onValueChange} /></>);
    expect(document.getElementById("due")).toBe(trigger());
    await user.click(screen.getByText("마감"));
    await user.type(box("날짜"), "2026.09.03");
    // 친 뒤 라벨을 누르면 확정하고 닫힌다 — 확정이 먼저 닫으면 라벨의 클릭이 다시 연다.
    await user.click(screen.getByText("마감"));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(new CalendarDate(2026, 9, 3));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("빈 값·읽기 전용·여는 창의 종류를 드러낸다", () => {
    const { rerender } = render(<DatePicker kind="date" label="Due" value={null} readOnly />);
    expect(trigger().hasAttribute("data-placeholder")).toBe(true);
    expect(trigger().hasAttribute("data-readonly")).toBe(true);
    expect(trigger().getAttribute("aria-haspopup")).toBe("dialog");
    expect(trigger().querySelector("svg")!.getAttribute("aria-hidden")).toBe("true");
    rerender(<DatePicker kind="date" label="Due" value={new CalendarDate(2026, 9, 27)} />);
    expect(trigger().hasAttribute("data-placeholder")).toBe(false);
    expect(trigger().hasAttribute("data-readonly")).toBe(false);
  });

  it("입력칸과 같은 서력으로 보인다", async () => {
    const user = userEvent.setup();
    render(<DatePicker kind="date" locale="th-TH" label="วันที่" defaultValue={new CalendarDate(2026, 9, 27)} />);
    expect(trigger().textContent).toContain("2026");
    await user.click(trigger());
    expect(box("วันที่").value).toContain("2026");
    expect(document.querySelector(".dds-date-picker-calendar__title")!.textContent).toContain("2026");
  });
});

describe("달력", () => {
  it.each([["Asia/Seoul", "2026-12-24"], ["America/New_York", "2026-12-23"]])("오늘은 고르는 시간대의 오늘이다 — %s", (timeZone, date) => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-23T20:00:00Z") });
    render(<DatePicker kind="zoned-date-time" timeZone={timeZone} locale="ko-KR" label="회의" defaultOpen defaultValue={null} />);
    const marked = [...document.querySelectorAll<HTMLElement>("[data-today]")];
    expect(marked.map((cell) => cell.dataset.date)).toEqual([date]);
    expect(marked[0]!.getAttribute("aria-label")).toContain("오늘");
  });

  it("두 달에 겹쳐 보이는 오늘은 한 칸만 표시한다", () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-09-30T03:00:00Z") });
    render(<DateRangePicker kind="date" locale="ko-KR" label="기간" defaultOpen defaultValue={null} />);
    expect(document.querySelectorAll('[data-date="2026-09-30"]').length).toBeGreaterThan(1);
    expect(document.querySelectorAll("[data-today]")).toHaveLength(1);
  });

  it("끝 달에 닿아도 이동 버튼의 포커스를 잃지 않는다", async () => {
    const user = userEvent.setup();
    render(<DatePicker kind="date" locale="ko-KR" label="방문" defaultOpen
      defaultValue={new CalendarDate(2026, 9, 27)} maxValue={new CalendarDate(2026, 10, 20)} />);
    const next = screen.getByRole("button", { name: "다음 달" });
    await waitFor(() => expect(document.activeElement).toBe(day("2026-09-27")));
    next.focus();
    await user.keyboard("{Enter}");
    expect(day("2026-10-20")).toBeTruthy();
    expect(document.activeElement).toBe(next);
    expect(next.getAttribute("aria-disabled")).toBe("true");
    await user.keyboard("{Enter}");
    expect(day("2026-10-20")).toBeTruthy();
    expect(day("2026-11-01")).toBeNull();
  });

  it("거꾸로 친 기간은 종료 칸의 오류이고 달력에 칠하지 않는다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<DateRangePicker kind="date" locale="ko-KR" label="여행" defaultOpen onValueChange={onValueChange}
      defaultValue={{ start: new CalendarDate(2026, 9, 10), end: new CalendarDate(2026, 9, 16) }} />);
    await user.clear(box("시작"));
    await user.type(box("시작"), "2026.09.25");
    expect(box("시작").getAttribute("aria-invalid")).toBe("false");
    expect(box("종료").getAttribute("aria-invalid")).toBe("true");
    expect(alerts()).toEqual(["종료는 시작보다 빠를 수 없습니다."]);
    expect(selected()).toEqual(["2026-09-25"]);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "적용" }).disabled).toBe(true);
    // 다음 클릭이 종료를 고친다.
    await user.click(day("2026-09-28"));
    expect(alerts()).toEqual([]);
    await user.click(screen.getByRole("button", { name: "적용" }));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ start: new CalendarDate(2026, 9, 25), end: new CalendarDate(2026, 9, 28) });
  });

  it("같은 날의 거꾸로 된 시각은 시간 칸의 오류다", async () => {
    const user = userEvent.setup();
    render(<DateRangePicker kind="local-date-time" locale="ko-KR" hourCycle={24} label="회의" defaultOpen
      defaultValue={{ start: new CalendarDateTime(2026, 9, 10, 9, 0), end: new CalendarDateTime(2026, 9, 10, 10, 0) }} />);
    const [, end] = screen.getAllByRole<HTMLInputElement>("textbox", { name: "시간" });
    await user.clear(end!);
    await user.type(end!, "08:30");
    expect(screen.getAllByRole("textbox").map((input) => input.getAttribute("aria-invalid"))).toEqual(["false", "false", "false", "true"]);
    expect(selected()).toEqual(["2026-09-10"]);
  });

  it("중복 시각의 순서는 벽시계가 아니라 실제 시점으로 본다", () => {
    render(<DateRangePicker kind="zoned-date-time" timeZone="America/New_York" label="Window" defaultOpen defaultValue={{
      start: parseZonedDateTime("2026-11-01T01:45:00-04:00[America/New_York]"),
      end: parseZonedDateTime("2026-11-01T01:30:00-05:00[America/New_York]"),
    }} />);
    expect(alerts()).toEqual([]);
  });

  it("단일 날짜 시트는 제목과 같은 라벨을 접근 이름으로만 남긴다", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    render(<DatePicker kind="date" locale="ko-KR" label="방문" defaultOpen defaultValue={null} />);
    const dialog = screen.getByRole("dialog");
    expect(box("방문")).toBeTruthy();
    expect([...dialog.querySelectorAll("h2, label")].filter((element) => element.textContent === "방문")).toHaveLength(1);
  });
});
