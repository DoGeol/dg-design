import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";

import { moveItem, Sortable, type SortableRootProps } from "./Sortable";

const START = ["제목", "소개", "경력"];

function List({ onMove, items: initial = START, ...props }: Partial<SortableRootProps> & { items?: string[] }) {
  const [items, setItems] = React.useState(initial);
  return (
    <Sortable.Root
      aria-label="위젯"
      onMove={(from, to) => {
        onMove?.(from, to);
        setItems(moveItem(items, from, to));
      }}
      {...props}
    >
      {items.map((name) => (
        <Sortable.Item key={name} label={name}>
          <Sortable.Handle />
          <Sortable.MoveButtons />
          <span>{name}</span>
        </Sortable.Item>
      ))}
    </Sortable.Root>
  );
}

const order = () => within(screen.getByRole("list", { name: "위젯" })).getAllByRole("listitem").map((item) => item.textContent);
const button = (name: string) => screen.getByRole("button", { name });

describe("moveItem", () => {
  it("원래 배열을 두고 새 배열을 돌려주며, 없는 자리는 옮기지 않는다", () => {
    const items = ["a", "b", "c"];
    expect(moveItem(items, 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveItem(items, 2, 0)).toEqual(["c", "a", "b"]);
    expect(moveItem(items, 0, 3)).toEqual(items);
    expect(moveItem(items, -1, 0)).toEqual(items);
    expect(items).toEqual(["a", "b", "c"]);
  });
});

describe("Sortable", () => {
  it("버튼으로 옮기고 결과를 알리며, 끝에 닿은 버튼은 포커스를 지키고 눌러도 부르지 않는다", async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    render(<List onMove={onMove} />);
    expect(button("제목 위로 이동").getAttribute("aria-disabled")).toBe("true");
    expect(button("소개 위로 이동").hasAttribute("aria-disabled")).toBe(false);

    await user.click(button("소개 위로 이동"));
    expect(order()).toEqual(["소개", "제목", "경력"]);
    expect(screen.getByRole("status").textContent).toBe("소개, 3개 중 1번째로 옮겼습니다.");
    expect(document.activeElement).toBe(button("소개 위로 이동"));
    expect(button("소개 위로 이동").getAttribute("aria-disabled")).toBe("true");

    await user.keyboard("{Enter}");
    expect(onMove.mock.calls).toEqual([[1, 0]]);
  });

  it("손잡이에서 위아래 화살표로 옮기고 포커스가 따라간다", async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    render(<List onMove={onMove} />);
    const handle = button("제목 순서 변경");
    handle.focus();
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
    expect(order()).toEqual(["소개", "경력", "제목"]);
    expect(document.activeElement).toBe(handle);
    await user.keyboard("{ArrowUp}");
    expect(onMove.mock.calls).toEqual([[0, 1], [1, 2], [2, 1]]);
    expect(document.getElementById(handle.getAttribute("aria-describedby")!)!.textContent).toBe("위아래 화살표 키로 옮깁니다.");
  });

  it("앱이 순서를 바꾸지 않으면 옮겼다고 알리지 않는다", async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    render(
      <Sortable.Root aria-label="위젯" onMove={onMove}>
        {START.map((name) => (
          <Sortable.Item key={name} label={name}>
            <Sortable.MoveButtons />
          </Sortable.Item>
        ))}
      </Sortable.Root>,
    );
    await user.click(button("제목 아래로 이동"));
    expect(onMove).toHaveBeenCalledWith(0, 1);
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("disabled면 손잡이와 버튼이 모두 막힌다", async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    render(<List disabled onMove={onMove} />);
    for (const element of screen.getAllByRole("button")) expect((element as HTMLButtonElement).disabled).toBe(true);
    await user.click(button("제목 아래로 이동"));
    expect(onMove).not.toHaveBeenCalled();
  });

  it("항목 안에 든 목록은 서로의 항목을 세지 않는다", async () => {
    const user = userEvent.setup();
    const [outer, inner] = [vi.fn(), vi.fn()];
    render(
      <Sortable.Root aria-label="바깥" onMove={outer}>
        <Sortable.Item label="회사 1">
          <Sortable.MoveButtons />
          <Sortable.Root aria-label="안" onMove={inner}>
            <Sortable.Item label="업무 1"><Sortable.MoveButtons /></Sortable.Item>
            <Sortable.Item label="업무 2"><Sortable.MoveButtons /></Sortable.Item>
          </Sortable.Root>
        </Sortable.Item>
        <Sortable.Item label="회사 2"><Sortable.MoveButtons /></Sortable.Item>
      </Sortable.Root>,
    );
    await user.click(button("회사 2 위로 이동"));
    await user.click(button("업무 2 위로 이동"));
    expect(outer.mock.calls).toEqual([[1, 0]]);
    expect(inner.mock.calls).toEqual([[1, 0]]);
    expect(button("업무 2 아래로 이동").getAttribute("aria-disabled")).toBe("true");
    expect(button("회사 1 아래로 이동").hasAttribute("aria-disabled")).toBe(false);
  });

  it("messages로 준 문구만 바뀐다", async () => {
    const user = userEvent.setup();
    render(<List messages={{ moved: (label, position, total) => `${label} is now ${position} of ${total}`, hint: undefined }} />);
    await user.click(button("제목 아래로 이동"));
    expect(screen.getByRole("status").textContent).toBe("제목 is now 2 of 3");
    expect(button("제목 순서 변경")).toBeTruthy();
  });

  it("항목이 늘고 줄면 끝 버튼이 따라 바뀐다", () => {
    const view = (names: string[]) => (
      <Sortable.Root aria-label="위젯" onMove={() => {}}>
        {names.map((name) => (
          <Sortable.Item key={name} label={name}><Sortable.MoveButtons /></Sortable.Item>
        ))}
      </Sortable.Root>
    );
    const { rerender } = render(view(["a", "b"]));
    expect(button("b 아래로 이동").getAttribute("aria-disabled")).toBe("true");
    rerender(view(["a", "b", "c"]));
    expect(button("b 아래로 이동").hasAttribute("aria-disabled")).toBe(false);
    rerender(view(["b"]));
    expect(button("b 위로 이동").getAttribute("aria-disabled")).toBe("true");
  });
});
