import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createEditor } from "../../editor/editor";
import { canUndo, undo } from "../../editor/history";
import { getSelection, selectedLines } from "../../editor/selection";
import type { Merge } from "../../model/types";
import { createWorkbook } from "../../styles/create-workbook";
import { SheetGrid } from "../grid/SheetGrid";
import { colAxis, rowAxis, spanPx } from "../layout/axis";

// 편집은 입력 훅의 일이다. 여기서는 언제 부르는지만 본다.
const input = vi.hoisted(() => ({ isEditing: false, startEdit: vi.fn(), commit: vi.fn(), focus: vi.fn(), rootProps: {}, inputProps: {} }));
vi.mock("../input/use-grid-input", () => ({ useGridInput: () => input }));

// jsdom에는 배치가 없다. 머리글의 크기는 0이라 표의 왼쪽 위가 (0, 0)이고, 다섯 행(20px)과 네 열(64px)이 보인다.
beforeEach(() => {
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(100);
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(256);
  input.commit.mockReturnValue(true);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

function setup(merges: Merge[] = [], onReject?: () => void) {
  const workbook = createWorkbook();
  const sheet = workbook.sheets[0]!;
  sheet.merges = merges;
  const editor = createEditor(workbook);
  const { unmount } = render(<SheetGrid editor={editor} onReject={onReject} />);
  const user = userEvent.setup();
  /** 칸의 가운데. */
  const at = (row: number, col: number) => ({ clientX: col * 64 + 32, clientY: row * 20 + 10 });
  const cell = (row: number, col: number) => ({
    target: document.querySelector(`[aria-rowindex="${row + 2}"] > [role="gridcell"][aria-colindex="${col + 2}"]`)!,
    coords: at(row, col),
  });
  const range = () => {
    const { range: r, whole } = getSelection(editor);
    return [r.r1, r.c1, r.r2, r.c2, whole];
  };
  const active = () => Object.values(getSelection(editor).active);
  const width = (col: number) => spanPx(colAxis(sheet), col, col);
  const height = (row: number) => spanPx(rowAxis(sheet), row, row);
  return { editor, user, at, cell, range, active, width, height, unmount };
}
const colHead = (name: string) => screen.getByRole("columnheader", { name });
const rowHead = (name: string) => screen.getByRole("rowheader", { name });
const resizer = (axis: "row" | "col", line: number) => document.querySelector(`[data-resize-${axis}="${line}"]`)!;
const guide = () => document.querySelector<HTMLElement>(".sheet-guide")!;

it("누르면 그 칸을 고르고 입력 칸에 포커스를 준다", async () => {
  const { user, cell, range } = setup();
  await user.pointer({ keys: "[MouseLeft]", ...cell(2, 1) });
  expect(range()).toEqual([2, 1, 2, 1, "none"]);
  expect(input.focus).toHaveBeenCalledOnce();
});

it("끌면 시작 칸에서 끝 칸까지 고르고, 놓으면 멈춘다", async () => {
  const { user, at, cell, range, active } = setup();
  await user.pointer([{ keys: "[MouseLeft>]", ...cell(3, 2) }, { coords: at(1, 0) }]);
  expect([range(), active()]).toEqual([[1, 0, 3, 2, "none"], [3, 2]]);
  await user.pointer([{ keys: "[/MouseLeft]" }, { coords: at(0, 0) }]);
  expect(range()).toEqual([1, 0, 3, 2, "none"]);
});

it("표 밖으로 끌면 보이는 끝 칸까지만 고른다", async () => {
  const { user, cell, range } = setup();
  await user.pointer([{ keys: "[MouseLeft>]", ...cell(1, 1) }, { coords: { clientX: 900, clientY: 900 } }]);
  expect(range()).toEqual([1, 1, 4, 3, "none"]);
  await user.pointer({ coords: { clientX: -50, clientY: -50 } });
  expect(range()).toEqual([0, 0, 1, 1, "none"]);
});

/** 프레임을 손으로 넘기고, 스크롤하면 첫 칸의 자리가 따라 움직이게 한다. */
function manualFrames() {
  const queue = new Map<number, FrameRequestCallback>();
  let [id, time] = [0, 0];
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => (queue.set(++id, callback), id));
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation((frame) => void queue.delete(frame));
  const root = document.querySelector<HTMLElement>(".sheet")!;
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return this.matches(".sheet-overlay") ? new DOMRect(-root.scrollLeft, -root.scrollTop) : new DOMRect();
  });
  const run = (count: number) =>
    act(() => {
      for (; count > 0; count--) {
        time += 20;
        const now = [...queue.values()];
        queue.clear();
        for (const callback of now) callback(time);
      }
    });
  return { root, run, queue, scrolled: () => [root.scrollTop, root.scrollLeft] };
}

it("표 밖에 머물면 계속 스크롤하며 끝 칸을 옮기고, 안으로 오거나 놓으면 멈춘다", async () => {
  const { user, at, cell, range } = setup();
  const { run, queue, scrolled } = manualFrames();
  // 아래로 21px: 200 + 21 × 15 = 515px/초, 20ms마다 11px. 오른쪽으로 멀리: 가장 빠른 3000px/초, 60px.
  await user.pointer([{ keys: "[MouseLeft>]", ...cell(1, 1) }, { coords: { clientX: 900, clientY: 119 } }]);
  run(11);
  expect([scrolled(), range()]).toEqual([[110, 600], [1, 1, 10, 13, "none"]]);
  // 왼쪽으로만 나가면 가로로만 간다.
  await user.pointer({ coords: { clientX: -1, clientY: 50 } });
  run(1);
  expect(scrolled()).toEqual([110, 595]);
  await user.pointer({ coords: at(2, 2) });
  run(3);
  expect([scrolled(), queue.size]).toEqual([[110, 595], 0]);
  await user.pointer([{ coords: { clientX: 0, clientY: 150 } }, { keys: "[/MouseLeft]" }]);
  run(3);
  expect(scrolled()).toEqual([110, 595]);
});

it("머리글을 끌면 그 줄 쪽으로만 스크롤하고, 모서리는 스크롤하지 않는다", async () => {
  const { user, at, range } = setup();
  const { root, run, scrolled } = manualFrames();
  const outside = { coords: { clientX: 900, clientY: 900 } };
  const drag = async (target: Element) => {
    root.scrollTop = root.scrollLeft = 0;
    await user.pointer([{ keys: "[MouseLeft>]", target, coords: at(0, 0) }, outside]);
    run(11);
    await user.pointer({ keys: "[/MouseLeft]" });
    return [scrolled(), range()];
  };
  expect(await drag(colHead("A"))).toEqual([[0, 600], [0, 0, 99, 13, "columns"]]);
  expect(await drag(rowHead("1"))).toEqual([[600, 0], [0, 0, 34, 25, "rows"]]);
  expect(await drag(document.querySelector(".sheet-corner")!)).toEqual([[0, 0], [0, 0, 99, 25, "all"]]);
});

it("포인터가 취소되거나 표가 사라지면 스크롤을 멈춘다", async () => {
  const { user, cell, unmount } = setup();
  const { root, run, queue, scrolled } = manualFrames();
  const drag = async () => {
    await user.pointer([{ keys: "[MouseLeft>]", ...cell(1, 1) }, { coords: { clientX: 0, clientY: 900 } }]);
    run(3);
  };
  await drag();
  // 마우스 포인터의 번호는 user-event가 1로 둔다.
  root.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, pointerId: 1 }));
  run(3);
  expect([scrolled(), queue.size]).toEqual([[120, 0], 0]);
  await user.pointer({ keys: "[/MouseLeft]" });
  await drag();
  unmount();
  expect(queue.size).toBe(0);
});

it("Shift를 누르고 누르면 활성 셀을 두고 늘린다", async () => {
  const { user, cell, range, active } = setup();
  await user.pointer({ keys: "[MouseLeft]", ...cell(1, 1) });
  await user.keyboard("{Shift>}");
  await user.pointer({ keys: "[MouseLeft]", ...cell(3, 2) });
  expect([range(), active()]).toEqual([[1, 1, 3, 2, "none"], [1, 1]]);
  await user.pointer({ keys: "[MouseLeft]", ...cell(0, 0) });
  expect([range(), active()]).toEqual([[0, 0, 1, 1, "none"], [1, 1]]);
});

it("병합 안에서 끌어도 병합 하나를 고른 것이다", async () => {
  const { editor, user, at, cell, range } = setup([{ r1: 1, c1: 1, r2: 3, c2: 1 }]);
  await user.pointer([{ keys: "[MouseLeft>]", ...cell(1, 1) }, { coords: at(2, 1) }]);
  // 끝이 병합의 가운데 행이면 "선택한 행"이 두 줄이 된다.
  expect(getSelection(editor).focus).toEqual({ row: 3, col: 1 });
  await user.pointer({ coords: at(0, 0) });
  expect(range()).toEqual([0, 0, 3, 1, "none"]);
});

it("머리글은 줄 전체를, 모서리는 전체를 고른다", async () => {
  const { user, at, range } = setup();
  await user.pointer([{ keys: "[MouseLeft>]", target: colHead("C"), coords: at(0, 2) }, { coords: at(3, 1) }, { keys: "[/MouseLeft]" }]);
  expect(range()).toEqual([0, 1, 99, 2, "columns"]);
  await user.pointer({ keys: "[MouseLeft]", target: rowHead("2"), coords: at(1, 0) });
  expect(range()).toEqual([1, 0, 1, 25, "rows"]);
  await user.keyboard("{Shift>}");
  await user.pointer({ keys: "[MouseLeft]", target: rowHead("4"), coords: at(3, 0) });
  await user.keyboard("{/Shift}");
  expect(range()).toEqual([1, 0, 3, 25, "rows"]);
  await user.pointer({ keys: "[MouseLeft]", target: document.querySelector(".sheet-corner")!, coords: at(0, 0) });
  expect(range()).toEqual([0, 0, 99, 25, "all"]);
});

it("머리글을 끌면 첫 행에 병합이 있어도 지나간 열을 모두 고른다", async () => {
  const { editor, user, at } = setup([{ r1: 0, c1: 1, r2: 0, c2: 2 }]);
  await user.pointer([{ keys: "[MouseLeft>]", target: colHead("B"), coords: at(0, 1) }, { coords: at(0, 2) }]);
  expect(selectedLines(editor, "col")).toEqual({ start: 1, count: 2 });
});

it("오른쪽 단추, 손가락, 칸이 아닌 곳은 고르지 않는다", async () => {
  const { user, at, cell, range } = setup();
  await user.pointer({ keys: "[MouseRight]", ...cell(2, 2) });
  await user.pointer({ keys: "[MouseLeft]", target: document.querySelector(".sheet")!, coords: at(2, 2) });
  await user.pointer({ keys: "[TouchA>]", ...cell(2, 2) });
  expect(range()).toEqual([0, 0, 0, 0, "none"]);
  expect(input.commit).not.toHaveBeenCalled();
});

it("칸을 두 번 누르면 편집을 열고, 머리글은 열지 않는다", async () => {
  const { user, at, cell } = setup();
  await user.pointer({ keys: "[MouseLeft][MouseLeft]", target: colHead("B"), coords: at(0, 1) });
  expect(input.startEdit).not.toHaveBeenCalled();
  await user.pointer({ keys: "[MouseLeft][MouseLeft]", ...cell(1, 1) });
  expect(input.startEdit).toHaveBeenCalledOnce();
});

it("고치던 것이 거절되면 선택도 크기도 그대로 둔다", async () => {
  const { editor, user, at, cell, range } = setup();
  input.commit.mockReturnValue(false);
  await user.pointer([{ keys: "[MouseLeft>]", ...cell(2, 1) }, { coords: at(3, 3) }, { keys: "[/MouseLeft]" }]);
  await user.pointer([{ keys: "[MouseLeft>]", target: resizer("col", 1), coords: at(0, 1) }, { coords: at(0, 3) }, { keys: "[/MouseLeft]" }]);
  expect(range()).toEqual([0, 0, 0, 0, "none"]);
  expect([canUndo(editor), input.focus.mock.calls.length]).toEqual([false, 0]);
});

it("경계를 끌면 안내선만 움직이고, 놓을 때 한 번에 바뀐다", async () => {
  const { editor, user, width, height } = setup();
  await user.pointer([{ keys: "[MouseLeft>]", target: resizer("col", 1), coords: { clientX: 128, clientY: 5 } }, { coords: { clientX: 150 } }, { coords: { clientX: 168 } }]);
  expect([width(1), guide().hidden, guide().style.left, guide().style.height]).toEqual([64, false, "167px", "100%"]);
  await user.pointer({ keys: "[/MouseLeft]" });
  expect([width(1), width(0), width(2), guide().hidden]).toEqual([104, 64, 64, true]);
  await user.pointer([{ keys: "[MouseLeft>]", target: resizer("row", 2), coords: { clientX: 5, clientY: 60 } }, { coords: { clientX: 5, clientY: 75 } }, { keys: "[/MouseLeft]" }]);
  expect([height(2), height(1)]).toEqual([35, 20]);
  undo(editor);
  undo(editor);
  expect([width(1), height(2), canUndo(editor)]).toEqual([64, 20, false]);
  expect(getSelection(editor).range).toEqual({ r1: 0, c1: 0, r2: 0, c2: 0 });
});

it("경계는 너무 좁아지지 않고, 움직이지 않으면 기록이 남지 않는다", async () => {
  const { editor, user, width } = setup();
  const edge = { target: resizer("col", 1), coords: { clientX: 128, clientY: 5 } };
  await user.pointer([{ keys: "[MouseLeft>]", ...edge }, { coords: { clientX: 140, clientY: 5 } }, { coords: edge.coords }, { keys: "[/MouseLeft]" }]);
  expect(canUndo(editor)).toBe(false);
  await user.pointer([{ keys: "[MouseLeft>]", ...edge }, { coords: { clientX: -500, clientY: 5 } }, { keys: "[/MouseLeft]" }]);
  expect(width(1)).toBe(8);
});

it("표가 한계를 넘게 커지면 바꾸지 않고 앱에 알린다", async () => {
  const onReject = vi.fn();
  const { editor, user, height } = setup([], onReject);
  // 첫 행은 20px이고 나머지를 합쳐 한계(16,777,216px)까지 62px가 남는다.
  const sheet = editor.workbook.sheets[0]!;
  sheet.rowHeight[0] = 15;
  sheet.defaultRowHeight = (169_466 * 72) / 96;
  await user.pointer([
    { keys: "[MouseLeft>]", target: resizer("row", 0), coords: { clientX: 5, clientY: 20 } },
    { coords: { clientX: 5, clientY: 95 } },
    { keys: "[/MouseLeft]" },
  ]);
  expect(onReject).toHaveBeenCalledExactlyOnceWith({ ok: false, code: "limit-exceeded" });
  expect(height(0)).toBe(20);
});
