import { CalendarDate, CalendarDateTime, parseZonedDateTime } from "@internationalized/date";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DatePicker, DateRangePicker } from "./DatePicker";

const day = (date: string) => document.querySelector<HTMLElement>(`[data-date="${date}"]:not([data-outside])`)!;
const selected = () => [...document.querySelectorAll<HTMLElement>("[data-selected]:not([data-outside])")].map((cell) => cell.dataset.date);
const box = (name: string | RegExp) => screen.getByRole<HTMLInputElement>("textbox", { name });
const alerts = () => screen.queryAllByRole("alert").map((alert) => alert.textContent);
const trigger = () => document.querySelector<HTMLButtonElement>(".dds-date-picker__trigger")!;
const press = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });

function stubMedia(initial: boolean) {
  let matches = initial;
  const listeners = new Set<() => void>();
  vi.stubGlobal("matchMedia", () => ({
    get matches() { return matches; },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }));
  return (next: boolean) => act(() => { matches = next; listeners.forEach((listener) => listener()); });
}

afterEach(() => vi.unstubAllGlobals());

describe("달력이 입력을 따라간다", () => {
  it("직접 친 날짜의 달로 옮기고 그 날을 고른 것으로 보인다", async () => {
    const user = userEvent.setup();
    render(<DatePicker kind="date" locale="ko-KR" label="방문" defaultOpen defaultValue={new CalendarDate(2026, 9, 27)} />);
    await user.clear(box("방문"));
    await user.type(box("방문"), "2027.05.03");
    expect(selected()).toEqual(["2027-05-03"]);
    expect(document.activeElement).toBe(box("방문"));
  });

  it("범위에서는 방금 친 쪽 끝으로 옮긴다", async () => {
    const user = userEvent.setup();
    render(<DateRangePicker kind="date" locale="ko-KR" label="여행" defaultOpen defaultValue={{ start: new CalendarDate(2026, 9, 10), end: new CalendarDate(2026, 9, 16) }} />);
    await user.clear(box("종료"));
    await user.type(box("종료"), "2027.01.05");
    expect(day("2027-01-05")).not.toBeNull();
  });

  it("프리셋과 외부 값 변경도 따라간다", async () => {
    const user = userEvent.setup();
    const value = { start: new CalendarDate(2027, 5, 1), end: new CalendarDate(2027, 5, 3) };
    render(<DateRangePicker kind="date" locale="ko-KR" label="여행" defaultOpen defaultValue={null}
      presets={[{ id: "may", label: "내년 5월", getValue: () => value }]} />);
    await user.click(press("내년 5월"));
    expect(selected()).toEqual(["2027-05-01", "2027-05-02", "2027-05-03"]);
  });

  it("제어 값이 바뀌면 그 달을 보인다", () => {
    const ui = (value: CalendarDate) => <DatePicker locale="en-US" kind="date" label="Date" open value={value} />;
    const { rerender } = render(ui(new CalendarDate(2026, 9, 27)));
    rerender(ui(new CalendarDate(2024, 2, 29)));
    expect(selected()).toEqual(["2024-02-29"]);
  });
});

describe("달력은 날짜만 바꾼다", () => {
  it("먼저 친 시간을 남기고 고른 날짜와 합친다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<DatePicker kind="local-date-time" locale="ko-KR" label="예약" defaultOpen defaultValue={null} onValueChange={onValueChange} />);
    await user.type(box("시간"), "오후 02:30");
    const cell = document.querySelector<HTMLElement>("[data-date]:not([data-outside])")!;
    const [year, month, date] = cell.dataset.date!.split("-").map(Number);
    await user.click(cell);
    expect(box("시간").value).toBe("오후 02:30");
    await user.click(press("적용"));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(new CalendarDateTime(year!, month!, date!, 14, 30));
  });

  it.each([
    ["ko-KR", "시간", "3:30", "적용", "오전·오후를 입력하세요. 예: 오후 01:30"],
    ["en-US", "Time", "3:30", "Apply", "Add AM or PM, for example 01:30 PM."],
    ["ko-KR", "시간", "7시", "적용", "오전·오후를 입력하세요. 예: 오후 01:30"],
    ["ko-KR", "시간", "3:3", "적용", "시간을 읽을 수 없습니다. 예: 오후 01:30"],
    ["ko-KR", "시간", "저녁 7시", "적용", "시간을 읽을 수 없습니다. 예: 오후 01:30"],
    ["en-US", "Time", "noon", "Apply", "This time cannot be read. Example: 01:30 PM."],
    ["ko-KR", "시간", "3:75", "적용", "올바른 시간을 입력하세요."],
  ])("%s %s 칸에 %s: 빈 칸·못 읽은 글자·빠진 오전·오후를 가려 말한다", async (locale, name, text, apply, message) => {
    const user = userEvent.setup();
    render(<DatePicker kind="local-date-time" locale={locale} label="예약" defaultOpen defaultValue={null} />);
    await user.click(document.querySelector<HTMLElement>("[data-date]:not([data-outside])")!);
    await user.type(box(name), text);
    await user.click(press(apply));
    expect(alerts()).toEqual([message]);
  });

  it("시간이 비어 있으면 자정을 채우지 않고 적용할 때 시간을 묻는다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<DatePicker kind="local-date-time" locale="ko-KR" label="예약" defaultOpen defaultValue={null} onValueChange={onValueChange} />);
    await user.click(document.querySelector<HTMLElement>("[data-date]:not([data-outside])")!);
    expect(box("시간").value).toBe("");
    expect(alerts()).toEqual([]);
    await user.click(press("적용"));
    expect(alerts()).toEqual(["시간을 입력하세요. 예: 오후 01:30"]);
    expect([box("날짜"), box("시간")].map((input) => input.getAttribute("aria-invalid"))).toEqual(["false", "true"]);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("서머타임으로 없는 시각이 되어도 고른 날짜를 잃지 않는다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<DatePicker locale="en-US" kind="zoned-date-time" timeZone="America/New_York" label="Call" defaultOpen onValueChange={onValueChange}
      defaultValue={parseZonedDateTime("2026-03-05T02:30:00-05:00[America/New_York]")} />);
    await user.click(day("2026-03-08"));
    expect(box("Date").value).toBe("03/08/2026");
    expect(selected()).toEqual(["2026-03-08"]);
    expect(alerts()).toEqual(["This time does not exist in this time zone."]);
    await user.clear(box("Time"));
    await user.type(box("Time"), "03:30 AM");
    await user.click(press("Apply"));
    expect(onValueChange.mock.calls[0]![0].toString()).toBe("2026-03-08T03:30:00-04:00[America/New_York]");
  });
});

describe("오류 문구", () => {
  it("단일 날짜는 치는 동안 조용하고, 떠날 때 날짜만 말한다", async () => {
    const user = userEvent.setup();
    render(<DatePicker kind="date" locale="ko-KR" label="방문" defaultOpen defaultValue={null} />);
    await user.type(box("방문"), "2");
    expect(alerts()).toEqual([]);
    expect(box("방문").getAttribute("aria-invalid")).toBe("false");
    await user.tab();
    expect(alerts()).toEqual(["날짜를 끝까지 입력하세요."]);
    await user.type(box("방문"), "0");
    expect(alerts()).toEqual([]);
  });

  it("잘못된 값은 칸 옆에 한 번만 알린다", async () => {
    const user = userEvent.setup();
    render(<DatePicker kind="local-date-time" locale="ko-KR" label="예약" defaultOpen defaultValue={null} />);
    await user.type(box("날짜"), "2026.13.01");
    expect(alerts()).toEqual(["올바른 날짜를 입력하세요."]);
    await user.clear(box("날짜"));
    await user.type(box("날짜"), "2026.12.01");
    // 날짜 칸을 떠나 시간 칸으로 가는 길이다.
    await user.tab();
    expect(alerts()).toEqual([]);
  });

  it.each([["팝오버", false], ["시트", true]])("범위를 벗어난 입력이 바깥 클릭에 버려지면 닫힌 필드에 이유를 남긴다 — %s", async (_name, mobile) => {
    stubMedia(mobile);
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<><DatePicker kind="date" locale="ko-KR" label="방문" description="평일만" defaultValue={new CalendarDate(2026, 9, 15)}
      minValue={new CalendarDate(2026, 9, 10)} maxValue={new CalendarDate(2026, 10, 20)} onValueChange={onValueChange} /></>);
    const outside = () => user.click(mobile ? document.querySelector(".dds-sheet__overlay")! : document.body);
    await user.click(trigger());
    await user.clear(box("방문"));
    await user.type(box("방문"), "2027.05.03");
    await outside();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(alerts()).toEqual(["2026. 10. 20.까지 선택할 수 있습니다."]);
    const described = trigger().getAttribute("aria-describedby")!.split(" ").map((id) => document.getElementById(id)!.textContent);
    expect(described).toEqual(["평일만", "2026. 10. 20.까지 선택할 수 있습니다."]);
    // 다시 열면 지우고, 형식이 틀린 값도 같은 자리에 남는다.
    await user.click(trigger());
    expect(alerts()).toEqual([]);
    await user.clear(box("방문"));
    await user.type(box("방문"), "2027.13.99");
    await outside();
    expect(alerts()).toEqual(["올바른 날짜를 입력하세요."]);
    // 취소는 거부가 아니다.
    await user.click(trigger());
    await user.clear(box("방문"));
    await user.type(box("방문"), "2027.05.03{Escape}");
    expect(alerts()).toEqual([]);
  });

  it("값이 바뀌면 거부된 이유를 지운다", async () => {
    const user = userEvent.setup();
    const ui = (value: CalendarDate) => <DatePicker locale="en-US" kind="date" label="Date" value={value} maxValue={new CalendarDate(2026, 10, 20)} />;
    const { rerender } = render(ui(new CalendarDate(2026, 9, 15)));
    await user.click(trigger());
    await user.clear(box("Date"));
    await user.type(box("Date"), "05/03/2027");
    await user.click(document.body);
    expect(alerts()).toEqual(["Choose Oct 20, 2026 or earlier."]);
    rerender(ui(new CalendarDate(2026, 9, 16)));
    expect(alerts()).toEqual([]);
  });

  it("앱 오류를 닫힌 필드에 잇고 서버 렌더에도 넣는다", () => {
    const ui = <DatePicker locale="en-US" kind="date" id="due" label="마감" defaultValue={null} error="마감일을 고르세요." />;
    const server = document.createElement("div");
    server.innerHTML = renderToString(ui);
    const button = server.querySelector("button")!;
    expect(server.querySelector(`#${button.getAttribute("aria-describedby")}`)!.textContent).toBe("마감일을 고르세요.");
    expect(button.hasAttribute("data-invalid")).toBe(true);
  });
});

describe("범위의 첫 날짜", () => {
  const range = { start: new CalendarDate(2026, 9, 10), end: new CalendarDate(2026, 9, 16) };

  it("고른 날짜를 시작 칸에 보이고, 종료 없이는 적용하지 않는다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<DateRangePicker kind="date" locale="ko-KR" label="여행" defaultOpen defaultValue={range} onValueChange={onValueChange} />);
    await user.click(day("2026-09-22"));
    expect([box("시작").value, box("종료").value]).toEqual(["2026. 09. 22.", ""]);
    await user.click(press("적용"));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(alerts()).toEqual(["종료 날짜를 입력하거나 고르세요."]);
    expect(box("종료").getAttribute("aria-invalid")).toBe("true");
    // 달력을 떠났다 돌아와도 다음 클릭이 종료다.
    await user.click(day("2026-09-25"));
    await user.click(press("적용"));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ start: new CalendarDate(2026, 9, 22), end: new CalendarDate(2026, 9, 25) });
  });

  it("같은 날을 두 번 누르면 하루 범위다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<DateRangePicker kind="date" locale="ko-KR" label="여행" defaultOpen defaultValue={range} onValueChange={onValueChange} />);
    await user.click(day("2026-09-22"));
    await user.click(day("2026-09-22"));
    await user.click(press("적용"));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ start: new CalendarDate(2026, 9, 22), end: new CalendarDate(2026, 9, 22) });
  });

  it("고르는 중에 지우면 다음 클릭이 다시 시작이다", async () => {
    const user = userEvent.setup();
    render(<DateRangePicker kind="date" locale="ko-KR" label="여행" defaultOpen defaultValue={range} />);
    await user.click(day("2026-09-22"));
    await user.click(press("지우기"));
    expect(selected()).toEqual([]);
    await user.click(day("2026-09-25"));
    expect([box("시작").value, box("종료").value]).toEqual(["2026. 09. 25.", ""]);
  });

  it("종료를 쳐서 끝내도 된다", async () => {
    const user = userEvent.setup();
    render(<DateRangePicker kind="date" locale="ko-KR" label="여행" defaultOpen defaultValue={range} />);
    await user.click(day("2026-09-22"));
    await user.type(box("종료"), "20260924");
    expect(selected()).toEqual(["2026-09-22", "2026-09-23", "2026-09-24"]);
  });
});

describe("폼", () => {
  it("disabled면 제출하지 않고 readOnly면 제출한다", () => {
    const date = new CalendarDate(2026, 9, 27);
    render(<form>
      <DatePicker locale="en-US" kind="date" label="A" name="a" disabled defaultValue={date} />
      <DateRangePicker locale="en-US" kind="date" label="B" startName="b1" endName="b2" disabled defaultValue={{ start: date, end: date }} />
      <DatePicker locale="en-US" kind="date" label="C" name="c" readOnly defaultValue={date} />
    </form>);
    expect([...new FormData(document.querySelector("form")!)]).toEqual([["c", "2026-09-27"]]);
  });

  it("reset은 비제어 값을 기본값으로 되돌리고 제어 값은 건드리지 않는다", async () => {
    const user = userEvent.setup();
    const onControlled = vi.fn();
    render(<form>
      <DatePicker locale="en-US" kind="date" label="A" name="a" defaultValue={new CalendarDate(2026, 9, 27)} />
      <DatePicker locale="en-US" kind="date" label="B" name="b" value={new CalendarDate(2026, 9, 1)} onValueChange={onControlled} />
      <button type="reset">초기화</button>
    </form>);
    await user.click(trigger());
    await user.click(day("2026-09-03"));
    const value = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!.value;
    expect(value("a")).toBe("2026-09-03");
    await user.click(press("초기화"));
    await vi.waitFor(() => expect(value("a")).toBe("2026-09-27"));
    expect(value("b")).toBe("2026-09-01");
    expect(onControlled).not.toHaveBeenCalled();
  });
});

it("reset은 제어 피커에 남은 버려진 입력의 오류도 지운다", async () => {
  const user = userEvent.setup();
  const onValueChange = vi.fn();
  render(<form>
    <DatePicker kind="date" locale="ko-KR" label="방문" value={null} maxValue={new CalendarDate(2026, 10, 1)} onValueChange={onValueChange} />
    <button type="reset">초기화</button>
  </form>);
  await user.click(trigger());
  await user.type(box("방문"), "2026.10.20");
  await user.click(document.body);
  await vi.waitFor(() => expect(alerts()).toEqual(["2026. 10. 1.까지 선택할 수 있습니다."]));
  await user.click(press("초기화"));
  await vi.waitFor(() => expect(alerts()).toEqual([]));
  expect(trigger().hasAttribute("data-invalid")).toBe(false);
  expect(onValueChange).not.toHaveBeenCalled();
});

describe("닫기와 확정", () => {
  function setup() {
    const onValueChange = vi.fn();
    const onOpenChange = vi.fn();
    render(<DatePicker kind="date" locale="ko-KR" label="방문" defaultValue={new CalendarDate(2026, 9, 27)}
      onValueChange={onValueChange} onOpenChange={onOpenChange} />);
    return { user: userEvent.setup(), onValueChange, onOpenChange };
  }

  it("날짜를 치고 트리거를 누르면 한 번 확정하고 닫힌다", async () => {
    const { user, onValueChange, onOpenChange } = setup();
    await user.click(trigger());
    await user.clear(box("방문"));
    await user.type(box("방문"), "2026.09.03");
    await user.click(trigger());
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(new CalendarDate(2026, 9, 3));
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("바깥 클릭 확정은 닫힘을 한 번만 알린다", async () => {
    const { user, onValueChange, onOpenChange } = setup();
    await user.click(trigger());
    await user.clear(box("방문"));
    await user.type(box("방문"), "2026.09.03");
    await user.click(document.body);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  it("고치지 않은 칸을 떠나거나 창 포커스만 잃으면 닫히지 않는다", async () => {
    const { user, onValueChange } = setup();
    await user.click(trigger());
    await user.click(box("방문"));
    act(() => box("방문").blur());
    expect(screen.getByRole("dialog")).toBeTruthy();
    await user.clear(box("방문"));
    await user.type(box("방문"), "2026.09.03");
    // 창 전환은 activeElement를 그대로 둔 채 focusout만 온다. user-event에는 이 동작이 없다.
    act(() => { box("방문").dispatchEvent(new FocusEvent("focusout", { bubbles: true })); });
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("친 뒤 달력의 달을 넘기고 바깥을 눌러도 확정한다", async () => {
    const { user, onValueChange } = setup();
    await user.click(trigger());
    await user.clear(box("방문"));
    await user.type(box("방문"), "2026.09.03");
    await user.click(press("다음 달"));
    await user.click(document.body);
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(new CalendarDate(2026, 9, 3));
  });
});

it("서머타임 중복 시각은 한 묶음으로 이름과 함께 묻는다", async () => {
  const user = userEvent.setup();
  const onValueChange = vi.fn();
  render(<DatePicker locale="en-US" kind="zoned-date-time" timeZone="America/New_York" label="Call" defaultOpen onValueChange={onValueChange}
    defaultValue={parseZonedDateTime("2026-10-31T01:30:00-04:00[America/New_York]")} />);
  await user.clear(box("Date"));
  await user.type(box("Date"), "11/01/2026");
  const group = screen.getByRole("group", { name: "Choose a time zone offset" });
  expect(within(group).getAllByRole("radio")).toHaveLength(2);
  expect(screen.getAllByRole("radio")).toHaveLength(2);
  expect(alerts()).toHaveLength(1);
  await user.click(screen.getByRole("radio", { name: "UTC−05:00 (Eastern Standard Time)" }));
  await user.click(press("Apply"));
  expect(onValueChange.mock.calls[0]![0].toString()).toBe("2026-11-01T01:30:00-05:00[America/New_York]");
});

describe("원문과 초안이 함께 움직인다", () => {
  it("깨진 글자는 같은 값의 프리셋을 골라도 지워진다", async () => {
    const user = userEvent.setup();
    const value = { start: new CalendarDate(2026, 3, 1), end: new CalendarDate(2026, 3, 9) };
    render(<DateRangePicker locale="en-US" kind="date" label="Trip" defaultOpen defaultValue={value}
      presets={[{ id: "same", label: "Same", getValue: () => value }]} />);
    await user.type(box("Start"), "9");
    expect(press("Apply").disabled).toBe(true);
    await user.click(press("Same"));
    expect(box("Start").value).toBe("03/01/2026");
    expect(alerts()).toEqual([]);
    expect(press("Apply").disabled).toBe(false);
  });

  it("화면 폭이 바뀌어 팝오버와 시트가 갈려도 치던 글자가 남는다", async () => {
    const setMobile = stubMedia(false);
    const user = userEvent.setup();
    render(<DateRangePicker locale="en-US" kind="date" label="Trip" defaultOpen defaultValue={{ start: new CalendarDate(2026, 3, 14), end: new CalendarDate(2026, 3, 20) }} />);
    await user.type(box("Start"), "{Backspace}{Backspace}");
    setMobile(true);
    expect(screen.getByRole("dialog").getAttribute("aria-modal")).toBe("true");
    expect(box("Start").value).toBe("03/14/20");
  });
});

describe("hourCycle과 messages", () => {
  it("24시간제로 보이고 읽는다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<DatePicker kind="local-date-time" locale="ko-KR" hourCycle={24} label="회의" onValueChange={onValueChange}
      defaultValue={new CalendarDateTime(2026, 9, 27, 14, 30)} />);
    expect(trigger().textContent).toContain("14:30");
    await user.click(trigger());
    expect(box("시간").value).toBe("14:30");
    await user.clear(box("시간"));
    await user.type(box("시간"), "09:05");
    await user.click(press("적용"));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(new CalendarDateTime(2026, 9, 27, 9, 5));
  });

  it("준 문구만 바꾸고 나머지는 기본값이다", () => {
    render(<DatePicker kind="local-date-time" locale="ja-JP" label="予約" defaultOpen defaultValue={null}
      messages={{ clear: "クリア", empty: "未選択", time: "時刻", previousMonth: "前の月" }} />);
    expect(trigger().textContent).toBe("未選択");
    expect(box("時刻")).toBeTruthy();
    expect(press("クリア")).toBeTruthy();
    expect(press("前の月")).toBeTruthy();
    expect(press("Apply")).toBeTruthy();
  });

  it("값이 undefined인 문구는 기본값으로 둔다", () => {
    render(<DatePicker kind="date" locale="ko-KR" defaultValue={null} messages={{ empty: undefined, title: undefined }} />);
    expect(press("날짜 선택 선택 안 함")).toBe(trigger());
  });

  it("날짜 칸은 숫자판을 띄우고 구분자 없는 8자리를 받는다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<React.StrictMode><DatePicker kind="date" locale="ko-KR" label="방문" defaultOpen defaultValue={null} onValueChange={onValueChange} /></React.StrictMode>);
    expect(box("방문").inputMode).toBe("decimal");
    await user.type(box("방문"), "20260927{Enter}");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(new CalendarDate(2026, 9, 27));
  });
});
