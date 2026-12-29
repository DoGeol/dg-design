import { CalendarDate, CalendarDateTime, parseZonedDateTime } from "@internationalized/date";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Field } from "../../field/Field";
import { DatePicker, DateRangePicker } from "./DatePicker";

describe("DatePicker", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("commits a single calendar date immediately and returns focus", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<DatePicker locale="en-US" kind="date" label="Appointment" defaultValue={new CalendarDate(2026, 9, 1)} onValueChange={onValueChange} />);
    const trigger = screen.getByRole("button", { name: /Appointment/ });
    await user.click(trigger);
    expect(screen.getByRole("dialog")).toBeTruthy();
    await user.click(document.querySelector('[data-date="2026-09-27"]')!);
    expect(onValueChange).toHaveBeenCalledWith(new CalendarDate(2026, 9, 27));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("창 안 날짜 입력은 바깥 Field의 라벨을 가져가지 않고 required는 따른다", async () => {
    const user = userEvent.setup();
    render(<Field.Root required><Field.Label>마감</Field.Label><DatePicker locale="en-US" kind="date" label="Appointment" defaultValue={null} /></Field.Root>);
    const label = screen.getByText<HTMLLabelElement>("마감");
    const before = label.htmlFor;
    await user.click(screen.getByRole("button", { name: /Appointment/ }));
    expect(screen.getByRole<HTMLInputElement>("textbox").required).toBe(true);
    expect(label.htmlFor).toBe(before);
  });

  it("size puts a size class on the trigger only when it is not medium", () => {
    const { rerender } = render(<DatePicker locale="en-US" kind="date" label="Date" defaultValue={null} />);
    const trigger = () => screen.getByRole("button", { name: /Date/ });
    expect(trigger().className).not.toMatch(/dds-date-picker__trigger--size_/);
    rerender(<DatePicker locale="en-US" kind="date" label="Date" defaultValue={null} size="xsmall" />);
    expect(trigger().className).toContain("dds-date-picker__trigger--size_xsmall");
  });

  it("requires Apply for a range and Cancel preserves the committed value", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<DateRangePicker locale="en-US" kind="date" label="Trip" defaultValue={null} onValueChange={onValueChange} />);
    const trigger = screen.getByRole("button", { name: /Trip/ });
    await user.click(trigger);
    const start = screen.getByRole("textbox", { name: "Start" });
    const end = screen.getByRole("textbox", { name: "End" });
    await user.type(start, "09/27/2026");
    await user.type(end, "09/30/2026");
    expect(onValueChange).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onValueChange).not.toHaveBeenCalled();
    await user.click(trigger);
    expect((screen.getByRole("textbox", { name: "Start" }) as HTMLInputElement).value).toBe("");
    await user.type(screen.getByRole("textbox", { name: "Start" }), "09/27/2026");
    await user.type(screen.getByRole("textbox", { name: "End" }), "09/30/2026");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(onValueChange).toHaveBeenCalledWith({ start: new CalendarDate(2026, 9, 27), end: new CalendarDate(2026, 9, 30) });
  });

  it("commits direct single-date entry only once on Enter", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<DatePicker locale="en-US" kind="date" label="Date" defaultValue={null} onValueChange={onValueChange} />);
    await user.click(screen.getByRole("button", { name: /Date/ }));
    await user.type(screen.getByRole("textbox", { name: "Date" }), "09/27/2026{Enter}");
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith(new CalendarDate(2026, 9, 27));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("lets a user move from a valid date draft to a different calendar day", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<DatePicker locale="en-US" kind="date" label="Date" defaultValue={new CalendarDate(2026, 9, 1)} onValueChange={onValueChange} />);
    await user.click(screen.getByRole("button", { name: /Date/ }));
    const input = screen.getByRole("textbox", { name: "Date" });
    await user.clear(input);
    await user.type(input, "09/27/2026");
    await user.click(document.querySelector('[data-date="2026-09-28"]')!);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith(new CalendarDate(2026, 9, 28));
  });

  it("commits valid direct entry when focus leaves the picker", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<DatePicker locale="en-US" kind="date" label="Date" defaultValue={null} onValueChange={onValueChange} />);
    await user.click(screen.getByRole("button", { name: /Date/ }));
    await user.type(screen.getByRole("textbox", { name: "Date" }), "09/27/2026");
    await user.click(document.body);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith(new CalendarDate(2026, 9, 27));
  });

  it.each([["데스크톱 팝오버", false], ["모바일 시트", true]])("Escape는 단일 날짜에 치던 값을 버린다 — %s", async (_name, mobile) => {
    vi.stubGlobal("matchMedia", () => ({ matches: mobile, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<DatePicker kind="date" locale="ko-KR" label="방문" name="visit"
      defaultValue={new CalendarDate(2026, 9, 27)} onValueChange={onValueChange} />);
    const trigger = screen.getByRole("button", { name: /방문/ });
    await user.click(trigger);
    const input = screen.getByRole("textbox", { name: "방문" });
    await user.clear(input);
    await user.type(input, "2026.09.03");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(document.querySelector<HTMLInputElement>('input[name="visit"]')!.value).toBe("2026-09-27");
    expect(document.activeElement).toBe(trigger);
    // 취소한 뒤에도 바깥 이탈 확정은 그대로다.
    await user.click(trigger);
    const reopened = screen.getByRole("textbox", { name: "방문" }) as HTMLInputElement;
    expect(reopened.value).toBe("2026. 09. 27.");
    await user.clear(reopened);
    await user.type(reopened, "2026-09-13");
    if (mobile) await user.click(document.querySelector(".dds-sheet__overlay")!);
    else await user.click(document.body);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith(new CalendarDate(2026, 9, 13));
  });

  it("시간 칸을 고친 뒤 달력을 눌러도 고른 날짜가 입력칸과 확정값에 남는다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<DatePicker locale="en-US" kind="local-date-time" label="Appointment" defaultValue={new CalendarDateTime(2026, 9, 27, 9, 30)} onValueChange={onValueChange} />);
    await user.click(screen.getByRole("button", { name: /Appointment/ }));
    const time = screen.getByRole("textbox", { name: "Time" });
    await user.clear(time);
    await user.type(time, "10:00 AM");
    await user.click(document.querySelector('[data-date="2026-09-20"]')!);
    expect(screen.getAllByRole<HTMLInputElement>("textbox")[0]?.value).toBe("09/20/2026");
    await user.clear(time);
    await user.type(time, "11:00 AM");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(onValueChange).toHaveBeenLastCalledWith(new CalendarDateTime(2026, 9, 20, 11, 0));
  });

  it("값이 빈 날짜·시간 피커에서 달력을 누르면 입력칸이 채워진다", async () => {
    const user = userEvent.setup();
    render(<DatePicker locale="en-US" kind="local-date-time" label="Appointment" defaultValue={null} />);
    await user.click(screen.getByRole("button", { name: /Appointment/ }));
    const date = screen.getAllByRole<HTMLInputElement>("textbox")[0]!;
    await user.click(date);
    await user.click(document.querySelector<HTMLElement>("[data-date]:not([aria-disabled=true])")!);
    expect(date.value).not.toBe("");
  });

  it("부모가 Escape 닫기를 거부하면 이어지는 바깥 클릭은 친 날짜를 확정한다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<><DatePicker locale="en-US" kind="date" open label="Appointment" defaultValue={new CalendarDate(2026, 9, 27)} onValueChange={onValueChange} /><button type="button">바깥</button></>);
    const date = screen.getByRole("textbox");
    await user.clear(date);
    await user.type(date, "09/10/2026");
    await user.keyboard("{Escape}");
    expect(onValueChange).not.toHaveBeenCalled();
    await user.click(screen.getByText("바깥"));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(new CalendarDate(2026, 9, 10));
  });

  it("표시 형식과 다르게 친 날짜도 Enter에서 한 번만 확정하고 닫는다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const onOpenChange = vi.fn();
    render(<DatePicker kind="date" locale="ko-KR" label="방문" defaultValue={null}
      onValueChange={onValueChange} onOpenChange={onOpenChange} />);
    await user.click(screen.getByRole("button", { name: /방문/ }));
    await user.type(screen.getByRole("textbox", { name: "방문" }), "2026-10-15{Enter}");
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith(new CalendarDate(2026, 10, 15));
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  it("keeps a range preset as draft until Apply and rejects an invalid preset", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const valid = { start: new CalendarDate(2026, 9, 27), end: new CalendarDate(2026, 9, 30) };
    render(<DateRangePicker locale="en-US" kind="date" label="Trip" defaultValue={null} onValueChange={onValueChange}
      minValue={new CalendarDate(2026, 9, 25)} presets={[
        { id: "trip", label: "Trip preset", getValue: () => valid },
        { id: "old", label: "Old preset", getValue: () => ({ start: new CalendarDate(2026, 9, 1), end: new CalendarDate(2026, 9, 2) }) },
      ]} />);
    await user.click(screen.getByRole("button", { name: /Trip/ }));
    await user.click(screen.getByRole("button", { name: "Old preset" }));
    expect(screen.getByRole("alert").textContent).toMatch(/preset|selected/i);
    expect(onValueChange).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Trip preset" }));
    expect(onValueChange).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(onValueChange).toHaveBeenCalledWith(valid);
  });

  it("renders zoned values and uses a mobile Sheet with Apply for local time", async () => {
    const zoned = parseZonedDateTime("2026-11-01T01:30:00-05:00[America/New_York]");
    const { unmount } = render(<DatePicker locale="en-US" kind="zoned-date-time" timeZone="America/New_York"
      label="Meeting" defaultValue={zoned} />);
    expect(screen.getByRole("button", { name: /Meeting/ }).textContent).toContain("America/New_York");
    unmount();

    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<DatePicker locale="en-US" kind="local-date-time" label="Time" defaultValue={new CalendarDateTime(2026, 9, 27, 10, 0)}
      onValueChange={onValueChange} />);
    await user.click(screen.getByRole("button", { name: /Time/ }));
    expect(screen.getByRole("dialog").getAttribute("aria-modal")).toBe("true");
    expect(onValueChange).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("keeps both offset decisions when a selected range has two ambiguous endpoints", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<DateRangePicker kind="zoned-date-time" timeZone="America/New_York" locale="en-US"
      label="Fall back range" onValueChange={onValueChange} defaultValue={{
        start: parseZonedDateTime("2026-10-31T01:15:00-04:00[America/New_York]"),
        end: parseZonedDateTime("2026-11-02T01:30:00-05:00[America/New_York]"),
      }} />);
    await user.click(screen.getByRole("button", { name: /Fall back range/ }));
    const day = document.querySelector('[data-date="2026-11-01"]')!;
    await user.click(day);
    await user.click(day);
    expect(screen.getAllByRole("radio")).toHaveLength(4);
    expect((screen.getByRole("button", { name: "Apply" }) as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getAllByRole("radio")[0]!);
    expect(screen.getAllByRole("radio")).toHaveLength(2);
    await user.click(screen.getAllByRole("radio")[1]!);
    expect((screen.getByRole("button", { name: "Apply" }) as HTMLButtonElement).disabled).toBe(false);
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it("commits null when both range endpoints are cleared, unless required", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const value = { start: new CalendarDate(2026, 9, 27), end: new CalendarDate(2026, 9, 30) };
    const { unmount } = render(<DateRangePicker locale="en-US" kind="date" label="Trip" defaultValue={value} onValueChange={onValueChange} />);
    await user.click(screen.getByRole("button", { name: /Trip/ }));
    await user.click(screen.getByRole("button", { name: "Clear" }));
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(onValueChange).toHaveBeenCalledWith(null);
    expect(screen.queryByRole("dialog")).toBeNull();
    unmount();

    render(<DateRangePicker locale="en-US" kind="date" label="Trip" required defaultValue={value} onValueChange={onValueChange} />);
    onValueChange.mockClear();
    await user.click(screen.getByRole("button", { name: /Trip/ }));
    await user.click(screen.getByRole("button", { name: "Clear" }));
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toMatch(/choose a date/i);
  });

  it("opens with an invalid time zone without crashing", async () => {
    const user = userEvent.setup();
    render(<DatePicker locale="en-US" kind="zoned-date-time" timeZone="Asia/Seol" label="Zoned" defaultValue={null} />);
    await user.click(screen.getByRole("button", { name: /Zoned/ }));
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("replaces an open draft when a controlled value changes externally", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const first = new CalendarDate(2026, 9, 27);
    const second = new CalendarDate(2026, 10, 2);
    const { rerender } = render(<DatePicker locale="en-US" kind="date" label="Controlled" value={first} onValueChange={onValueChange} />);
    await user.click(screen.getByRole("button", { name: /Controlled/ }));
    expect((screen.getByRole("textbox", { name: "Controlled" }) as HTMLInputElement).value).toContain("09/27/2026");
    rerender(<DatePicker locale="en-US" kind="date" label="Controlled" value={second} onValueChange={onValueChange} />);
    expect((screen.getByRole("textbox", { name: "Controlled" }) as HTMLInputElement).value).toContain("10/02/2026");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("opens from defaultOpen with the committed draft restored and reports changes", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<DatePicker locale="en-US" kind="date" label="Open" defaultOpen defaultValue={new CalendarDate(2026, 9, 27)} onOpenChange={onOpenChange} />);
    expect((screen.getByRole("textbox", { name: "Open" }) as HTMLInputElement).value).toContain("09/27/2026");
    await user.click(document.querySelector('[data-date="2026-09-20"]')!);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("follows a controlled open prop and restores the draft on each reopen", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const value = new CalendarDate(2026, 9, 27);
    const ui = (open: boolean) => <DatePicker locale="en-US" kind="date" label="Ctl" value={value} open={open} onOpenChange={onOpenChange} />;
    const { rerender } = render(ui(false));
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(screen.getByRole("button", { name: /Ctl/ }));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.queryByRole("dialog")).toBeNull();
    rerender(ui(true));
    const input = screen.getByRole("textbox", { name: "Ctl" }) as HTMLInputElement;
    expect(input.value).toContain("09/27/2026");
    await user.clear(input);
    rerender(ui(false));
    rerender(ui(true));
    expect((screen.getByRole("textbox", { name: "Ctl" }) as HTMLInputElement).value).toContain("09/27/2026");
  });
});
