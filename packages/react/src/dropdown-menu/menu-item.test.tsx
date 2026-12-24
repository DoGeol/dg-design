import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";

import { ContextMenu } from "../context-menu/ContextMenu";
import { DropdownMenu } from "./DropdownMenu";

type LinkProps = Partial<React.ComponentProps<typeof DropdownMenu.Item>> & { onLinkClick?: () => void };

/** 두 메뉴가 같은 MenuItem을 쓴다 — 같은 시나리오를 양쪽에서 돌린다. */
function DropdownExample({ onLinkClick, ...item }: LinkProps) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger>트리거</DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <DropdownMenu.Item>복사</DropdownMenu.Item>
        <DropdownMenu.Item {...item} asChild>
          <a href="#detail" id="mine" className="app-link" onClick={onLinkClick}>
            상세
          </a>
        </DropdownMenu.Item>
        <DropdownMenu.Item>삭제</DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
}

function ContextExample({ onLinkClick, ...item }: LinkProps) {
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild>
        <button type="button">트리거</button>
      </ContextMenu.Trigger>
      <ContextMenu.Content>
        <ContextMenu.Item>복사</ContextMenu.Item>
        <ContextMenu.Item {...item} asChild>
          <a href="#detail" id="mine" className="app-link" onClick={onLinkClick}>
            상세
          </a>
        </ContextMenu.Item>
        <ContextMenu.Item>삭제</ContextMenu.Item>
      </ContextMenu.Content>
    </ContextMenu.Root>
  );
}

const trigger = () => screen.getByRole("button", { name: "트리거" });
const link = () => screen.getByRole("menuitem", { name: "상세" });

describe.each([
  ["DropdownMenu", DropdownExample, "[MouseLeft]"],
  ["ContextMenu", ContextExample, "[MouseRight]"],
] as const)("%s.Item asChild", (_, Example, openKeys) => {
  async function openMenu(props: LinkProps = {}) {
    const user = userEvent.setup();
    // 링크의 기본 동작(이동)이 남았는지는 메뉴 처리가 끝난 뒤의 defaultPrevented로 본다.
    const clicks: MouseEvent[] = [];
    const record = (event: MouseEvent) => clicks.push(event);
    window.addEventListener("click", record);
    render(<Example {...props} />);
    await user.pointer({ keys: openKeys, target: trigger() });
    clicks.length = 0;
    return { user, clicks };
  }

  it("자식 링크 하나가 항목이 되고 자식의 props와 ref가 남는다", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const ref = React.createRef<HTMLButtonElement>();
    await openMenu({ ref } as LinkProps);
    expect(link().tagName).toBe("A");
    expect(link().closest("button")).toBeNull();
    expect(link().getAttribute("href")).toBe("#detail");
    expect(link().id).toBe("mine");
    expect(link().classList.contains("app-link")).toBe(true);
    expect(link().classList.contains("dds-dropdown-menu__item")).toBe(true);
    expect(link().tabIndex).toBe(-1);
    expect(link().hasAttribute("type")).toBe(false);
    expect(ref.current).toBe(link());
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it.each([
    ["Enter", "{Enter}"],
    ["Space", " "],
  ])("화살표로 가서 %s를 누르면 버튼 항목처럼 선택·닫힘·포커스 복귀가 일어나고 이동을 막지 않는다", async (_key, keys) => {
    const onSelect = vi.fn();
    const onLinkClick = vi.fn();
    const { user, clicks } = await openMenu({ onSelect, onLinkClick });
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(link());

    await user.keyboard(keys);
    expect(onLinkClick).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(clicks.map((event) => event.defaultPrevented)).toEqual([false]);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it("Space를 다른 곳에서 누르고 항목 위에서 떼면 선택하지 않는다", async () => {
    const onSelect = vi.fn();
    const { user } = await openMenu({ onSelect });
    await user.keyboard("{ArrowDown}");
    // 앱이 Space keydown에 메뉴를 연 경우 — 항목은 keyup만 받는다.
    link().dispatchEvent(new KeyboardEvent("keyup", { key: " ", bubbles: true }));
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByRole("menu")).toBeTruthy();
  });

  it("Ctrl 클릭의 기본 동작(새 탭)을 막지 않고 메뉴를 닫는다", async () => {
    const { user, clicks } = await openMenu();
    await user.keyboard("{Control>}");
    await user.click(link());
    expect(clicks.map((event) => [event.ctrlKey, event.defaultPrevented])).toEqual([[true, false]]);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("비활성이면 이동·선택·자식 onClick이 모두 멈추고 화살표가 건너뛴다", async () => {
    const onSelect = vi.fn();
    const onLinkClick = vi.fn();
    const { user } = await openMenu({ disabled: true, onSelect, onLinkClick });
    expect(link().getAttribute("aria-disabled")).toBe("true");
    expect(link().hasAttribute("disabled")).toBe(false);

    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "삭제" }));

    // 이벤트를 캡처 단계에서 멈춰 window까지 오지 않는다 — 돌려준 값으로 기본 동작이 막혔는지 본다.
    const fire = (type: string, button: number) =>
      link().dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button }));
    expect(fire("click", 0)).toBe(false);
    expect(fire("auxclick", 1)).toBe(false);
    expect(onLinkClick).not.toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByRole("menu")).toBeTruthy();
  });
});

describe.each([
  ["DropdownMenu", DropdownMenu, "[MouseLeft]"],
  ["ContextMenu", ContextMenu, "[MouseRight]"],
] as const)("%s 닫히는 동안", (_, Menu, openKeys) => {
  it("두 번째 누름을 버리고 포커스를 트리거에 남긴다", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onClickCapture = vi.fn();
    render(
      <Menu.Root>
        <Menu.Trigger asChild>
          <button type="button">트리거</button>
        </Menu.Trigger>
        <Menu.Content style={{ animationDuration: "150ms" }} onClickCapture={onClickCapture}>
          <Menu.Item onSelect={onSelect}>삭제</Menu.Item>
        </Menu.Content>
      </Menu.Root>,
    );
    trigger().focus();
    await user.pointer([{ target: trigger() }, { keys: openKeys }]);
    await user.dblClick(screen.getByRole("menuitem", { name: "삭제" }));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onClickCapture).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(trigger());
  });
});
