import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createEditor } from "../../editor/editor";
import { getSelection, selectColumns, selectRows } from "../../editor/selection";
import type { Merge } from "../../model/types";
import { createWorkbook } from "../../styles/create-workbook";
import { SheetGrid } from "../grid/SheetGrid";

// jsdom에는 배치가 없다. 머리글의 크기는 0이라 표의 왼쪽 위가 (0, 0)이고, 다섯 행(20px)과 네 열(64px)이 보인다.
beforeEach(() => {
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(100);
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(256);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const box = () => document.querySelector<HTMLTextAreaElement>(".sheet-editor")!;
/** 마우스를 쓸 때 숨기는 일은 CSS가 `data-touch`로 한다. */
const handles = () => [...document.querySelectorAll<HTMLElement>("[data-touch] .sheet-handle")];
const at = (row: number, col: number) => ({ clientX: col * 64 + 32, clientY: row * 20 + 10 });
const cell = (row: number, col: number) => ({
  target: document.querySelector(`[aria-rowindex="${row + 2}"] > [role="gridcell"][aria-colindex="${col + 2}"]`)!,
  coords: at(row, col),
});

const colHead = (name: string) => screen.getByRole("columnheader", { name });

function setup(merges: Merge[] = []) {
  const workbook = createWorkbook();
  workbook.sheets[0]!.merges = merges;
  const editor = createEditor(workbook);
  render(<SheetGrid editor={editor} />);
  // 두 번 누르기를 진짜 시간에 기대지 않고 본다.
  let now = 1000;
  vi.spyOn(Event.prototype, "timeStamp", "get").mockImplementation(() => now);
  const user = userEvent.setup();
  const tap = (where: { target: Element; coords: object }) => user.pointer({ keys: "[TouchA]", ...where });
  /** 손가락을 `from`에 대고 끈다. 떼지는 않는다. */
  const drag = async (target: Element, from: [x: number, y: number], ...to: [x: number, y: number][]) => {
    const coords = ([clientX, clientY]: [number, number]) => ({ clientX, clientY });
    await user.pointer([
      { keys: "[TouchA>]", target, coords: coords(from) },
      ...to.map((point) => ({ pointerName: "TouchA", target, coords: coords(point) })),
    ]);
  };
  /** 손가락을 뗀다. user-event는 끌었어도 `click`을 보낸다. 실제로도 조금만 끌면 온다. */
  const lift = () => user.pointer({ keys: "[/TouchA]" });
  const range = () => {
    const { range: r, whole } = getSelection(editor);
    return [r.r1, r.c1, r.r2, r.c2, whole];
  };
  return { editor, user, tap, drag, lift, range, wait: (ms: number) => void (now += ms) };
}

it("누를 때가 아니라 뗄 때 고르고, 손잡이를 보이며 화면 키보드는 부르지 않는다", async () => {
  const { user, range } = setup();
  expect([handles().length, box().getAttribute("inputmode")]).toEqual([0, null]);
  await user.pointer({ keys: "[TouchA>]", ...cell(2, 1) });
  expect(range()).toEqual([0, 0, 0, 0, "none"]);
  await user.pointer({ keys: "[/TouchA]", ...cell(2, 1) });
  expect(range()).toEqual([2, 1, 2, 1, "none"]);
  expect([handles().length, box().getAttribute("inputmode"), document.activeElement]).toEqual([2, "none", box()]);
});

it("같은 칸을 바로 다시 누르면 편집을 열고, 늦거나 다른 칸이면 고르기만 한다", async () => {
  const { tap, wait } = setup([{ r1: 3, c1: 1, r2: 4, c2: 1 }]);
  const isEditing = () => box().hasAttribute("data-editing");
  await tap(cell(1, 1));
  wait(400);
  await tap(cell(1, 1));
  expect(isEditing()).toBe(false);
  wait(100);
  await tap(cell(2, 1));
  expect(isEditing()).toBe(false);
  wait(100);
  await tap(cell(2, 1));
  // 편집 중에는 화면 키보드를 막지 않고, 손잡이가 입력 칸을 가리지 않는다.
  expect([isEditing(), box().hasAttribute("inputmode"), document.activeElement, handles().length]).toEqual([true, false, box(), 0]);
  wait(100);
  // 병합은 어디를 눌러도 한 칸이다.
  const merged = document.querySelector('[aria-rowspan="2"]')!;
  await tap({ target: merged, coords: at(3, 1) });
  expect(isEditing()).toBe(false);
  wait(100);
  await tap({ target: merged, coords: at(4, 1) });
  expect(isEditing()).toBe(true);
});

it("다른 칸을 누르면 고치던 것을 확정한다", async () => {
  const { user, tap, range } = setup();
  await tap(cell(1, 1));
  await tap(cell(1, 1));
  await user.keyboard("사과");
  await tap(cell(3, 0));
  expect([cell(1, 1).target.textContent, range()]).toEqual(["사과", [3, 0, 3, 0, "none"]]);
});

it("고치던 것이 거절되면 다른 칸을 눌러도 옮기지 않는다", async () => {
  const { user, tap, range } = setup();
  await tap(cell(1, 1));
  await tap(cell(1, 1));
  await user.paste("가".repeat(32_768));
  await tap(cell(3, 0));
  expect([range(), box().hasAttribute("data-editing")]).toEqual([[1, 1, 1, 1, "none"], true]);
});

it("머리글은 줄 전체를 고른다. 크기를 바꾸는 경계를 눌러도 끌지 않았으면 같다", async () => {
  const { tap, drag, lift, range } = setup();
  await tap({ target: colHead("C"), coords: at(0, 2) });
  expect(range()).toEqual([0, 2, 99, 2, "columns"]);
  await tap({ target: document.querySelector('[data-resize-row="3"]')!, coords: at(3, 0) });
  expect(range()).toEqual([3, 0, 3, 25, "rows"]);
  await drag(document.querySelector('[data-resize-col="1"]')!, [128, 5], [150, 5]);
  await lift();
  expect(range()).toEqual([3, 0, 3, 25, "rows"]);
  expect(cell(0, 1).target).toHaveProperty("style.width", "86px");
});

it("손잡이를 줄의 절반 넘게 끌면 반대쪽 모서리를 두고 범위가 바뀐다", async () => {
  const { editor, user, tap, drag, lift, range } = setup();
  await tap(cell(2, 1));
  // 끝 모서리(128, 60)에서 옆 칸 위를 잡았다. 조금 움직인 것으로는 넘어가지 않는다.
  await drag(handles()[1]!, [138, 65], [155, 74]);
  expect(range()).toEqual([2, 1, 2, 1, "none"]);
  await user.pointer({ pointerName: "TouchA", coords: { clientX: 175, clientY: 76 } });
  await lift();
  expect([range(), getSelection(editor).active]).toEqual([[2, 1, 3, 2, "none"], { row: 2, col: 1 }]);
  await drag(handles()[0]!, [64, 40], [10, 8]);
  await lift();
  expect(range()).toEqual([0, 0, 3, 2, "none"]);
});

it("작은 범위에서는 가까운 손잡이를 잡는다", async () => {
  const { editor, tap, drag, lift, range } = setup();
  await tap({ target: colHead("A"), coords: at(0, 0) });
  act(() => selectRows(editor, 2));
  // 행 하나(40~60px)의 두 손잡이는 누르는 영역이 겹쳐, 위에 놓인 끝 손잡이가 받는다.
  await drag(handles()[1]!, [30, 44], [30, 12]);
  await lift();
  expect(range()).toEqual([0, 0, 2, 25, "rows"]);
  act(() => selectColumns(editor, 1));
  await drag(handles()[1]!, [130, 50], [194, 50]);
  await lift();
  expect(range()).toEqual([0, 1, 99, 2, "columns"]);
});

it("병합된 모서리에서 끌다가 돌아오면 병합 하나를 고른 것이다", async () => {
  const { editor, tap, drag } = setup([{ r1: 1, c1: 1, r2: 3, c2: 1 }]);
  await tap({ target: document.querySelector('[aria-rowspan="3"]')!, coords: at(1, 1) });
  await drag(handles()[0]!, [64, 20], [64, 2], [64, 38]);
  expect(getSelection(editor)).toMatchObject({ anchor: { row: 1, col: 1 }, focus: { row: 3, col: 1 } });
});

it("손잡이 위를 눌렀다 떼면 그 아래의 칸을 누른 것이다", async () => {
  const { user, tap, range } = setup();
  await tap(cell(2, 1));
  await tap({ target: handles()[1]!, coords: at(3, 2) });
  expect(range()).toEqual([3, 2, 3, 2, "none"]);
  // 마우스는 손잡이를 잡지 않는다.
  await user.pointer({ keys: "[MouseLeft]", target: handles()[1]!, coords: at(4, 3) });
  expect([range(), handles().length, box().hasAttribute("inputmode")]).toEqual([[4, 3, 4, 3, "none"], 0, false]);
});

it("표 밖의 버튼을 손가락으로 눌러도 화면 키보드를 부르지 않는다", async () => {
  const { user } = setup();
  await user.pointer({ keys: "[TouchA]", target: document.body });
  expect(box().getAttribute("inputmode")).toBe("none");
});

it("화면 키보드가 올라오면 고치는 칸을 옮긴다. 두 손가락으로 확대할 때와 고치지 않을 때는 그대로 둔다", async () => {
  const viewport = Object.assign(new EventTarget(), { offsetTop: 0, height: 100, scale: 1 });
  vi.stubGlobal("visualViewport", viewport);
  const scrollIntoView = (Element.prototype.scrollIntoView = vi.fn());
  const { tap } = setup();
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 0, 100));
  const sheet = document.querySelector(".sheet")!;
  const resize = (next: object) => {
    Object.assign(viewport, next);
    viewport.dispatchEvent(new Event("resize"));
  };
  await tap(cell(4, 1));
  resize({ height: 60 });
  expect([sheet.scrollTop, scrollIntoView.mock.calls.length]).toEqual([0, 0]);
  await tap(cell(4, 1));
  resize({ height: 50, scale: 2 });
  expect(scrollIntoView).not.toHaveBeenCalled();
  sheet.scrollTop = 0;
  resize({ height: 40 });
  expect([sheet.scrollTop, scrollIntoView.mock.contexts]).toEqual([60, [box()]]);
});
