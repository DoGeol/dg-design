import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ContextMenu } from "../context-menu/ContextMenu";
import { Dialog } from "../dialog/Dialog";
import { HoverCard } from "../hover-card/HoverCard";
import { Popover } from "../popover/Popover";
import { Select } from "../select/Select";
import { Sheet } from "../sheet/Sheet";
import { Tooltip } from "../tooltip/Tooltip";

const themeOf = (element: HTMLElement) => element.closest("body > div")?.getAttribute("data-dds-theme");

describe("portal이 이어받는 것", () => {
  it.each([
    [
      "Tooltip",
      <Tooltip.Root defaultOpen>
        <Tooltip.Trigger>트리거</Tooltip.Trigger>
        <Tooltip.Content>내용</Tooltip.Content>
      </Tooltip.Root>,
    ],
    [
      "HoverCard",
      <HoverCard.Root defaultOpen>
        <HoverCard.Trigger href="#a">트리거</HoverCard.Trigger>
        <HoverCard.Content>내용</HoverCard.Content>
      </HoverCard.Root>,
    ],
    [
      "ContextMenu",
      <ContextMenu.Root defaultOpen>
        <ContextMenu.Trigger>트리거</ContextMenu.Trigger>
        <ContextMenu.Content>
          <ContextMenu.Item>내용</ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Root>,
    ],
  ])("%s는 처음부터 열려 있어도 트리거 구역의 테마를 따른다", (_name, ui) => {
    render(
      <main>
        <div data-dds-theme="dark">{ui}</div>
      </main>,
    );
    expect(themeOf(screen.getByText("내용"))).toBe("dark");
  });
});

it("ContextMenu 안에서 연 Popover를 눌러도 메뉴가 닫히지 않는다", async () => {
  const onOpenChange = vi.fn();
  render(
    <ContextMenu.Root defaultOpen onOpenChange={onOpenChange}>
      <ContextMenu.Trigger>영역</ContextMenu.Trigger>
      <ContextMenu.Content>
        <ContextMenu.Item>복사</ContextMenu.Item>
        <Popover.Root defaultOpen>
          <Popover.Trigger>더 보기</Popover.Trigger>
          <Popover.Content>
            <p>안쪽 글</p>
          </Popover.Content>
        </Popover.Root>
      </ContextMenu.Content>
    </ContextMenu.Root>,
  );
  await userEvent.click(await screen.findByText("안쪽 글"));
  expect(onOpenChange).not.toHaveBeenCalled();
  await userEvent.click(document.body);
  expect(onOpenChange).toHaveBeenCalledWith(false);
});

it("Safari처럼 트리거를 품은 스크롤 영역이 포커스를 가져도 닫으면 트리거로 돌아간다", async () => {
  render(
    <section tabIndex={0} aria-label="스크롤" onMouseDown={(event) => event.preventDefault()}>
      <Dialog.Root>
        <Dialog.Trigger>열기</Dialog.Trigger>
        <Dialog.Content aria-label="창">
          <Dialog.Close>닫기</Dialog.Close>
        </Dialog.Content>
      </Dialog.Root>
    </section>,
  );
  screen.getByRole("region", { name: "스크롤" }).focus();
  await userEvent.click(screen.getByText("열기"));
  await userEvent.click(await screen.findByRole("button", { name: "닫기" }));
  expect(document.activeElement).toBe(screen.getByText("열기"));
});

it("모달 안에서 또 연 모달은 내용이 마운트될 때 이미 inert 밖이라 autoFocus가 듣는다", async () => {
  const user = userEvent.setup();
  let blocked: Element | null | undefined;
  render(
    <Dialog.Root defaultOpen>
      <Dialog.Content aria-label="바깥">
        <Dialog.Root>
          <Dialog.Trigger>안쪽 열기</Dialog.Trigger>
          <Dialog.Content aria-label="안쪽">
            {/* jsdom은 inert인 요소에도 포커스를 줘서 그 순간의 조상을 본다. */}
            <input aria-label="이름" autoFocus onFocus={(event) => (blocked = event.target.closest("[inert]"))} />
          </Dialog.Content>
        </Dialog.Root>
      </Dialog.Content>
    </Dialog.Root>,
  );
  await user.click(screen.getByText("안쪽 열기"));
  expect(document.activeElement).toBe(screen.getByRole("textbox"));
  expect(blocked).toBeNull();
});

// jsdom에는 전체 화면·showModal·:modal이 없어 브라우저가 알려 주는 값만 흉내 낸다. 실제로 보이고 눌리는지는
// overlay-container.spec.ts가 본다.
describe("최상위 레이어 안에서 연 오버레이", () => {
  const setFullscreen = (element: Element | null) => {
    Object.defineProperty(document, "fullscreenElement", { configurable: true, get: () => element });
    React.act(() => void document.dispatchEvent(new Event("fullscreenchange")));
  };
  const { matches } = Element.prototype;
  const stubModal = () =>
    vi.spyOn(Element.prototype, "matches").mockImplementation(function (this: Element, selector: string) {
      return selector === ":modal" ? this.hasAttribute("data-modal") : matches.call(this, selector);
    });
  afterEach(() => {
    vi.restoreAllMocks();
    delete (document as { fullscreenElement?: unknown }).fullscreenElement;
  });
  const hostOf = (text: string) => screen.getByText(text).closest("[data-state]")!.parentElement!.parentElement;

  const app = (
    <main>
      <p>앱 머리글</p>
      <section aria-label="편집기" data-dds-theme="dark">
        <Popover.Root>
          <Popover.Trigger>더 보기</Popover.Trigger>
          <Popover.Content>
            <button type="button">안쪽</button>
            <Dialog.Root>
              <Dialog.Trigger>창 열기</Dialog.Trigger>
              <Dialog.Content aria-label="창">
                <p>창 내용</p>
              </Dialog.Content>
            </Dialog.Root>
          </Popover.Content>
        </Popover.Root>
      </section>
    </main>
  );

  it("전체 화면이면 그 요소 안에 붙고, 겹친 모달은 자기 조상은 두고 형제만 막는다", async () => {
    const user = userEvent.setup();
    render(app);
    const editor = screen.getByRole("region", { name: "편집기" });
    setFullscreen(editor);
    await user.click(screen.getByText("더 보기"));
    expect(hostOf("안쪽")).toBe(editor);
    // 이미 그 구역 안이라 테마를 또 적지 않는다.
    expect(editor.querySelectorAll("[data-dds-theme]")).toHaveLength(0);

    await user.click(screen.getByText("창 열기"));
    expect(hostOf("창 내용")).toBe(editor);
    expect(screen.getByText("창 내용").closest("[inert]")).toBeNull();
    expect(screen.getByText("안쪽").closest("[inert]")).not.toBeNull();
    expect(screen.getByText("더 보기").closest("[inert]")).not.toBeNull();
    expect(screen.getByText("앱 머리글").closest("[inert]")).not.toBeNull();

    await user.keyboard("{Escape}");
    expect(document.querySelectorAll("[inert]")).toHaveLength(0);
    expect(screen.getByText("안쪽")).toBeTruthy();
  });

  it("연 채로 전체 화면을 켜고 끄면 포커스를 지킨 채 따라 옮긴다", async () => {
    const user = userEvent.setup();
    render(app);
    const editor = screen.getByRole("region", { name: "편집기" });
    await user.click(screen.getByText("더 보기"));
    const inner = screen.getByText("안쪽");
    inner.focus();
    expect(hostOf("안쪽")).toBe(document.body);
    expect(themeOf(inner)).toBe("dark");

    setFullscreen(editor);
    expect(hostOf("안쪽")).toBe(editor);
    expect(document.activeElement).toBe(inner);
    setFullscreen(null);
    expect(hostOf("안쪽")).toBe(document.body);
    expect(themeOf(inner)).toBe("dark");
    expect(document.activeElement).toBe(inner);
  });

  it("모달 내용이나 문서 전체가 전체 화면이 되면 모달은 그 자리에 있다", async () => {
    render(
      <Dialog.Root defaultOpen>
        <Dialog.Content aria-label="창">
          <p>창 내용</p>
        </Dialog.Content>
      </Dialog.Root>,
    );
    setFullscreen(screen.getByText("창 내용"));
    expect(hostOf("창 내용")).toBe(document.body);
    setFullscreen(document.documentElement);
    expect(hostOf("창 내용")).toBe(document.body);
  });

  it("showModal한 dialog 안에서는 그 안에 붙고 Escape는 패널만 닫는다. show()한 dialog는 body 그대로다", async () => {
    stubModal();
    const user = userEvent.setup();
    const tree = (props?: object) => (
      <dialog open {...props}>
        <Popover.Root>
          <Popover.Trigger>더 보기</Popover.Trigger>
          <Popover.Content>안쪽</Popover.Content>
        </Popover.Root>
      </dialog>
    );
    const plain = render(tree());
    await user.click(screen.getByText("더 보기"));
    expect(screen.getByText("안쪽").closest("dialog")).toBeNull();
    plain.unmount();

    render(tree({ "data-modal": "" }));
    await user.click(screen.getByText("더 보기"));
    expect(screen.getByText("안쪽").closest("dialog")).not.toBeNull();
    // 막지 않으면 브라우저가 같은 키로 감싼 dialog까지 닫는다.
    const escape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    React.act(() => void document.activeElement!.dispatchEvent(escape));
    expect(escape.defaultPrevented).toBe(true);
    expect(screen.queryByText("안쪽")).toBeNull();
  });

  it("코드로 연 Sheet도 맨 위 dialog 안에 붙고, 그 dialog가 먼저 닫히면 body로 나온다", () => {
    stubModal();
    render(
      <>
        <dialog open data-modal="" />
        <Sheet.Root defaultOpen>
          <Sheet.Content aria-label="패널">
            <p>패널 내용</p>
          </Sheet.Content>
        </Sheet.Root>
      </>,
    );
    const native = document.querySelector("dialog")!;
    expect(hostOf("패널 내용")).toBe(native);
    native.removeAttribute("open");
    React.act(() => void native.dispatchEvent(new Event("close")));
    expect(hostOf("패널 내용")).toBe(document.body);
    expect(native.closest("[inert]")).not.toBeNull();
  });

  it("겹친 창 안의 영역이 전체 화면이 돼도 아래 창은 끌려 들어가지 않고, 끈 뒤에도 겹친 순서가 같다", async () => {
    const user = userEvent.setup();
    render(
      <Dialog.Root defaultOpen>
        <Dialog.Content aria-label="아래">
          <p>아래 내용</p>
          <Dialog.Root>
            <Dialog.Trigger>위 열기</Dialog.Trigger>
            <Dialog.Content aria-label="위">
              <div data-testid="player">
                <button type="button">재생</button>
              </div>
            </Dialog.Content>
          </Dialog.Root>
        </Dialog.Content>
      </Dialog.Root>,
    );
    await user.click(screen.getByText("위 열기"));
    screen.getByText("재생").focus();
    const order = () => Array.from(document.querySelectorAll("[role=dialog]"), (el) => el.getAttribute("aria-label"));

    setFullscreen(screen.getByTestId("player"));
    expect(screen.getByTestId("player").children).toHaveLength(1);
    setFullscreen(null);
    expect(order()).toEqual(["아래", "위"]);
    expect(document.activeElement).toBe(screen.getByText("재생"));
  });

  it("감싼 dialog가 close 없이 언마운트되면 모달은 body로 나와 포커스와 배경 막기를 잇는다", async () => {
    stubModal();
    const tree = (editing: boolean) => (
      <>
        <main>본문</main>
        {editing && <dialog open data-modal="" />}
        <Dialog.Root defaultOpen>
          <Dialog.Content aria-label="확인">
            <button type="button">지우기</button>
          </Dialog.Content>
        </Dialog.Root>
      </>
    );
    const { rerender } = render(tree(true));
    const button = screen.getByText("지우기");
    expect(button.closest("dialog")).not.toBeNull();
    button.focus();
    rerender(tree(false));
    await waitFor(() => expect(button.isConnected).toBe(true));
    expect(hostOf("지우기")).toBe(document.body);
    expect(document.activeElement).toBe(button);
    expect(button.closest("[inert]")).toBeNull();
    expect(screen.getByText("본문").closest("[inert]")).not.toBeNull();
  });

  it("모달은 전체 화면 구역 안에 붙어도 구역이 아니라 문서 테마를 따른다", async () => {
    const user = userEvent.setup();
    render(app);
    const editor = screen.getByRole("region", { name: "편집기" });
    setFullscreen(editor);
    await user.click(screen.getByText("더 보기"));
    await user.click(screen.getByText("창 열기"));
    const theme = () => screen.getByText("창 내용").closest("[data-dds-theme]")?.getAttribute("data-dds-theme");
    expect(theme()).toBe("light");
    setFullscreen(null);
    expect(theme()).toBeUndefined();
  });

  it("Sheet로 띄운 Select는 감싼 dialog가 먼저 닫히면 body로 나오고, 비모달 패널은 그 안에 남는다", async () => {
    stubModal();
    const user = userEvent.setup();
    render(
      <>
        <dialog open data-modal="">
          <Select.Root presentation="sheet">
            <Select.Trigger aria-label="상태" />
            <Select.Content>
              <Select.Option value="a">완료</Select.Option>
            </Select.Content>
          </Select.Root>
          <Popover.Root>
            <Popover.Trigger>더 보기</Popover.Trigger>
            <Popover.Content>안쪽</Popover.Content>
          </Popover.Root>
        </dialog>
        <dialog open data-testid="other" />
      </>,
    );
    const native = document.querySelector("dialog")!;
    const close = (dialog: Element) => {
      dialog.removeAttribute("open");
      React.act(() => void dialog.dispatchEvent(new Event("close")));
    };
    await user.click(screen.getByRole("combobox"));
    const list = screen.getByRole("listbox");
    close(screen.getByTestId("other"));
    expect(native.contains(list)).toBe(true);
    close(native);
    expect(native.contains(list)).toBe(false);
    expect(native.closest("[inert]")).not.toBeNull();
    await user.keyboard("{Escape}");
    expect(document.querySelectorAll("[inert]")).toHaveLength(0);

    native.setAttribute("open", "");
    await user.click(screen.getByText("더 보기"));
    close(native);
    // 꺼내면 트리거가 사라진 패널이 화면 구석에 뜬다.
    expect(native.contains(screen.getByText("안쪽"))).toBe(true);
  });
});
