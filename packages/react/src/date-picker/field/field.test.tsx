import { CalendarDate, CalendarDateTime } from "@internationalized/date";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import type { DatePickerValue } from "../model";
import { DatePickerField, type DatePickerFieldProps } from "./DatePickerField";

/** 피커처럼 유효한 초안을 value로 되돌려 준다. */
function EchoField({ initial, ...props }: Pick<DatePickerFieldProps, "kind" | "locale"> & { initial: DatePickerValue | null }) {
  const [value, setValue] = React.useState(initial);
  return <>
    <DatePickerField {...props} label="Date" timeLabel="Time" value={value}
      onDraftChange={(result) => { if (result.valid) setValue(result.value); }} />
    <output>{value?.toString() ?? ""}</output>
  </>;
}
const field = (name: string) => screen.getByRole("textbox", { name }) as HTMLInputElement;

describe("DatePickerField", () => {
  it("retains invalid raw input and commits a valid date on Enter", async () => {
    const user = userEvent.setup();
    const onDraftChange = vi.fn();
    const onCommit = vi.fn();
    render(<DatePickerField kind="date" value={null} locale="en-US" label="Date"
      onDraftChange={onDraftChange} onCommit={onCommit} commitOnBlur />);
    const input = screen.getByRole("textbox", { name: "Date" });
    await user.type(input, "02/30/2026");
    expect((input as HTMLInputElement).value).toBe("02/30/2026");
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(onCommit).not.toHaveBeenCalled();
    await user.clear(input);
    await user.type(input, "09/27/2026{Enter}");
    expect(onCommit).toHaveBeenCalledWith(new CalendarDate(2026, 9, 27));
  });

  it.each([
    ["ko-KR", "2026-10-15"], ["ko-KR", "2026. 10. 15."], ["ko-KR", "2026.3.15"],
    ["ja-JP", "2026/10/15"], ["en-US", "10/15/2026"],
  ])("%s에서 %s를 한 글자씩 쳐도 원문을 바꾸지 않고, 칸을 떠날 때 표시 형식으로 맞춘다", async (locale, text) => {
    const user = userEvent.setup();
    render(<EchoField kind="date" locale={locale} initial={new CalendarDate(2026, 9, 27)} />);
    const formatted = field("Date").value;
    await user.clear(field("Date"));
    await user.type(field("Date"), text);
    expect(field("Date").value).toBe(text);
    expect(screen.queryByRole("alert")).toBeNull();
    const expected = text.includes(".3.") ? "2026-03-15" : "2026-10-15";
    expect(screen.getByRole("status").textContent).toBe(expected);
    await user.tab();
    expect(field("Date").value).toBe(formatted.replace("09", expected.slice(5, 7)).replace("27", "15"));
  });

  it("Enter도 완성된 입력을 표시 형식으로 맞춘다", async () => {
    const user = userEvent.setup();
    render(<EchoField kind="date" locale="ko-KR" initial={null} />);
    await user.type(field("Date"), "2026-10-15{Enter}");
    expect(field("Date").value).toBe("2026. 10. 15.");
  });

  it("날짜·시간의 중간 글자를 고쳐도 커서가 그 자리에 남는다", async () => {
    const user = userEvent.setup();
    render(<EchoField kind="local-date-time" locale="en-US" initial={new CalendarDateTime(2026, 3, 14, 22, 45)} />);
    // "03/14/2026"의 4를 지우고 5를 친다.
    await user.type(field("Date"), "{Backspace}5", { initialSelectionStart: 5, initialSelectionEnd: 5 });
    expect(field("Date").value).toBe("03/15/2026");
    expect(field("Date").selectionStart).toBe(5);
    // "10:45 PM"의 0을 지우고 1을 친다.
    await user.type(field("Time"), "{Backspace}1", { initialSelectionStart: 2, initialSelectionEnd: 2 });
    expect(field("Time").value).toMatch(/^11:45\sPM$/);
    expect(field("Time").selectionStart).toBe(2);
    expect(screen.getByRole("status").textContent).toBe("2026-03-15T23:45:00");
  });
});
