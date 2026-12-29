import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { Dialog } from "../dialog/Dialog";
import { Field } from "../field/Field";
import { TimeField, type TimeFieldProps } from "./TimeField";

const setup = (props: TimeFieldProps = {}) => {
  const onValueChange = vi.fn();
  const view = render(<TimeField aria-label="시작" onValueChange={onValueChange} {...props} />);
  return { user: userEvent.setup(), input: screen.getByRole<HTMLInputElement>("combobox", { name: "시작" }), onValueChange, ...view };
};
const options = () => within(screen.getByRole("listbox")).getAllByRole("option");
const active = (input: HTMLElement) => document.getElementById(input.getAttribute("aria-activedescendant") ?? "")?.textContent;

describe("TimeField", () => {
  it("쳐서 칸을 떠나면 한 번 확정하고, 보이는 글자를 맞춘다", async () => {
    const { user, input, onValueChange } = setup();
    await user.type(input, "1417");
    expect(onValueChange).not.toHaveBeenCalled();
    await user.tab();
    expect(onValueChange.mock.calls).toEqual([["14:17"]]);
    expect(input.value).toBe("오후 2:17");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("누르면 30분 간격 목록이 열리고, 고르면 친 글자를 버리고 한 번만 부른다", async () => {
    const { user, input, onValueChange } = setup({ defaultValue: "09:30" });
    await user.click(input);
    expect(input.getAttribute("aria-expanded")).toBe("true");
    expect(options()).toHaveLength(48);
    expect(screen.getByRole("option", { selected: true }).textContent).toBe("오전 9:30");
    expect(active(input)).toBe("오전 9:30");
    await user.type(input, "8", { initialSelectionStart: 0, initialSelectionEnd: 99 });
    await user.click(screen.getByRole("option", { name: "오후 1:00" }));
    expect(onValueChange.mock.calls).toEqual([["13:00"]]);
    expect(input.value).toBe("오후 1:00");
    expect(document.activeElement).toBe(input);
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("치는 동안 딱 맞는 항목만 가리키고, 간격에 없는 시각도 확정한다", async () => {
    const { user, input, onValueChange } = setup();
    await user.type(input, "14:3");
    expect(active(input)).toBeUndefined();
    await user.type(input, "0");
    expect(active(input)).toBe("오후 2:30");
    await user.type(input, "{Backspace}5{Enter}");
    expect(onValueChange.mock.calls).toEqual([["14:35"]]);
  });

  it("화살표는 목록을 열고, 이어 누르면 옮긴다. Enter로 확정하고 폼은 내지 않는다", async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    render(
      <form onSubmit={onSubmit}>
        <TimeField aria-label="시작" defaultValue="14:17" onValueChange={onValueChange} />
      </form>,
    );
    const input = screen.getByRole<HTMLInputElement>("combobox");
    await user.tab();
    expect(input.getAttribute("aria-expanded")).toBe("false");
    await user.keyboard("{ArrowDown}");
    expect(input.value).toBe("오후 2:17");
    await user.keyboard("{ArrowDown}");
    expect(input.value).toBe("오후 2:30");
    await user.keyboard("{ArrowDown}{ArrowUp}{ArrowUp}");
    expect(active(input)).toBe("오후 2:00");
    expect(onValueChange).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    expect(onValueChange.mock.calls).toEqual([["14:00"]]);
    expect(onSubmit).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("빈 칸에서 화살표는 근무 시작 무렵부터, 목록의 끝에서는 멈춘다", async () => {
    const { user, input } = setup();
    await user.click(input);
    await user.keyboard("{ArrowDown}");
    expect(input.value).toBe("오전 9:00");
    await user.clear(input);
    await user.type(input, "2330{ArrowDown}{ArrowDown}");
    expect(input.value).toBe("오후 11:30");
  });

  it("Escape는 목록과 친 글자만 되돌리고 창은 두고, 한 번 더 누르면 창이 닫힌다", async () => {
    const user = userEvent.setup();
    render(
      <Dialog.Root defaultOpen>
        <Dialog.Content>
          <Dialog.Title>예약</Dialog.Title>
          <TimeField aria-label="시작" defaultValue="09:00" />
        </Dialog.Content>
      </Dialog.Root>,
    );
    const input = screen.getByRole<HTMLInputElement>("combobox");
    await user.click(input);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
    await user.click(input);
    await user.type(input, "15");
    await user.keyboard("{Escape}");
    expect(input.value).toBe("오전 9:00");
    expect(screen.getByRole("dialog")).toBeTruthy();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("끝 시각은 시작보다 늦은 것만 보이고 걸리는 시간이 붙는다. 오전·오후를 빼도 늦은 쪽으로 읽는다", async () => {
    const { user, input, onValueChange } = setup({ startTime: "14:15", max: "16:00" });
    await user.click(input);
    expect(options().map((option) => option.textContent)).toEqual(["오후 2:3015분", "오후 3:0045분", "오후 3:301시간 15분", "오후 4:001시간 45분"]);
    await user.type(input, "3:30{Enter}");
    expect(onValueChange.mock.calls).toEqual([["15:30"]]);
    await user.clear(input);
    await user.type(input, "오후 1시{Enter}");
    expect(screen.getByRole("alert").textContent).toBe("오후 2:15보다 늦은 시각을 입력하세요.");
    await user.clear(input);
    await user.type(input, "오후 5시{Enter}");
    expect(screen.getByRole("alert").textContent).toBe("오후 4:00까지 입력할 수 있습니다.");
    expect(onValueChange).toHaveBeenCalledOnce();
  });

  it("읽을 수 없거나 필수인 칸을 비우면 오류를 보이고 값을 지킨다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <Field.Root required>
        <Field.Label>시작</Field.Label>
        <TimeField defaultValue="09:00" onValueChange={onValueChange} />
      </Field.Root>,
    );
    const input = screen.getByRole<HTMLInputElement>("combobox", { name: /시작/ });
    await user.clear(input);
    await user.type(input, "아침");
    await user.tab();
    expect(screen.getByRole("alert").textContent).toBe("‘930’이나 ‘오후 3:30’처럼 시각을 입력하세요.");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    await user.clear(input);
    await user.tab();
    expect(screen.getByRole("alert").textContent).toBe("시각을 입력하세요.");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("step·min·max로 목록을 정하고, disabled와 readOnly는 열지 않는다", async () => {
    const { user, input, rerender } = setup({ step: 20, min: "09:10", max: "10:00" });
    await user.click(input);
    expect(options().map((option) => option.textContent)).toEqual(["오전 9:10", "오전 9:30", "오전 9:50"]);
    rerender(<TimeField aria-label="시작" readOnly value="09:00" />);
    await user.keyboard("{Escape}");
    await user.click(input);
    await user.keyboard("{ArrowDown}");
    expect(screen.queryByRole("listbox")).toBeNull();
    rerender(<TimeField aria-label="시작" min="18:00" max="09:00" />);
    await user.click(input);
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("폼에는 24시간 글자로 나가고 reset하면 처음 값으로 돌아온다", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <form>
        <TimeField aria-label="시작" name="start" defaultValue="09:00" />
        <button type="reset">초기화</button>
      </form>,
    );
    const input = screen.getByRole<HTMLInputElement>("combobox");
    await user.clear(input);
    await user.type(input, "오후 6시{Enter}");
    const data = () => new FormData(container.querySelector("form")!).get("start");
    expect(data()).toBe("18:00");
    await user.click(screen.getByRole("button", { name: "초기화" }));
    await vi.waitFor(() => expect(data()).toBe("09:00"));
    expect(input.value).toBe("오전 9:00");
  });

  it("언어와 시간제를 바꾸고, messages로 준 문구만 바꾼다", async () => {
    const { user, input } = setup({ locale: "en-US", startTime: "09:00", max: "10:00", messages: { list: "End times", duration: undefined } });
    await user.click(input);
    expect(within(screen.getByRole("listbox", { name: "End times" })).getAllByRole("option").map((option) => option.textContent)).toEqual([
      "9:30 AM30 min",
      "10:00 AM1 hr",
    ].map((text) => expect.stringMatching(new RegExp(text.replace(" ", "\\s")))));
    await user.type(input, "8am{Enter}");
    expect(screen.getByRole("alert").textContent).toMatch(/Enter a time after 9:00\sAM\./);
  });

  it("한글을 조합하는 Enter는 확정하지 않는다", async () => {
    const { user, input, onValueChange } = setup();
    await user.type(input, "오후 3시");
    // user-event는 IME 조합을 흉내 내지 못한다.
    fireEvent.keyDown(input, { key: "Enter", keyCode: 229 });
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByRole("listbox")).toBeTruthy();
  });

  it("서버에서 그린다", () => {
    expect(renderToString(<TimeField aria-label="시작" value="14:30" />)).toContain("오후 2:30");
  });
});
