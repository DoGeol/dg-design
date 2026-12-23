import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";

import { DropdownMenu } from "../dropdown-menu/DropdownMenu";
import { Button, ButtonGroup } from "./Button";

function Publish({ onSubmit, onPick }: { onSubmit?: () => void; onPick?: () => void }) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit?.();
      }}
    >
      <input aria-label="제목" />
      <ButtonGroup aria-label="발행">
        <Button type="submit">발행</Button>
        <DropdownMenu.Root placement="bottom-end">
          <DropdownMenu.Trigger asChild>
            <Button type="button" iconOnly aria-label="다른 발행 방법">v</Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Item onSelect={onPick}>예약 발행</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </ButtonGroup>
    </form>
  );
}

const menuButton = () => screen.getByRole("button", { name: "다른 발행 방법" });

describe("ButtonGroup", () => {
  it("이름 있는 group이고 Tab으로 버튼마다 멈춘다", async () => {
    const user = userEvent.setup();
    render(<Publish />);
    const group = screen.getByRole("group", { name: "발행" });
    const buttons = within(group).getAllByRole("button");
    expect(buttons).toHaveLength(2);
    expect([...group.children]).toEqual(buttons);

    await user.tab();
    for (const button of buttons) {
      await user.tab();
      expect(document.activeElement).toBe(button);
    }
  });

  it("메뉴 버튼은 메뉴만 열고, 닫으면 포커스가 돌아온다", async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();
    render(<Publish onPick={onPick} />);
    menuButton().focus();
    await user.keyboard("{ArrowDown}");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "예약 발행" })));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(document.activeElement).toBe(menuButton()));

    await user.click(menuButton());
    await user.click(screen.getByRole("menuitem", { name: "예약 발행" }));
    expect(onPick).toHaveBeenCalledTimes(1);
  });

  it("폼은 주 버튼과 입력의 Enter로만 제출된다", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Publish onSubmit={onSubmit} />);
    await user.click(menuButton());
    expect(onSubmit).not.toHaveBeenCalled();
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "발행" }));
    expect(screen.queryByRole("menu")).toBeNull();
    expect(onSubmit).toHaveBeenCalledTimes(1);
    await user.type(screen.getByRole("textbox"), "{Enter}");
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  it("소비자 props를 넘기고, 이름이 없으면 타입 오류다", () => {
    const ref = React.createRef<HTMLDivElement>();
    // @ts-expect-error aria-label 또는 aria-labelledby가 필요하다
    render(<ButtonGroup ref={ref} className="mine" style={{ width: 100 }} />);
    expect(ref.current?.className).toBe("dds-button-group mine");
    expect(ref.current?.style.width).toBe("100px");
  });
});
