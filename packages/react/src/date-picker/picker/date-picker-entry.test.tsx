import { CalendarDate, CalendarDateTime } from "@internationalized/date";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import * as typesEntry from "../DatePicker";
import * as subpath from "./DatePicker";

const { DatePicker, DateRangePicker } = subpath;
const day = (date: string) => document.querySelector<HTMLElement>(`[data-date="${date}"]:not([data-outside])`)!;
const box = (name: string) => screen.getByRole<HTMLInputElement>("textbox", { name });
const alerts = () => screen.queryAllByRole("alert").map((alert) => alert.textContent);
const trigger = () => document.querySelector<HTMLButtonElement>(".dds-date-picker__trigger")!;
/** 포커스가 있는 칸 하나만 오류로 읽히고, 화면에 하나뿐인 오류 문구가 그 설명인지. */
const expectFocusedError = (input: HTMLInputElement, message: string) => {
  expect(document.activeElement).toBe(input);
  expect(screen.getAllByRole("textbox").filter((each) => each.getAttribute("aria-invalid") === "true")).toEqual([input]);
  expect(alerts()).toEqual([message]);
  expect(document.getElementById(input.getAttribute("aria-describedby")!)!.textContent).toBe(message);
};
const press = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });

describe("적용이 막히면 첫 틀린 칸으로 간다", () => {
  it("날짜·시간은 빈 칸과 못 읽은 칸으로 옮긴다", async () => {
    const user = userEvent.setup();
    render(<DatePicker kind="local-date-time" locale="ko-KR" label="예약" required defaultOpen defaultValue={null}
      minValue={new CalendarDateTime(2026, 9, 10, 9, 0)} />);
    await user.click(press("적용"));
    expectFocusedError(box("날짜"), "날짜를 선택하세요.");
    await user.type(box("날짜"), "2026.09.10");
    expect(alerts()).toEqual([]);
    await user.click(press("적용"));
    expect(document.activeElement).toBe(box("시간"));
    await user.type(box("시간"), "저녁 7시");
    await user.click(press("적용"));
    expect(document.activeElement).toBe(box("시간"));
    expect(document.getElementById(box("시간").getAttribute("aria-describedby")!)!.textContent).toContain("읽을 수 없습니다");
    // 날짜는 맞고 시각만 이르다.
    await user.clear(box("시간"));
    await user.type(box("시간"), "오전 8시");
    await user.click(press("적용"));
    expectFocusedError(box("시간"), "2026. 9. 10. 오전 9:00부터 선택할 수 있습니다.");
    await user.clear(box("시간"));
    await user.type(box("시간"), "19시");
    await user.click(press("적용"));
    expect(document.activeElement).toBe(trigger());
    expect(trigger().textContent).toContain("오후 7:00");
  });

  it("범위는 비었거나 규칙에 걸린 끝으로 옮긴다", async () => {
    const user = userEvent.setup();
    render(<DateRangePicker kind="date" locale="ko-KR" label="여행" defaultOpen defaultValue={null}
      minValue={new CalendarDate(2026, 9, 1)} maxValue={new CalendarDate(2026, 9, 30)}
      isDateUnavailable={(date) => date.day === 12} />);
    // 100글자를 하나씩 치면 두 달 달력을 그만큼 다시 그려 CI에서 5초를 넘긴다. 치는 과정은 위 시험이 본다.
    const applyWith = async (...texts: [start: string, end: string]) => {
      for (const [index, name] of ["시작", "종료"].entries()) {
        await user.clear(box(name));
        await user.click(box(name));
        if (texts[index]) await user.paste(texts[index]);
      }
      await user.click(press("적용"));
    };
    await applyWith("2026.09.10", "");
    expectFocusedError(box("종료"), "종료 날짜를 입력하거나 고르세요.");
    await applyWith("", "2026.09.11");
    expectFocusedError(box("시작"), "시작 날짜를 입력하거나 고르세요.");
    await applyWith("2026.08.10", "2026.09.11");
    expectFocusedError(box("시작"), "2026. 9. 1.부터 선택할 수 있습니다.");
    await applyWith("2026.09.10", "2026.10.11");
    expectFocusedError(box("종료"), "2026. 9. 30.까지 선택할 수 있습니다.");
    await applyWith("2026.09.10", "2026.09.14");
    expectFocusedError(box("종료"), "선택할 수 없는 날짜가 포함돼 있습니다. (2026. 9. 12.)");
    await applyWith("2026.09.12", "2026.09.14");
    expectFocusedError(box("시작"), "선택할 수 없는 날짜가 포함돼 있습니다. (2026. 9. 12.)");
  });

  it("칸을 고쳐도 풀리지 않는 앱 설정 오류는 버튼 곁에 남긴다", async () => {
    const user = userEvent.setup();
    render(<DatePicker kind="local-date-time" locale="ko-KR" label="예약" defaultOpen defaultValue={new CalendarDateTime(2026, 9, 27, 9, 0)}
      minValue={new CalendarDateTime(2026, 9, 10, 9, 0, 30)} />);
    await user.click(press("적용"));
    expect(alerts()).toHaveLength(1);
    expect(document.activeElement).toBe(press("적용"));
    expect(box("날짜").getAttribute("aria-invalid")).toBe("false");
  });

  it("날짜만 받는 피커는 Enter로 막혀도 그 칸이 오류로 읽힌다", async () => {
    const user = userEvent.setup();
    render(<DatePicker kind="date" locale="ko-KR" label="방문" defaultOpen defaultValue={null} maxValue={new CalendarDate(2026, 9, 30)} />);
    await user.type(box("방문"), "2026.10.11{Enter}");
    expectFocusedError(box("방문"), "2026. 9. 30.까지 선택할 수 있습니다.");
  });
});

it("한글을 조합하는 중의 Enter는 치던 글자를 바꾸지 않는다", async () => {
  const user = userEvent.setup();
  render(<DatePicker kind="local-date-time" locale="ko-KR" label="예약" defaultOpen defaultValue={new CalendarDateTime(2026, 9, 27, 9, 0)} />);
  await user.clear(box("시간"));
  await user.type(box("시간"), "19시");
  // user-event는 조합 상태를 만들지 못해 입력기가 보내는 키만 직접 보낸다.
  const enter = (init: KeyboardEventInit) => act(() => { box("시간").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, ...init })); });
  enter({ isComposing: true });
  enter({ keyCode: 229 });
  expect(box("시간").value).toBe("19시");
  enter({});
  expect(box("시간").value).toBe("오후 07:00");
});

describe("창 안 칸의 이름", () => {
  it("시간이 있으면 날짜 칸은 창 이름과 다르고 messages로 바꾼다", () => {
    const { rerender } = render(<DatePicker kind="local-date-time" locale="ko-KR" label="시작 일시" defaultOpen defaultValue={null} />);
    expect(screen.getByRole("dialog", { name: "시작 일시" })).toBeTruthy();
    expect(screen.getAllByRole<HTMLInputElement>("textbox").map((input) => input.labels![0]!.textContent)).toEqual(["날짜", "시간"]);
    rerender(<DatePicker kind="local-date-time" locale="ko-KR" label="시작 일시" defaultOpen defaultValue={null} messages={{ date: "방문일" }} />);
    expect(box("방문일")).toBeTruthy();
  });

  it("날짜만 받는 피커와 기간은 그대로다", () => {
    const { unmount } = render(<DatePicker kind="date" locale="ko-KR" label="방문" defaultOpen defaultValue={null} />);
    expect(box("방문")).toBeTruthy();
    unmount();
    render(<DateRangePicker kind="local-date-time" locale="ko-KR" label="점검" defaultOpen defaultValue={null} />);
    expect(screen.getAllByRole<HTMLInputElement>("textbox").map((input) => input.labels![0]!.textContent)).toEqual(["시작", "시간", "종료", "시간"]);
  });
});

it("subpath가 내보낸 함수로 저장한 문자열을 되살리고 그 값을 받는다", async () => {
  const user = userEvent.setup();
  const onValueChange = vi.fn();
  const zone = subpath.getLocalTimeZone();
  render(<DatePicker kind="local-date-time" locale="ko-KR" label="예약" defaultOpen onValueChange={onValueChange}
    defaultValue={subpath.parseDateTime("2099-10-09T19:30")}
    minValue={subpath.toCalendarDateTime(subpath.now(zone)).set({ second: 0, millisecond: 0 })} />);
  expect(box("시간").value).toBe("오후 07:30");
  await user.click(day("2099-10-10"));
  await user.click(press("적용"));
  expect(String(onValueChange.mock.calls[0]![0])).toBe("2099-10-10T19:30:00");
  expect(subpath.parseDate("2026-10-09").toString()).toBe("2026-10-09");
  expect(subpath.today(zone).compare(subpath.now(zone))).toBeLessThanOrEqual(0);
  expect(subpath.parseZonedDateTime("2026-11-01T01:30:00-05:00[America/New_York]").timeZone).toBe("America/New_York");
  // 서버가 UTC로 준 시각은 [시간대]가 없어 parseZonedDateTime이 읽지 못한다.
  const utc = subpath.parseAbsolute("2026-10-09T01:00:00Z", "Asia/Seoul");
  expect(utc.toString()).toBe("2026-10-09T10:00:00+09:00[Asia/Seoul]");
  expect(utc.toAbsoluteString()).toBe("2026-10-09T01:00:00.000Z");
  // 타입 진입점(DatePicker.ts)과 런타임 진입점(picker/DatePicker.tsx)이 갈리면 타입만 있고 값이 없다.
  expect(Object.keys(typesEntry).sort()).toEqual(Object.keys(subpath).sort());
});

it("고를 수 없는 날이 있는 기간에 한계보다 이른 시작을 쳐도 화면이 깨지지 않는다", async () => {
  const user = userEvent.setup();
  render(<DateRangePicker kind="date" locale="ko-KR" label="여행" defaultOpen defaultValue={null}
    minValue={new CalendarDate(2026, 9, 1)} isDateUnavailable={(date) => date.day === 12} />);
  await user.type(box("시작"), "2026.08.10");
  await user.type(box("종료"), "2026.09.11");
  await user.click(press("적용"));
  expect(alerts()).toEqual(["2026. 9. 1.부터 선택할 수 있습니다."]);
});
