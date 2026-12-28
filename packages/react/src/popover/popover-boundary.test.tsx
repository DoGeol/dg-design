import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";

import { Dialog } from "../dialog/Dialog";
import { Field } from "../field/Field";
import { registerNotificationLayer } from "../internal/dialog-stack";
import { TextField } from "../text-field/TextField";
import { Popover } from "./Popover";

/** 패널과 바깥(페이지·iframe·Toast·Field·테마 구역)의 경계에서 포커스·누름·문맥이 어떻게 넘어가는지. */
function Basic(props: React.ComponentProps<typeof Popover.Root> = {}) {
  return (
    <Popover.Root {...props}>
      <Popover.Trigger>열기</Popover.Trigger>
      <Popover.Content aria-label="패널">
        <p>내용</p>
        <input aria-label="이름" />
      </Popover.Content>
    </Popover.Root>
  );
}

describe("Popover 바깥 누름", () => {
  it("알림(Toast) 안을 눌러도 닫히지 않는다", async () => {
    const user = userEvent.setup();
    const layer = document.body.appendChild(document.createElement("div"));
    const unregister = registerNotificationLayer(layer);
    try {
      render(<Basic defaultOpen />);
      await user.click(layer);
      expect(screen.getByRole("group", { name: "패널" })).toBeTruthy();
    } finally {
      unregister();
      layer.remove();
    }
  });

  it("바깥을 눌러 닫으면 페이지를 움직이지 않고 복귀하고, Escape면 트리거가 보이게 복귀한다", async () => {
    const user = userEvent.setup();
    render(<Basic />);
    const trigger = screen.getByRole("button", { name: "열기" });
    const focus = vi.spyOn(trigger, "focus");

    await user.click(trigger);
    await user.click(document.body);
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });

    await user.click(trigger);
    await user.keyboard("{Escape}");
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: false });
  });

  // jsdom은 iframe을 눌러도 창의 blur를 만들지 않아 직접 보낸다.
  it("바깥 iframe이 포커스를 가져가면 닫히고, 패널 안 iframe이나 다른 창이면 남는다", async () => {
    render(
      <>
        <iframe title="미리보기" />
        <Popover.Root defaultOpen>
          <Popover.Trigger>열기</Popover.Trigger>
          <Popover.Content aria-label="패널">
            <iframe title="안쪽" />
          </Popover.Content>
        </Popover.Root>
      </>,
    );
    const leaveTo = (element?: HTMLElement) =>
      React.act(async () => {
        element?.focus();
        window.dispatchEvent(new Event("blur"));
        await new Promise((resolve) => setTimeout(resolve));
      });

    await leaveTo();
    await leaveTo(screen.getByTitle("안쪽"));
    expect(screen.getByRole("group", { name: "패널" })).toBeTruthy();
    await leaveTo(screen.getByTitle("미리보기"));
    expect(screen.queryByRole("group", { name: "패널" })).toBeNull();
  });
});

describe("Popover Tab", () => {
  function Page(props: React.ComponentProps<typeof Popover.Root>) {
    return (
      <>
        <button type="button">앞</button>
        <Popover.Root {...props}>
          <Popover.Trigger>열기</Popover.Trigger>
          <Popover.Content aria-label="패널">
            <input aria-label="첫째" />
            <label>
              <input type="radio" name="kind" defaultChecked /> 가
            </label>
            <label>
              <input type="radio" name="kind" /> 나
            </label>
            <button type="button" disabled>
              꺼짐
            </button>
          </Popover.Content>
        </Popover.Root>
        <button type="button">뒤</button>
      </>
    );
  }
  const panel = () => screen.queryByRole("group", { name: "패널" });

  it("끝에서 Tab이면 닫고 트리거 다음 요소로 이어 간다", async () => {
    const user = userEvent.setup();
    render(<Page />);
    await user.click(screen.getByRole("button", { name: "열기" }));
    await user.tab();
    expect(document.activeElement).toBe(screen.getByLabelText("첫째"));
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "가" }));
    expect(panel()).toBeTruthy();

    await user.tab();
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "뒤" }));
  });

  it("Safari에서 버튼까지 옮기는 Option+Tab도 끝에서 닫는다", async () => {
    const user = userEvent.setup();
    render(<Page />);
    await user.click(screen.getByRole("button", { name: "열기" }));
    await user.keyboard("{Alt>}{Tab}{Tab}{/Alt}");
    expect(panel()).toBeTruthy();
    await user.keyboard("{Alt>}{Tab}{/Alt}");
    expect(panel()).toBeNull();
  });

  it("Tab으로 닫히는 동안에는 패널이 Tab 대상에서 빠지고, 다시 열면 돌아온다", async () => {
    const user = userEvent.setup();
    render(
      <Popover.Root>
        <Popover.Trigger>열기</Popover.Trigger>
        <Popover.Content aria-label="패널" style={{ animationDuration: "1s" }}>
          <input aria-label="메모" />
        </Popover.Content>
      </Popover.Root>,
    );
    await user.click(screen.getByRole("button", { name: "열기" }));
    await user.tab();
    await user.tab();
    expect(panel()?.dataset.state).toBe("closed");
    expect(panel()?.hasAttribute("inert")).toBe(true);

    await user.click(screen.getByRole("button", { name: "열기" }));
    expect(panel()?.dataset.state).toBe("open");
    expect(panel()?.hasAttribute("inert")).toBe(false);
  });

  it("앞에서 Shift+Tab이면 닫고 트리거에 선다", async () => {
    const user = userEvent.setup();
    render(<Page />);
    await user.click(screen.getByRole("button", { name: "열기" }));
    await user.tab();
    await user.tab({ shift: true });
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "열기" }));
  });

  it("closeOnOutsideClick=false면 열어 둔 채 포커스만 내보내고, 트리거에서 Tab으로 다시 들어간다", async () => {
    const user = userEvent.setup();
    render(<Page closeOnOutsideClick={false} />);
    await user.click(screen.getByRole("button", { name: "열기" }));
    await user.tab();
    await user.tab();
    await user.tab();
    expect(panel()).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "뒤" }));

    await user.tab({ shift: true });
    await user.tab();
    expect(document.activeElement).toBe(screen.getByLabelText("첫째"));
  });

  it("autoFocus=false로 연 패널은 트리거에서 Tab으로 들어간다", async () => {
    const user = userEvent.setup();
    render(<Page autoFocus={false} />);
    await user.click(screen.getByRole("button", { name: "열기" }));
    await user.tab();
    expect(document.activeElement).toBe(screen.getByLabelText("첫째"));
  });

  it("안쪽에서 이미 쓴 Tab과 안에서 연 Dialog의 Tab에는 닫히지 않는다", async () => {
    const user = userEvent.setup();
    render(
      <Popover.Root defaultOpen>
        <Popover.Trigger>열기</Popover.Trigger>
        <Popover.Content aria-label="패널">
          <Dialog.Root>
            <Dialog.Trigger>대화상자</Dialog.Trigger>
            <Dialog.Content aria-label="안쪽 대화상자">
              <input aria-label="메모" />
            </Dialog.Content>
          </Dialog.Root>
          <textarea aria-label="코드" onKeyDown={(event) => event.key === "Tab" && event.preventDefault()} />
        </Popover.Content>
      </Popover.Root>,
    );
    await user.click(screen.getByRole("textbox", { name: "코드" }));
    await user.tab();
    expect(panel()).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "대화상자" }));
    await user.click(screen.getByRole("textbox", { name: "메모" }));
    await user.tab();
    expect(screen.getByRole("dialog", { name: "안쪽 대화상자" })).toBeTruthy();
  });
});

describe("Popover 포커스", () => {
  it("안쪽 autoFocus 입력의 포커스를 빼앗지 않는다", async () => {
    const user = userEvent.setup();
    render(
      <Popover.Root>
        <Popover.Trigger>열기</Popover.Trigger>
        <Popover.Content aria-label="패널">
          <input aria-label="이름" autoFocus />
        </Popover.Content>
      </Popover.Root>,
    );
    await user.click(screen.getByRole("button", { name: "열기" }));
    expect(document.activeElement).toBe(screen.getByRole("textbox"));
  });

  it("열린 동안 트리거가 교체돼도 안쪽 입력이 포커스를 지키고, 닫으면 새 트리거로 돌아간다", async () => {
    const user = userEvent.setup();
    function Demo() {
      const [value, setValue] = React.useState("");
      return (
        <Popover.Root>
          <Popover.Trigger key={value ? "dirty" : "clean"}>열기</Popover.Trigger>
          <Popover.Content aria-label="패널">
            <input aria-label="이름" value={value} onChange={(event) => setValue(event.target.value)} />
          </Popover.Content>
        </Popover.Root>
      );
    }
    render(<Demo />);
    await user.click(screen.getByRole("button", { name: "열기" }));
    await user.type(screen.getByRole("textbox"), "hello");
    expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe("hello");
    await user.keyboard("{Escape}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "열기" }));
  });
});

describe("Popover 바깥 문맥", () => {
  it("중첩 테마 구역에서 열면 그 테마를, 문서 전체 테마면 상속을 따른다", async () => {
    const user = userEvent.setup();
    document.documentElement.dataset.ddsTheme = "light";
    try {
      render(
        <>
          <div data-dds-theme="dark">
            <Basic />
          </div>
          <Popover.Root>
            <Popover.Trigger>밖</Popover.Trigger>
            <Popover.Content aria-label="밖 패널" />
          </Popover.Root>
        </>,
      );
      await user.click(screen.getByRole("button", { name: "열기" }));
      expect(screen.getByRole("group", { name: "패널" }).parentElement?.dataset.ddsTheme).toBe("dark");
      await user.click(screen.getByRole("button", { name: "밖" }));
      expect(screen.getByRole("group", { name: "밖 패널" }).parentElement?.dataset.ddsTheme).toBeUndefined();
    } finally {
      delete document.documentElement.dataset.ddsTheme;
    }
  });

  it("Field 안에서 열어도 안쪽 입력은 그 Field의 라벨·필수를 물려받지 않는다", () => {
    render(
      <Field.Root required>
        <Field.Label>바깥</Field.Label>
        <Popover.Root defaultOpen>
          <Popover.Trigger>열기</Popover.Trigger>
          <Popover.Content aria-label="패널">
            <TextField aria-label="안쪽" />
          </Popover.Content>
        </Popover.Root>
      </Field.Root>,
    );
    const input = screen.getByRole("textbox", { name: "안쪽" }) as HTMLInputElement;
    expect(input.labels).toHaveLength(0);
    expect(input.required).toBe(false);
  });
});
