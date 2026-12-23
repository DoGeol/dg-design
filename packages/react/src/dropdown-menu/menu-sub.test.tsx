import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ContextMenu } from "../context-menu/ContextMenu";
import { DropdownMenu } from "./DropdownMenu";

interface DemoProps {
  onSelect?: () => void;
  onOpenChange?: (open: boolean) => void;
  subContentProps?: React.ComponentProps<typeof DropdownMenu.SubContent>;
  subTriggerProps?: Partial<React.ComponentProps<typeof DropdownMenu.SubTrigger>>;
  /** 하위 메뉴 항목이 늦게 온다. */
  pending?: boolean;
}

/** 두 메뉴가 같은 부품을 쓰지만 Root·Content와 Sub 래퍼는 따로라 같은 검사를 둘 다 통과해야 한다. */
function makeDemo(Menu: typeof DropdownMenu | typeof ContextMenu) {
  return function Demo({ onSelect, onOpenChange, subContentProps, subTriggerProps, pending }: DemoProps) {
    return (
      <>
        <Menu.Root onOpenChange={onOpenChange}>
          <Menu.Trigger asChild>
            <button type="button">메뉴</button>
          </Menu.Trigger>
          <Menu.Content>
            <Menu.Item>이름 바꾸기</Menu.Item>
            <Menu.Sub>
              <Menu.SubTrigger {...subTriggerProps}>이동</Menu.SubTrigger>
              <Menu.SubContent {...subContentProps}>
                {pending ? (
                  <Menu.Item disabled>불러오는 중</Menu.Item>
                ) : (
                  <>
                    <Menu.Item onSelect={onSelect}>연재 1</Menu.Item>
                    <Menu.CheckboxItem>즐겨찾기</Menu.CheckboxItem>
                    <Menu.Sub>
                      <Menu.SubTrigger>더 보기</Menu.SubTrigger>
                      <Menu.SubContent>
                        <Menu.Item onSelect={onSelect}>연재 9</Menu.Item>
                      </Menu.SubContent>
                    </Menu.Sub>
                  </>
                )}
              </Menu.SubContent>
            </Menu.Sub>
            <Menu.Sub>
              <Menu.SubTrigger>공유</Menu.SubTrigger>
              <Menu.SubContent>
                <Menu.Item>링크 복사</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.Content>
        </Menu.Root>
        <button type="button">다음</button>
      </>
    );
  };
}

const item = (name: string) => screen.getByRole("menuitem", { name });
const submenu = (name: string) => screen.queryByRole("menu", { name });
const focused = (name: string) => expect(document.activeElement).toBe(item(name));

const variants: [string, typeof DropdownMenu | typeof ContextMenu, (user: UserEvent) => Promise<void>][] = [
  ["DropdownMenu", DropdownMenu, (user) => user.click(screen.getByRole("button", { name: "메뉴" }))],
  [
    "ContextMenu",
    ContextMenu,
    (user) => user.pointer({ keys: "[MouseRight]", target: screen.getByRole("button", { name: "메뉴" }) }),
  ],
];

afterEach(() => vi.useRealTimers());

describe.each(variants)("%s 하위 메뉴", (_name, Menu, open) => {
  const Demo = makeDemo(Menu);

  async function setup(props?: DemoProps) {
    const user = userEvent.setup();
    const view = render(<Demo {...props} />);
    await open(user);
    return { user, view };
  }

  it("→로 열어 첫 항목에 들어가고, 부모 메뉴는 그 키에 반응하지 않는다", async () => {
    const { user } = await setup();
    await user.keyboard("{ArrowDown}");
    focused("이동");
    expect(item("이동").getAttribute("aria-haspopup")).toBe("menu");
    expect(item("이동").getAttribute("aria-expanded")).toBe("false");
    expect(item("이동").hasAttribute("aria-controls")).toBe(false);

    await user.keyboard("{ArrowRight}");
    focused("연재 1");
    expect(item("이동").getAttribute("aria-expanded")).toBe("true");
    expect(item("이동").getAttribute("aria-controls")).toBe(submenu("이동")?.id);

    await user.keyboard("{ArrowUp}");
    focused("더 보기");
    await user.keyboard("{Home}");
    focused("연재 1");
  });

  it.each(["{Enter}", " "])("%s로도 열어 첫 항목에 들어간다", async (key) => {
    const { user } = await setup();
    await user.keyboard(`{ArrowDown}${key}`);
    focused("연재 1");
  });

  it.each(["{ArrowLeft}", "{Escape}"])("%s는 그 단계만 닫고 SubTrigger로 돌아간다 — 3단에서도", async (key) => {
    const { user } = await setup();
    await user.keyboard("{ArrowDown}{ArrowRight}{End}{ArrowRight}");
    focused("연재 9");

    await user.keyboard(key);
    expect(submenu("더 보기")).toBeNull();
    focused("더 보기");
    await user.keyboard(key);
    expect(submenu("이동")).toBeNull();
    focused("이동");
    expect(screen.getAllByRole("menu")).toHaveLength(1);
  });

  it("하위 항목을 고르면 onSelect가 한 번 불리고 전부 닫히며 맨 바깥 트리거로 돌아간다", async () => {
    const onSelect = vi.fn();
    const onOpenChange = vi.fn();
    const { user } = await setup({ onSelect, onOpenChange });
    await user.keyboard("{ArrowDown}{ArrowRight}{End}{ArrowRight}{Enter}");
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "메뉴" }));
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  it("Tab은 전부 닫고 트리거 다음 요소로 간다", async () => {
    const { user } = await setup();
    await user.keyboard("{ArrowDown}{ArrowRight}{End}{ArrowRight}");
    await user.tab();
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "다음" }));
  });

  it("형제 SubTrigger를 열면 앞의 하위 메뉴가 닫히고, 바깥을 누르면 전부 닫힌다", async () => {
    const { user } = await setup();
    await user.click(item("이동"));
    focused("연재 1");
    await user.click(item("공유"));
    expect(submenu("이동")).toBeNull();
    focused("링크 복사");

    await user.click(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("부모의 다른 항목으로 키보드가 가면 바로 닫힌다", async () => {
    const { user } = await setup();
    await user.hover(item("이동"));
    await waitFor(() => expect(submenu("이동")).not.toBeNull());
    focused("이동");
    await user.keyboard("{ArrowDown}");
    expect(submenu("이동")).toBeNull();
    focused("공유");
  });

  it("체크 항목은 아무것도 닫지 않고, 메뉴를 닫았다 열면 하위 메뉴는 닫혀 있다", async () => {
    const { user } = await setup();
    await user.click(item("이동"));
    await user.click(screen.getByRole("menuitemcheckbox", { name: "즐겨찾기" }));
    expect(screen.getAllByRole("menu")).toHaveLength(2);

    await user.click(document.body);
    await open(user);
    expect(screen.getAllByRole("menu")).toHaveLength(1);
    expect(item("이동").getAttribute("aria-expanded")).toBe("false");
  });

  it("퇴장하는 동안 다시 열어도 하위 메뉴는 닫혀 있다", async () => {
    // 첫 항목이 SubTrigger면 열릴 때의 포커스가 하위 메뉴를 닫아 주지 않는다.
    const user = userEvent.setup();
    render(
      <Menu.Root>
        <Menu.Trigger asChild>
          <button type="button">메뉴</button>
        </Menu.Trigger>
        <Menu.Content style={{ animationDuration: "10s" }}>
          <Menu.Sub>
            <Menu.SubTrigger>이동</Menu.SubTrigger>
            <Menu.SubContent>
              <Menu.Item>연재 1</Menu.Item>
            </Menu.SubContent>
          </Menu.Sub>
        </Menu.Content>
      </Menu.Root>,
    );
    await open(user);
    await user.keyboard("{Enter}{Enter}");
    expect(item("이동").closest('[role="menu"]')?.getAttribute("data-state")).toBe("closed");
    await open(user);
    expect(item("이동").getAttribute("aria-expanded")).toBe("false");
    focused("이동");
  });

  it("고를 항목이 없으면 포커스는 SubTrigger에 남고, 항목이 온 뒤 →로 들어간다", async () => {
    const { user, view } = await setup({ pending: true });
    await user.keyboard("{ArrowDown}{ArrowRight}");
    expect(submenu("이동")).not.toBeNull();
    focused("이동");
    view.rerender(<Demo />);
    focused("이동");
    await user.keyboard("{ArrowRight}");
    focused("연재 1");
  });

  it("소비자의 ref·id·이름·핸들러를 지킨다", async () => {
    const triggerRef = React.createRef<HTMLButtonElement>();
    const contentRef = React.createRef<HTMLDivElement>();
    const onTriggerKeyDown = vi.fn();
    const onContentKeyDown = vi.fn();
    const { user } = await setup({
      subTriggerProps: { ref: triggerRef, id: "move", className: "mine", onKeyDown: onTriggerKeyDown },
      subContentProps: { ref: contentRef, id: "move-list", "aria-label": "옮길 곳", onKeyDown: onContentKeyDown },
    });
    await user.keyboard("{ArrowDown}{ArrowRight}{ArrowDown}");
    expect(triggerRef.current).toBe(item("이동"));
    expect(triggerRef.current?.id).toBe("move");
    expect(triggerRef.current?.classList.contains("mine")).toBe(true);
    expect(triggerRef.current?.getAttribute("aria-controls")).toBe("move-list");
    expect(contentRef.current).toBe(submenu("옮길 곳"));
    expect(onTriggerKeyDown).toHaveBeenCalledTimes(1);
    expect(onContentKeyDown).toHaveBeenCalledTimes(1);
  });

  it("비활성 SubTrigger는 키보드가 건너뛰고 클릭·hover로 열리지 않는다", async () => {
    const { user } = await setup({ subTriggerProps: { disabled: true } });
    await user.keyboard("{ArrowDown}");
    focused("공유");
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const timed = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await timed.hover(item("이동"));
    await timed.click(item("이동"));
    act(() => void vi.advanceTimersByTime(1000));
    expect(submenu("이동")).toBeNull();
  });

  it("RTL에서는 ←로 들어가 →로 나오고 방향을 이어받는다", async () => {
    // jsdom은 direction을 상속하지 않아 항목에 직접 준다. 조상의 dir은 submenu.spec.ts가 본다.
    const { user } = await setup({ subTriggerProps: { style: { direction: "rtl" } } });
    await user.keyboard("{ArrowDown}{ArrowRight}");
    expect(submenu("이동")).toBeNull();
    await user.keyboard("{ArrowLeft}");
    focused("연재 1");
    expect(submenu("이동")?.dir).toBe("rtl");
    await user.keyboard("{ArrowRight}");
    expect(submenu("이동")).toBeNull();
    focused("이동");
  });

  it("터치는 탭으로 열고 다시 탭해 닫는다. 터치한 뒤 키보드 Enter는 닫지 않고 안으로 들어간다", async () => {
    const { user, view } = await setup();
    const tap = () => user.pointer({ keys: "[TouchA]", target: item("이동") });
    await tap();
    focused("연재 1");
    await tap();
    expect(submenu("이동")).toBeNull();
    focused("이동");

    view.rerender(<Demo pending />);
    await tap();
    focused("이동");
    view.rerender(<Demo />);
    await user.keyboard("{Enter}");
    focused("연재 1");
  });

  describe("포인터 지연", () => {
    async function timedSetup() {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<Demo />);
      await open(user);
      return { user, pass: (ms: number) => act(() => void vi.advanceTimersByTime(ms)) };
    }

    it("200ms 머물면 열리되 포커스는 SubTrigger에 두고, 클릭하면 닫히지 않고 첫 항목으로 간다", async () => {
      const { user, pass } = await timedSetup();
      await user.hover(item("이동"));
      pass(100);
      expect(submenu("이동")).toBeNull();
      pass(110);
      expect(submenu("이동")).not.toBeNull();
      focused("이동");
      await user.click(item("이동"));
      expect(submenu("이동")).not.toBeNull();
      focused("연재 1");
      // 들어간 뒤 포인터가 SubTrigger로 돌아와도 포커스를 빼 가지 않는다.
      await user.unhover(item("이동"));
      await user.hover(item("이동"));
      pass(1000);
      focused("연재 1");
    });

    it("부모 항목 위를 지나 300ms 안에 들어가면 유지되고, 다른 항목에 머물면 닫힌다", async () => {
      const { user, pass } = await timedSetup();
      await user.click(item("이동"));
      await user.hover(item("공유"));
      pass(150);
      await user.hover(item("이름 바꾸기"));
      pass(200);
      await user.hover(item("연재 1"));
      pass(1000);
      expect(submenu("이동")).not.toBeNull();

      await user.hover(item("이름 바꾸기"));
      pass(200);
      expect(submenu("이동")).not.toBeNull();
      pass(110);
      expect(submenu("이동")).toBeNull();
      focused("이동");
    });

    it("하위 메뉴에서 빈 곳으로 나가면 닫지 않는다", async () => {
      const { user, pass } = await timedSetup();
      await user.click(item("이동"));
      await user.hover(item("연재 1"));
      await user.hover(document.body);
      pass(1000);
      expect(submenu("이동")).not.toBeNull();
    });

    it("키로 여닫으면 기다리던 예약이 뒤집지 않는다", async () => {
      const { user, pass } = await timedSetup();
      await user.hover(item("이동"));
      pass(100);
      await user.keyboard("{ArrowDown}{ArrowRight}{Escape}");
      pass(1000);
      expect(submenu("이동")).toBeNull();

      await user.hover(item("이름 바꾸기"));
      await user.keyboard("{ArrowRight}");
      pass(1000);
      focused("연재 1");

      // 열린 채 SubTrigger로 돌아온 포인터의 예약도, 닫기 예약 중에 들어간 것도 같다.
      await user.hover(item("이동"));
      pass(100);
      await user.keyboard("{Escape}");
      pass(1000);
      expect(submenu("이동")).toBeNull();
      await user.unhover(item("이동"));
      await user.hover(item("이동"));
      pass(300);
      await user.unhover(item("이동"));
      await user.keyboard("{Enter}");
      pass(1000);
      focused("연재 1");
    });
  });
});

it("서버에서 닫힌 상태로 그린다", () => {
  const Demo = makeDemo(DropdownMenu);
  expect(renderToString(<Demo />)).toContain("메뉴");
});

it("Sub 밖의 SubTrigger는 알려 준다", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect(() => render(<DropdownMenu.SubTrigger>이동</DropdownMenu.SubTrigger>)).toThrow("Sub 안에서만");
  vi.restoreAllMocks();
});
