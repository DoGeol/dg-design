import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";

import { Dialog } from "../dialog/Dialog";
import { TrashIcon } from "../icon/trash-icon";
import { Popover } from "../popover/Popover";
import { DropdownMenu } from "./DropdownMenu";

function Basic(
  props: React.ComponentProps<typeof DropdownMenu.Root> & { onSelect?: () => void } = {},
) {
  const { onSelect, ...rootProps } = props;
  return (
    <DropdownMenu.Root {...rootProps}>
      <DropdownMenu.Trigger>메뉴</DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <DropdownMenu.Label>작업</DropdownMenu.Label>
        <DropdownMenu.Item onSelect={onSelect}>복사</DropdownMenu.Item>
        <DropdownMenu.Item disabled>붙여넣기</DropdownMenu.Item>
        <DropdownMenu.Separator />
        <DropdownMenu.Item>삭제</DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
}

const items = () => screen.getAllByRole("menuitem");

describe("DropdownMenu 상태", () => {
  it("uncontrolled: 트리거 클릭으로 열리고 재클릭으로 닫힌다", async () => {
    const user = userEvent.setup();
    render(<Basic />);
    const trigger = screen.getByRole("button", { name: "메뉴" });

    expect(screen.queryByRole("menu")).toBeNull();
    await user.click(trigger);
    expect(screen.getByRole("menu")).toBeTruthy();

    await user.click(trigger);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("controlled: open prop이 진실이고 onOpenChange만 통지한다", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const { rerender } = render(<Basic open={false} onOpenChange={onOpenChange} />);

    await user.click(screen.getByRole("button", { name: "메뉴" }));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.queryByRole("menu")).toBeNull();

    rerender(<Basic open onOpenChange={onOpenChange} />);
    expect(screen.getByRole("menu")).toBeTruthy();
  });

  it("ESC로 닫히고 트리거로 포커스가 돌아간다", async () => {
    const user = userEvent.setup();
    render(<Basic />);
    const trigger = screen.getByRole("button", { name: "메뉴" });

    await user.click(trigger);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("바깥 클릭으로 닫힌다", async () => {
    const user = userEvent.setup();
    render(<Basic defaultOpen />);

    await user.click(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("다른 메뉴가 열리면 먼저 열린 메뉴가 닫힌다", async () => {
    const user = userEvent.setup();
    render(
      <>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger>첫째</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Item>가</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger>둘째</DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Item>나</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </>,
    );

    await user.click(screen.getByRole("button", { name: "첫째" }));
    expect(screen.getByRole("menu", { name: "첫째" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "둘째" }));
    expect(screen.getByRole("menu", { name: "둘째" })).toBeTruthy();
    expect(screen.queryByRole("menu", { name: "첫째" })).toBeNull();
  });
});

describe("DropdownMenu roving tabindex", () => {
  it("열리면 첫 항목이 포커스와 tabIndex 0을 갖는다", async () => {
    const user = userEvent.setup();
    render(<Basic />);
    await user.click(screen.getByRole("button", { name: "메뉴" }));

    const first = screen.getByRole("menuitem", { name: "복사" });
    expect(document.activeElement).toBe(first);
    expect(first.tabIndex).toBe(0);
  });

  it("트리거에서 ArrowDown은 첫 항목, ArrowUp은 마지막 항목으로 연다", async () => {
    // APG menu button 표준. onOpenFocus가 방향을 인자로 못 받아 ref 신호로 전달한다.
    const user = userEvent.setup();
    const { unmount } = render(<Basic />);

    screen.getByRole("button", { name: "메뉴" }).focus();
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "복사" }));

    unmount();
    render(<Basic />);
    screen.getByRole("button", { name: "메뉴" }).focus();
    await user.keyboard("{ArrowUp}");
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "삭제" }));
  });

  it("화살표가 순환하고 disabled 항목을 건너뛴다", async () => {
    const user = userEvent.setup();
    render(<Basic defaultOpen />);

    // disabled인 "붙여넣기"는 목록에서 빠져 복사 ↔ 삭제 두 개만 순환한다.
    expect(items().map((item) => item.textContent)).toEqual(["복사", "붙여넣기", "삭제"]);

    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "삭제" }));

    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "복사" }));

    await user.keyboard("{ArrowUp}");
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "삭제" }));
  });

  it("Home/End가 처음·마지막 항목으로 간다", async () => {
    const user = userEvent.setup();
    render(<Basic defaultOpen />);

    await user.keyboard("{End}");
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "삭제" }));

    await user.keyboard("{Home}");
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "복사" }));
  });

  it("포커스를 받은 항목만 tabIndex 0으로 남는다", async () => {
    const user = userEvent.setup();
    render(<Basic defaultOpen />);

    await user.keyboard("{End}");
    expect(screen.getByRole("menuitem", { name: "삭제" }).tabIndex).toBe(0);
    expect(screen.getByRole("menuitem", { name: "복사" }).tabIndex).toBe(-1);
  });
});

describe("DropdownMenu 선택", () => {
  it("Enter로 선택하면 onSelect 호출 후 닫히고 트리거로 복귀한다", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<Basic onSelect={onSelect} />);
    const trigger = screen.getByRole("button", { name: "메뉴" });

    await user.click(trigger);
    await user.keyboard("{Enter}");

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("클릭으로도 선택되고 닫힌다", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<Basic defaultOpen onSelect={onSelect} />);

    await user.click(screen.getByRole("menuitem", { name: "복사" }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("Space로도 선택된다", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<Basic defaultOpen onSelect={onSelect} />);

    await user.keyboard(" ");
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});

describe("DropdownMenu 비모달", () => {
  it("열려도 배경 inert도 스크롤 잠금도 없다", async () => {
    const user = userEvent.setup();
    document.body.style.overflow = "scroll";
    const { baseElement } = render(<Basic />);
    const rtlContainer = baseElement.firstElementChild as HTMLElement;

    await user.click(screen.getByRole("button", { name: "메뉴" }));
    expect(screen.getByRole("menu")).toBeTruthy();
    expect(rtlContainer.hasAttribute("inert")).toBe(false);
    expect(document.body.style.overflow).toBe("scroll");

    document.body.style.overflow = "";
  });

  it("Dialog 안에서 열면 메뉴 컨테이너는 inert가 아니고 ESC 1회에 메뉴만 닫힌다", async () => {
    const user = userEvent.setup();
    render(
      <Dialog.Root defaultOpen>
        <Dialog.Content aria-label="다이얼로그">
          <Basic />
        </Dialog.Content>
      </Dialog.Root>,
    );

    await user.click(screen.getByRole("button", { name: "메뉴" }));
    const menuContainer = screen.getByRole("menu").parentElement as HTMLElement;
    expect(menuContainer.hasAttribute("inert")).toBe(false);
    expect(document.body.style.overflow).toBe("hidden");

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(screen.getByRole("dialog", { name: "다이얼로그" })).toBeTruthy();
  });
});

describe("DropdownMenu aria", () => {
  it("트리거와 메뉴가 aria로 연결된다", async () => {
    const user = userEvent.setup();
    render(<Basic />);
    const trigger = screen.getByRole("button", { name: "메뉴" });

    expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");

    await user.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("menu").getAttribute("aria-labelledby")).toBe(trigger.id);
    expect(items()).toHaveLength(3);
  });
});

describe("DropdownMenu aria-controls", () => {
  it("열렸을 때만 트리거가 Content id를 가리킨다", async () => {
    const user = userEvent.setup();
    render(<Basic />);
    const trigger = screen.getByRole("button", { name: "메뉴" });

    expect(trigger.hasAttribute("aria-controls")).toBe(false);

    await user.click(trigger);
    expect(trigger.getAttribute("aria-controls")).toBe(screen.getByRole("menu").id);
  });
});

describe("DropdownMenu Item intent·Shortcut", () => {
  it("critical만 modifier 클래스를 얻고 Shortcut은 텍스트로 읽힌다", () => {
    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>메뉴</DropdownMenu.Trigger>
        <DropdownMenu.Content>
          <DropdownMenu.Item>복사</DropdownMenu.Item>
          <DropdownMenu.Item intent="critical">삭제<DropdownMenu.Shortcut>⌘⌫</DropdownMenu.Shortcut></DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>,
    );
    const [copy, del] = items();
    expect(copy!.className).not.toContain("intent_critical");
    expect(del!.className).toContain("dds-dropdown-menu__item--intent_critical");
    expect(del!.hasAttribute("intent")).toBe(false);
    expect(screen.getByRole("menuitem", { name: /⌘⌫/ })).toBeTruthy();
    expect(screen.getByText("⌘⌫").className).toBe("dds-dropdown-menu__shortcut");
  });

  it("ItemIcon은 장식이라 접근 이름에 끼지 않고 아이콘 size와 무관하게 자리 클래스를 단다", async () => {
    const user = userEvent.setup();
    render(
      <DropdownMenu.Root>
        <DropdownMenu.Trigger>메뉴</DropdownMenu.Trigger>
        <DropdownMenu.Content>
          <DropdownMenu.Item intent="critical">
            <DropdownMenu.ItemIcon data-testid="slot">
              <TrashIcon size={24} label="휴지통" />
            </DropdownMenu.ItemIcon>
            삭제
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>,
    );
    await user.click(screen.getByRole("button", { name: "메뉴" }));

    expect(screen.getByRole("menuitem", { name: "삭제" })).toBeTruthy();
    const slot = screen.getByTestId("slot");
    expect(slot.getAttribute("aria-hidden")).toBe("true");
    expect(slot.className).toBe("dds-dropdown-menu__item-icon");
  });
});

describe("DropdownMenu 이름", () => {
  it.each([
    ["Trigger에 직접 준 id", <DropdownMenu.Trigger id="mine">메뉴 이름</DropdownMenu.Trigger>],
    [
      "asChild 자식의 id",
      <DropdownMenu.Trigger asChild>
        <button id="mine">메뉴 이름</button>
      </DropdownMenu.Trigger>,
    ],
  ])("%s로도 메뉴가 트리거 이름을 갖는다", async (_, trigger) => {
    const user = userEvent.setup();
    render(
      <DropdownMenu.Root>
        {trigger}
        <DropdownMenu.Content>
          <DropdownMenu.Item>복사</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>,
    );
    await user.click(screen.getByRole("button", { name: "메뉴 이름" }));
    expect(screen.getByRole("menu", { name: "메뉴 이름" }).getAttribute("aria-labelledby")).toBe("mine");
  });
});

describe("DropdownMenu Tab", () => {
  it.each([
    ["Tab", "{Tab}", "다음"],
    ["Shift+Tab", "{Shift>}{Tab}{/Shift}", "이전"],
  ])("%s은 메뉴를 닫고 트리거 기준 옆 요소로 간다", async (_, keys, name) => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">이전</button>
        <Basic />
        <button type="button">다음</button>
      </>,
    );
    await user.click(screen.getByRole("button", { name: "메뉴" }));
    await user.keyboard(keys);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name }));
  });

  it("메뉴 안에서 연 Popover의 키에는 반응하지 않는다", async () => {
    const user = userEvent.setup();
    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>메뉴</DropdownMenu.Trigger>
        <DropdownMenu.Content>
          <DropdownMenu.Item>복사</DropdownMenu.Item>
          <Popover.Root>
            <Popover.Trigger role="menuitem">필터</Popover.Trigger>
            <Popover.Content>
              <input aria-label="이름" />
              <input aria-label="상태" />
            </Popover.Content>
          </Popover.Root>
        </DropdownMenu.Content>
      </DropdownMenu.Root>,
    );
    await user.click(screen.getByRole("menuitem", { name: "필터" }));
    const name = screen.getByLabelText<HTMLInputElement>("이름");
    await user.type(name, "abc{Home}");
    expect(document.activeElement).toBe(name);

    await user.tab();
    expect(document.activeElement).toBe(screen.getByLabelText("상태"));
    expect(screen.getByRole("menu")).toBeTruthy();
    expect(name.value).toBe("abc");
  });
});
