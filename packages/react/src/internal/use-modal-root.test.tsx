import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Dialog } from "../dialog/Dialog";
import { DropdownMenu } from "../dropdown-menu/DropdownMenu";
import { Field } from "../field/Field";
import { Select } from "../select/Select";
import { Sheet } from "../sheet/Sheet";
import { TextField } from "../text-field/TextField";

/** 두 컴포넌트가 useModalRoot 하나를 쓴다 — 같은 계약을 둘 다에서 본다. */
describe.each([
  ["Dialog", Dialog],
  ["Sheet", Sheet as unknown as typeof Dialog],
])("%s 모달 배선", (_, Modal) => {
  it("Title·Description에 준 id가 이름과 설명으로 연결되고, 바뀌거나 사라지면 따라간다", () => {
    const tree = (titleId: string, description: boolean) => (
      <Modal.Root defaultOpen>
        <Modal.Content>
          <Modal.Title id={titleId}>제목</Modal.Title>
          {description ? <Modal.Description id="my-desc">설명</Modal.Description> : null}
        </Modal.Content>
      </Modal.Root>
    );
    const { rerender } = render(tree("my-title", true));
    const dialog = screen.getByRole("dialog", { name: "제목" });
    expect(dialog.getAttribute("aria-labelledby")).toBe("my-title");
    expect(dialog.getAttribute("aria-describedby")).toBe("my-desc");

    rerender(tree("next-title", false));
    expect(dialog.getAttribute("aria-labelledby")).toBe("next-title");
    expect(dialog.hasAttribute("aria-describedby")).toBe(false);
  });

  it("안쪽 autoFocus 입력의 포커스를 빼앗지 않고, initialFocusRef는 그보다 우선한다", async () => {
    const user = userEvent.setup();
    function Demo({ useRef = false }: { useRef?: boolean }) {
      const ref = React.useRef<HTMLButtonElement>(null);
      return (
        <Modal.Root initialFocusRef={useRef ? ref : undefined}>
          <Modal.Trigger>열기</Modal.Trigger>
          <Modal.Content>
            <input aria-label="이름" autoFocus />
            <button ref={ref} type="button">
              먼저
            </button>
          </Modal.Content>
        </Modal.Root>
      );
    }
    const { unmount } = render(<Demo />);
    await user.click(screen.getByRole("button", { name: "열기" }));
    expect(document.activeElement).toBe(screen.getByRole("textbox"));
    await user.keyboard("{Escape}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "열기" }));
    unmount();

    render(<Demo useRef />);
    await user.click(screen.getByRole("button", { name: "열기" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "먼저" }));
  });

  // Safari는 버튼을 눌러도 포커스를 주지 않는다. mousedown 기본 동작을 막아 같은 상태를 만든다.
  it.each([
    ["body", false],
    ["바깥 패널(tabIndex=-1)", true],
  ])("트리거가 포커스를 받지 못해 %s가 갖고 있어도 닫으면 트리거로 돌아간다", async (_name, inPanel) => {
    const user = userEvent.setup();
    render(
      <div data-testid="panel" tabIndex={-1}>
        <Modal.Root>
          <Modal.Trigger onMouseDown={(event) => event.preventDefault()}>열기</Modal.Trigger>
          <Modal.Content aria-label="창" />
        </Modal.Root>
      </div>,
    );
    if (inPanel) screen.getByTestId("panel").focus();
    await user.click(screen.getByRole("button", { name: "열기" }));
    expect(document.activeElement).toBe(screen.getByRole("dialog"));
    await user.keyboard("{Escape}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "열기" }));
  });

  it("다른 요소에서 연 모달은 트리거가 아니라 그 요소로 돌아간다", async () => {
    const user = userEvent.setup();
    function Demo() {
      const [open, setOpen] = React.useState(false);
      return (
        <Modal.Root open={open} onOpenChange={setOpen}>
          <button type="button" onClick={() => setOpen(true)}>
            다른 버튼
          </button>
          <Modal.Trigger>열기</Modal.Trigger>
          <Modal.Content aria-label="창" />
        </Modal.Root>
      );
    }
    render(<Demo />);
    await user.click(screen.getByRole("button", { name: "다른 버튼" }));
    await user.keyboard("{Escape}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "다른 버튼" }));
  });

  it("고정된 ref 콜백은 다시 렌더해도 한 번만 불린다", () => {
    const ref = vi.fn();
    const tree = (label: string) => (
      <Modal.Root defaultOpen>
        <Modal.Content ref={ref} aria-label={label} />
      </Modal.Root>
    );
    const { rerender } = render(tree("하나"));
    rerender(tree("둘"));
    expect(screen.getByRole("dialog", { name: "둘" })).toBeTruthy();
    expect(ref).toHaveBeenCalledTimes(1);
  });

  it.each(["Select", "DropdownMenu"])("위에 열린 %s를 닫으려 배경을 누르면 그것만 닫힌다", async (kind) => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const onPointerDown = vi.fn();
    render(
      <Modal.Root defaultOpen onOpenChange={onOpenChange}>
        <Modal.Overlay data-testid="overlay" onPointerDown={onPointerDown} />
        <Modal.Content aria-label="창">
          {kind === "Select" ? (
            <Select.Root>
              <Select.Trigger aria-label="고르기" />
              <Select.Content>
                <Select.Option value="a">가</Select.Option>
              </Select.Content>
            </Select.Root>
          ) : (
            <DropdownMenu.Root>
              <DropdownMenu.Trigger>고르기</DropdownMenu.Trigger>
              <DropdownMenu.Content>
                <DropdownMenu.Item>가</DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Root>
          )}
        </Modal.Content>
      </Modal.Root>,
    );
    const role = kind === "Select" ? "listbox" : "menu";
    await user.click(
      kind === "Select" ? screen.getByRole("combobox") : screen.getByRole("button", { name: "고르기" }),
    );
    expect(screen.getByRole(role)).toBeTruthy();

    await user.click(screen.getByTestId("overlay"));
    expect(screen.queryByRole(role)).toBeNull();
    expect(screen.getByRole("dialog", { name: "창" })).toBeTruthy();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(onPointerDown).toHaveBeenCalledTimes(1);

    await user.click(screen.getByTestId("overlay"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("alertdialog는 바깥을 눌러도 닫히지 않고 취소 버튼이 포커스를 지키며, 직접 준 값이 이긴다", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const onMouseDown = vi.fn();
    const onDelete = vi.fn();
    const tree = (props?: { closeOnOverlayClick: boolean }) => (
      <Modal.Root defaultOpen onOpenChange={onOpenChange} {...props}>
        <Modal.Overlay data-testid="overlay" onMouseDown={onMouseDown} />
        <Modal.Content role="alertdialog">
          <Modal.Title>삭제할까요?</Modal.Title>
          <Modal.Description>되돌릴 수 없습니다.</Modal.Description>
          <Modal.Close autoFocus>취소</Modal.Close>
          <Modal.Close onClick={onDelete}>삭제</Modal.Close>
        </Modal.Content>
      </Modal.Root>
    );
    const { unmount } = render(tree());
    expect(screen.getByRole("alertdialog", { name: "삭제할까요?", description: "되돌릴 수 없습니다." })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "취소" }));
    await user.click(screen.getByTestId("overlay"));
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(onMouseDown).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "취소" }));
    await user.keyboard("{Enter}");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    unmount();

    const escaped = render(tree());
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(onDelete).not.toHaveBeenCalled();
    escaped.unmount();

    render(tree({ closeOnOverlayClick: true }));
    await user.click(screen.getByTestId("overlay"));
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("일반 창도 closeOnOverlayClick={false}면 남고, 안쪽 포커스를 빼앗지 않는다", async () => {
    const user = userEvent.setup();
    render(
      <Modal.Root defaultOpen closeOnOverlayClick={false}>
        <Modal.Overlay data-testid="overlay" />
        <Modal.Content aria-label="창">
          <input aria-label="이름" autoFocus />
        </Modal.Content>
      </Modal.Root>,
    );
    await user.click(screen.getByTestId("overlay"));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("textbox"));
  });

  it("닫히는 누름에서는 입력의 blur가 닫힘보다 먼저 온다", async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    render(
      <Modal.Root defaultOpen onOpenChange={(open) => calls.push(`open:${open}`)}>
        <Modal.Overlay data-testid="overlay" />
        <Modal.Content aria-label="창">
          <input aria-label="이름" autoFocus onBlur={(event) => calls.push(`blur:${event.target.value}`)} />
        </Modal.Content>
      </Modal.Root>,
    );
    await user.keyboard("가나");
    await user.click(screen.getByTestId("overlay"));
    expect(calls).toEqual(["blur:가나", "open:false"]);
  });

  it("DropdownMenu 항목에서 연 확인 창을 닫으면 메뉴 트리거로 돌아간다", async () => {
    const user = userEvent.setup();
    function Demo() {
      const [open, setOpen] = React.useState(false);
      return (
        <>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger>더보기</DropdownMenu.Trigger>
            <DropdownMenu.Content>
              <DropdownMenu.Item onClick={() => setOpen(true)}>삭제</DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Root>
          <Modal.Root open={open} onOpenChange={setOpen}>
            <Modal.Content role="alertdialog" aria-label="삭제할까요?">
              <Modal.Close autoFocus>취소</Modal.Close>
            </Modal.Content>
          </Modal.Root>
        </>
      );
    }
    render(<Demo />);
    await user.click(screen.getByRole("button", { name: "더보기" }));
    await user.click(screen.getByRole("menuitem", { name: "삭제" }));
    await user.click(screen.getByRole("button", { name: "취소" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "더보기" }));
  });

  it("닫히는 동안 배경을 또 눌러도 닫힘은 한 번만 알린다", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <Modal.Root defaultOpen onOpenChange={onOpenChange}>
        <Modal.Overlay data-testid="overlay" />
        <Modal.Content aria-label="창" style={{ animationDuration: "1s" }} />
      </Modal.Root>,
    );
    await user.dblClick(screen.getByTestId("overlay"));
    expect(screen.getByTestId("overlay").dataset.state).toBe("closed");
    expect(onOpenChange.mock.calls).toEqual([[false]]);
  });

  it("Field 안에서 열어도 안쪽 입력은 그 Field의 라벨·필수·오류를 물려받지 않는다", () => {
    render(
      <Field.Root required>
        <Field.Label>바깥</Field.Label>
        <Modal.Root defaultOpen>
          <Modal.Content aria-label="창">
            <TextField aria-label="안쪽" />
          </Modal.Content>
        </Modal.Root>
        <Field.ErrorMessage>바깥 오류</Field.ErrorMessage>
      </Field.Root>,
    );
    const input = screen.getByRole("textbox", { name: "안쪽" }) as HTMLInputElement;
    expect(input.labels).toHaveLength(0);
    expect(input.required).toBe(false);
    expect(input.getAttribute("aria-invalid")).not.toBe("true");
    expect(input.hasAttribute("aria-describedby")).toBe(false);
  });
});

describe("모달 스택", () => {
  const root = document.documentElement;
  const extra: HTMLElement[] = [];
  const sibling = (attribute: string) => {
    const element = document.body.appendChild(document.createElement("div"));
    element.setAttribute(attribute, "");
    extra.push(element);
    return element;
  };
  afterEach(() => {
    for (const element of extra.splice(0)) element.remove();
    root.removeAttribute("style");
  });
  const demo = (
    <Dialog.Root defaultOpen>
      <Dialog.Content aria-label="창">
        <input
          aria-label="검색"
          onKeyDown={(event) => {
            if (event.key === "Escape" && event.currentTarget.value) event.preventDefault();
          }}
        />
      </Dialog.Content>
    </Dialog.Root>
  );

  it("앱이 직접 건 inert는 닫은 뒤에도 남고, data-dds-inert-exempt를 단 노드는 막지 않는다", async () => {
    const user = userEvent.setup();
    const own = sibling("inert");
    const exempt = sibling("data-dds-inert-exempt");
    const plain = sibling("data-plain");
    render(demo);
    expect(own.hasAttribute("inert")).toBe(true);
    expect(exempt.hasAttribute("inert")).toBe(false);
    expect(plain.hasAttribute("inert")).toBe(true);

    await user.keyboard("{Escape}");
    expect(own.hasAttribute("inert")).toBe(true);
    expect(plain.hasAttribute("inert")).toBe(false);
  });

  it("html에 overflow가 있으면 body 대신 html을 잠그고, 한 축만 준 인라인 값도 되돌린다", async () => {
    const user = userEvent.setup();
    root.style.overflowY = "scroll";
    render(demo);
    expect(root.style.overflow).toBe("hidden");
    expect(document.body.style.overflow).toBe("");

    await user.keyboard("{Escape}");
    expect(root.style.overflow).not.toBe("hidden");
    expect(root.style.overflowY).toBe("scroll");
  });

  it("안쪽에서 이미 쓴 Escape로는 닫히지 않는다", async () => {
    const user = userEvent.setup();
    render(demo);
    const input = screen.getByRole("textbox");
    await user.type(input, "가{Escape}");
    expect(screen.getByRole("dialog")).toBeTruthy();
    await user.clear(input);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  // user-event는 조합 중 키를 만들지 못해 이벤트를 직접 보낸다.
  it.each([
    ["isComposing", { isComposing: true }],
    ["keyCode 229(Safari)", { keyCode: 229 }],
  ])("한글 조합을 취소하는 Escape(%s)로는 닫히지 않는다", (_name, init) => {
    render(demo);
    React.act(() => {
      screen
        .getByRole("textbox")
        .dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true, ...init }));
    });
    expect(screen.getByRole("dialog")).toBeTruthy();
  });
});
