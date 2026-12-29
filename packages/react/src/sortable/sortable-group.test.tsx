import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";

import { moveBetween, Sortable, useSortableMoves, type SortableGroupProps } from "./Sortable";

type Board = Record<"todo" | "doing" | "done", string[]>;
const START: Board = { todo: ["가", "나", "다"], doing: ["라"], done: [] };
const NAMES = { todo: "할 일", doing: "진행 중", done: "끝남" };

function Moves() {
  return useSortableMoves().map(({ key, label, disabled, move }) => (
    <button key={key} disabled={disabled} onClick={move}>{label}</button>
  ));
}

function Demo({ onMove, locked, apply = true, messages }: Partial<SortableGroupProps> & { locked?: keyof Board; apply?: boolean }) {
  const [board, setBoard] = React.useState(START);
  return (
    <Sortable.Group
      messages={messages}
      onMove={(from, to) => {
        onMove?.(from, to);
        if (apply) setBoard(moveBetween(board, from, to));
      }}
    >
      {(Object.keys(NAMES) as (keyof Board)[]).map((id) => (
        <Sortable.Root key={id} list={id} aria-label={NAMES[id]} disabled={locked === id}>
          {board[id].map((name) => (
            <Sortable.Item key={name} label={name}>
              <Sortable.Handle />
              <span>{name}</span>
              <Moves />
            </Sortable.Item>
          ))}
        </Sortable.Root>
      ))}
    </Sortable.Group>
  );
}

const names = (list: string) =>
  within(screen.getByRole("list", { name: list })).queryAllByRole("listitem").map((item) => item.querySelector(":scope > span")!.textContent);
const handle = (name: string) => screen.getByRole("button", { name: `${name} 순서 변경` });
const status = () => screen.getByRole("status").textContent;

describe("moveBetween", () => {
  it("원래 묶음을 두고 옮기며, 없는 자리나 목록은 그대로 둔다", () => {
    expect(moveBetween(START, { list: "todo", index: 1 }, { list: "doing", index: 0 })).toEqual({ todo: ["가", "다"], doing: ["나", "라"], done: [] });
    expect(moveBetween(START, { list: "todo", index: 0 }, { list: "todo", index: 2 }).todo).toEqual(["나", "다", "가"]);
    expect(moveBetween(START, { list: "todo", index: 3 }, { list: "done", index: 0 })).toEqual(START);
    expect(moveBetween(START, { list: "todo", index: 0 }, { list: "없음", index: 0 })).toEqual(START);
    expect(START.todo).toEqual(["가", "나", "다"]);
  });
});

describe("Sortable.Group", () => {
  it("좌우 화살표로 이웃 목록에 같은 높이로 옮기고, 포커스와 안내가 따라간다", async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    render(<Demo onMove={onMove} />);
    handle("다").focus();
    await user.keyboard("{ArrowRight}");
    expect(names("할 일")).toEqual(["가", "나"]);
    // 순번이 목록보다 크면 끝에 놓인다.
    expect(names("진행 중")).toEqual(["라", "다"]);
    expect(document.activeElement).toBe(handle("다"));
    expect(status()).toBe("다, 진행 중 2개 중 2번째로 옮겼습니다.");

    await user.keyboard("{ArrowUp}");
    expect(names("진행 중")).toEqual(["다", "라"]);
    expect(status()).toBe("다, 2개 중 1번째로 옮겼습니다.");

    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(names("끝남")).toEqual(["다"]);
    expect(document.activeElement).toBe(handle("다"));
    expect(onMove.mock.calls).toEqual([
      [{ list: "todo", index: 2 }, { list: "doing", index: 1 }],
      [{ list: "doing", index: 1 }, { list: "doing", index: 0 }],
      [{ list: "doing", index: 0 }, { list: "done", index: 0 }],
    ]);
  });

  it("useSortableMoves는 위아래와 다른 목록을 주고, 고르면 그 목록 끝으로 보낸다", async () => {
    const user = userEvent.setup();
    render(<Demo />);
    const card = () => within(handle("가").closest("li")!);
    expect(card().getAllByRole("button").slice(1).map((button) => button.textContent)).toEqual(["위로 이동", "아래로 이동", "‘진행 중’ 목록으로 이동", "‘끝남’ 목록으로 이동"]);
    expect((card().getByRole("button", { name: "위로 이동" }) as HTMLButtonElement).disabled).toBe(true);
    await user.click(card().getByRole("button", { name: "‘진행 중’ 목록으로 이동" }));
    expect(names("진행 중")).toEqual(["라", "가"]);
    expect(card().getByRole("button", { name: "‘할 일’ 목록으로 이동" })).toBeTruthy();
  });

  it("disabled인 목록은 건너뛰고, 그 안의 것도 옮기지 못한다", async () => {
    const user = userEvent.setup();
    render(<Demo locked="doing" />);
    expect((handle("라") as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getAllByRole("button", { name: "‘진행 중’ 목록으로 이동" }).every((button) => (button as HTMLButtonElement).disabled)).toBe(true);
    handle("가").focus();
    await user.keyboard("{ArrowRight}");
    expect(names("끝남")).toEqual(["가"]);
  });

  it("앱이 바꾸지 않으면 알리지 않는다", async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    render(<Demo apply={false} onMove={onMove} />);
    handle("가").focus();
    await user.keyboard("{ArrowRight}");
    expect(onMove).toHaveBeenCalledOnce();
    expect(status()).toBe("");
    expect(document.activeElement).toBe(handle("가"));
  });

  it("묶음의 messages를 안의 목록이 물려받는다", async () => {
    const user = userEvent.setup();
    render(<Demo messages={{ handle: (label) => `Move ${label}`, movedTo: (label, list, position) => `${label} is ${position} in ${list}` }} />);
    screen.getByRole("button", { name: "Move 가" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(status()).toBe("가 is 1 in 진행 중");
  });

  it("Group 밖에서 list를 주면 던지고, list도 onMove도 없으면 알린다", () => {
    const [error, warn] = [vi.spyOn(console, "error").mockImplementation(() => {}), vi.spyOn(console, "warn").mockImplementation(() => {})];
    expect(() => render(<Sortable.Root list="a" aria-label="a" />)).toThrow("Sortable.Group");
    render(<Sortable.Root aria-label="b" />);
    expect(warn).toHaveBeenCalledOnce();
    error.mockRestore();
    warn.mockRestore();
  });
});
