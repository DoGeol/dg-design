import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode, createRef, useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setCell } from "../../commands/values/set-cell";
import { copy } from "../../commands/values/clipboard";
import { cellText, cellValue } from "../../editor/cell-read";
import { activeSheet, createEditor, loadWorkbook } from "../../editor/editor";
import { canUndo, redo, runOps, undo } from "../../editor/history";
import { getSelection, select, selectRows, setSelection } from "../../editor/selection";
import { KIND, writeCell } from "../../model/column-store";
import { createSheet } from "../../model/sheet";
import type { CellRef, Merge } from "../../model/types";
import { createWorkbook } from "../../styles/create-workbook";
import { SheetGrid, type SheetGridHandle, type SheetGridProps } from "../grid/SheetGrid";

// 행 20px, 열 64px짜리 표에서 다섯 행과 네 열이 보이는 크기. jsdom에는 배치가 없다.
beforeEach(() => {
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(100);
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(256);
});
afterEach(() => vi.restoreAllMocks());

const TOO_LONG = "가".repeat(32_768);

/** A1부터 채운 문서를 그리고, 표 앞뒤에 앱의 입력 칸과 버튼을 둔다. */
async function setup(values: string[][] = [], { merges = [], ...props }: Partial<SheetGridProps> & { merges?: Merge[] } = {}) {
  const workbook = createWorkbook();
  workbook.sheets[0]!.merges = merges;
  const editor = createEditor(workbook);
  values.forEach((cells, row) => cells.forEach((value, col) => value && setCell(editor, { row, col }, value)));
  const onReject = vi.fn();
  const App = ({ isShown = true, now = editor }) => (
    <StrictMode>
      <input aria-label="검색" />
      {isShown && <SheetGrid editor={now} onReject={onReject} {...props} />}
      <button>받기</button>
      <button onMouseDown={(event) => event.preventDefault()}>굵게</button>
    </StrictMode>
  );
  const { rerender } = render(<App />);
  const user = userEvent.setup();
  await user.tab();
  await user.tab();
  const box = document.querySelector<HTMLTextAreaElement>(".sheet-editor")!;
  expect(document.activeElement).toBe(box);
  return {
    editor,
    user,
    box,
    onReject,
    rerender: (next: Parameters<typeof App>[0]) => rerender(<App {...next} />),
    at: () => box.getAttribute("aria-label"),
    isEditing: () => box.hasAttribute("data-editing"),
    text: (row: number, col: number) => cellText(editor.workbook, activeSheet(editor), row, col),
    value: (row: number, col: number) => cellValue(editor.workbook, activeSheet(editor), row, col),
    select: (to: CellRef) => act(() => select(editor, to)),
  };
}
const scroller = () => screen.getByRole("grid").closest<HTMLElement>(".sheet")!;

it("방향키로 옮기고 Shift+방향키로 범위를 바꾼다", async () => {
  const { user, at, editor } = await setup([], { merges: [{ r1: 1, c1: 1, r2: 2, c2: 2 }] });
  await user.keyboard("{ArrowDown}{ArrowRight}");
  expect([at(), getSelection(editor).range]).toEqual(["B2", { r1: 1, c1: 1, r2: 2, c2: 2 }]);
  await user.keyboard("{ArrowRight}");
  expect(at()).toBe("D2");
  await user.keyboard("{Shift>}{ArrowDown}{ArrowLeft}{/Shift}");
  expect([at(), getSelection(editor).range]).toEqual(["D2", { r1: 1, c1: 1, r2: 2, c2: 3 }]);
  await user.keyboard("{Control>}a{/Control}");
  expect(getSelection(editor).whole).toBe("all");
});

it("고르기만 할 때의 Tab은 표를 빠져나간다", async () => {
  const { user, at } = await setup();
  await user.tab();
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "받기" }));
  await user.tab({ shift: true });
  await user.tab({ shift: true });
  expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "검색" }));
  expect(at()).toBe("A1");
});

it("글자를 치면 덮어쓰고 Enter는 아래로, Tab은 오른쪽으로 간다", async () => {
  const { user, at, isEditing, text, value, box } = await setup([["앞", "12"]]);
  await user.keyboard("뒤");
  expect([isEditing(), box.value]).toEqual([true, "뒤"]);
  await user.keyboard("{Enter}");
  expect([isEditing(), box.value, at(), text(0, 0)]).toEqual([false, "", "A2", "뒤"]);
  await user.keyboard("1,234{Tab}");
  expect([at(), value(1, 0)]).toEqual(["B2", 1234]);
  await user.keyboard("x{Shift>}{Tab}{/Shift}y{Shift>}{Enter}{/Shift}");
  expect([at(), text(1, 1), text(1, 0)]).toEqual(["A1", "x", "y"]);
});

it("치다가 누른 방향키는 확정하고 옮기고, F2로 연 편집에서는 커서를 옮긴다", async () => {
  const { user, at, text } = await setup([["", "서울"]]);
  await user.keyboard("가{ArrowRight}");
  expect([at(), text(0, 0)]).toEqual(["B1", "가"]);
  await user.keyboard("{F2}{ArrowLeft}특별{Enter}");
  expect([at(), text(0, 1)]).toEqual(["B2", "서특별울"]);
});

it("편집 중의 Home과 End는 커서를 그 줄의 처음과 끝으로 옮긴다", async () => {
  const { user, box, isEditing, editor } = await setup();
  const [first, second] = ["첫 줄", "둘째 줄"];
  act(() => void setCell(editor, { row: 0, col: 0 }, `${first}\n${second}`));
  await user.keyboard("{F2}");
  const start = first.length + 1;
  const end = start + second.length;
  const press = async (keys: string) => {
    await user.keyboard(keys);
    return [box.selectionStart, box.selectionEnd, box.selectionDirection];
  };
  expect(await press("{Home}")).toEqual([start, start, "forward"]);
  expect(await press("{Home}")).toEqual([start, start, "forward"]);
  expect(await press("{End}{ArrowLeft}{Shift>}{Home}{/Shift}")).toEqual([start, end - 1, "backward"]);
  expect(await press("{Shift>}{End}{/Shift}")).toEqual([end - 1, end, "forward"]);
  box.setSelectionRange(0, 0);
  expect(await press("{Home}")).toEqual([0, 0, "forward"]);
  expect(await press("{End}")).toEqual([first.length, first.length, "forward"]);
  expect(await press("{PageDown}")).toEqual([first.length, first.length, "forward"]);
  expect(isEditing()).toBe(true);
});

it("Enter와 F2는 원래 글자로 편집을 열고, 고치지 않고 확정하면 바뀌지 않는다", async () => {
  const { user, at, isEditing, box, editor, value } = await setup();
  const sheet = activeSheet(editor);
  writeCell(sheet, 0, 0, KIND.number, 0.1 + 0.2, 0);
  writeCell(sheet, 1, 0, KIND.boolean, 1, 0);
  await user.keyboard("{Enter}");
  expect([at(), isEditing(), box.value, box.selectionStart]).toEqual(["A1", true, "0.30000000000000004", 19]);
  await user.keyboard("{Enter}{F2}{Enter}");
  expect([at(), value(0, 0), value(1, 0), canUndo(editor)]).toEqual(["A3", 0.1 + 0.2, true, false]);
});

it("Escape는 취소한다", async () => {
  const { user, at, isEditing, box, text } = await setup([["그대로"]]);
  await user.keyboard("버릴 글자{Escape}");
  expect([at(), isEditing(), box.value, text(0, 0)]).toEqual(["A1", false, "", "그대로"]);
});

it("Delete와 Backspace는 범위의 값을 지우고, 되돌리고 다시 한다", async () => {
  const { user, text } = await setup([["1", "2"], ["3", "4"]]);
  const all = () => [text(0, 0), text(0, 1), text(1, 0), text(1, 1)].join();
  await user.keyboard("{Shift>}{ArrowRight}{/Shift}{Delete}");
  expect(all()).toBe(",,3,4");
  await user.keyboard("{ArrowDown}{Backspace}");
  expect(all()).toBe(",,,4");
  await user.keyboard("{Control>}zz{/Control}");
  expect(all()).toBe("1,2,3,4");
  await user.keyboard("{Meta>}{Shift>}z{/Shift}{/Meta}{Control>}y{/Control}");
  expect(all()).toBe(",,,4");
});

it("PageDown은 한 화면을, Ctrl+Home과 End는 처음과 값이 든 끝을 오간다", async () => {
  const { user, at, editor } = await setup([["", "", ""], ["", "끝"], ["아래"]]);
  await user.keyboard("{PageDown}");
  expect([at(), scroller().scrollTop]).toEqual(["A6", 20]);
  await user.keyboard("{PageUp}{Control>}{End}{/Control}");
  expect(at()).toBe("B3");
  await user.keyboard("{Control>}{Shift>}{Home}{/Shift}{/Control}");
  expect([at(), getSelection(editor).range]).toEqual(["B3", { r1: 0, c1: 0, r2: 2, c2: 1 }]);
  await user.keyboard("{Control>}{Home}{/Control}");
  expect([at(), scroller().scrollTop]).toEqual(["A1", 0]);
});

it("옮긴 칸과 치기 시작한 칸을 보인다. 줄 전체는 그 줄 쪽으로만 스크롤한다", async () => {
  const { user, editor, select: pick } = await setup();
  await user.keyboard("{ArrowDown>5/}{ArrowRight>4/}");
  expect([scroller().scrollTop, scroller().scrollLeft]).toEqual([20, 64]);
  pick({ row: 40, col: 0 });
  // 앱이 고른 것은 스크롤하지 않는다.
  expect(scroller().scrollTop).toBe(20);
  await user.keyboard("가");
  expect([scroller().scrollTop, scroller().scrollLeft]).toEqual([720, 0]);
  await user.keyboard("{Escape}");
  act(() => selectRows(editor, 40));
  await user.keyboard("{Shift>}{ArrowDown}{/Shift}");
  expect([scroller().scrollTop, scroller().scrollLeft]).toEqual([740, 0]);
});

it("키로든 앱의 버튼으로든 되돌리거나 다시 하면 바뀐 칸을 보인다", async () => {
  const { user, editor, select: pick } = await setup();
  await user.keyboard("가{Enter}");
  const away = () => {
    pick({ row: 60, col: 9 });
    scroller().scrollTop = 1200;
  };
  for (const key of ["z", "y"]) {
    away();
    await user.keyboard(`{Control>}${key}{/Control}`);
    expect(scroller().scrollTop).toBe(0);
  }
  for (const command of [undo, redo]) {
    away();
    act(() => void command(editor));
    expect(scroller().scrollTop).toBe(0);
  }
});

it("화면보다 긴 병합으로 가면 시작을 보인다", async () => {
  const { user, at, select: pick } = await setup([], { merges: [{ r1: 10, c1: 0, r2: 30, c2: 0 }] });
  pick({ row: 9, col: 0 });
  await user.keyboard("{ArrowDown}");
  expect([at(), scroller().scrollTop]).toEqual(["A11", 120]);
});

it("표를 늘리는 붙여넣기 뒤에 붙인 자리를 보인다", async () => {
  const { user, text, editor, select: pick } = await setup();
  pick({ row: 99, col: 25 });
  await user.paste("가\t나\r\n다\t라\r\n");
  expect([text(99, 25), text(100, 26), activeSheet(editor).rowCount]).toEqual(["가", "라", 101]);
  expect(getSelection(editor).range).toEqual({ r1: 99, c1: 25, r2: 100, c2: 26 });
  expect([scroller().scrollTop, scroller().scrollLeft]).toEqual([1900, 1408]);
});

it("표에서 복사한 글자를 붙이고, 편집 중에는 입력 칸에 붙인다", async () => {
  const { user, text, editor, isEditing, onReject } = await setup([["1", "2"]], { merges: [{ r1: 4, c1: 0, r2: 4, c2: 1 }] });
  const copied = copy(editor, { r1: 0, c1: 0, r2: 0, c2: 1 });
  await user.keyboard("{ArrowDown}");
  await user.paste(copied);
  expect([text(1, 0), text(1, 1), isEditing()]).toEqual(["1", "2", false]);
  await user.keyboard("a");
  await user.paste("b\tc");
  expect(isEditing()).toBe(true);
  await user.keyboard("{Enter}");
  expect([text(1, 0), text(1, 1)]).toEqual(["ab\tc", "2"]);
  await user.keyboard("{ArrowDown>2/}");
  await user.paste(copied);
  expect(onReject.mock.calls).toEqual([[{ ok: false, code: "merge-conflict" }]]);
});

it("빈 칸을 복사해 둔 뒤 그림을 붙여도 값이 남는다", async () => {
  const { user, text, editor } = await setup([["지키던 값"]]);
  expect(copy(editor, { r1: 3, c1: 3, r2: 3, c2: 3 })).toBe("");
  // jsdom에는 `DataTransfer`가 없다. 그림을 붙일 때 Chromium이 주는 꼴이다.
  await user.paste({ types: ["Files"], getData: () => "" } as unknown as DataTransfer);
  expect(text(0, 0)).toBe("지키던 값");
  // 빈 칸을 바로 붙이면 지운다.
  await user.paste("");
  expect(text(0, 0)).toBe("");
});

it("거절된 글자는 입력 칸에 남고 옮기지 않는다", async () => {
  const { user, at, box, isEditing, onReject } = await setup();
  await user.keyboard("가");
  await user.paste(TOO_LONG);
  await user.keyboard("{Enter}");
  expect(onReject).toHaveBeenCalledExactlyOnceWith({ ok: false, code: "text-too-long" });
  expect([at(), isEditing(), box.value.length]).toEqual(["A1", true, 32_769]);
  await user.keyboard("{Escape}");
  expect(isEditing()).toBe(false);
});

it("앱의 버튼을 누르면 명령이 돌기 전에 확정한다. 버튼이 포커스를 막아도 같다", async () => {
  const { user, box, isEditing, text } = await setup();
  const seen: string[] = [];
  for (const name of ["받기", "굵게"]) screen.getByRole("button", { name }).addEventListener("click", () => seen.push(text(0, 0)));
  await user.keyboard("하나");
  await user.click(screen.getByRole("button", { name: "받기" }));
  expect([seen, isEditing()]).toEqual([["하나"], false]);
  act(() => box.focus());
  await user.keyboard("둘");
  await user.click(screen.getByRole("button", { name: "굵게" }));
  expect([seen, isEditing(), document.activeElement]).toEqual([["하나", "둘"], false, box]);
});

it("앱이 코드로 포커스를 옮겨도 확정한다", async () => {
  const { user, isEditing, text } = await setup();
  await user.keyboard("하나");
  act(() => screen.getByRole("textbox", { name: "검색" }).focus());
  expect([isEditing(), text(0, 0)]).toEqual([false, "하나"]);
});

it("앱의 저장 단축키보다 먼저 확정하고, 거절되면 앱에 넘기지 않는다", async () => {
  const { user, isEditing, text } = await setup();
  const saved: string[] = [];
  const onSave = (event: KeyboardEvent) => event.ctrlKey && event.key === "s" && saved.push(text(0, 0));
  document.addEventListener("keydown", onSave);
  await user.keyboard("새값{Control>}s{/Control}");
  expect([saved, isEditing()]).toEqual([["새값"], false]);
  await user.keyboard("가");
  await user.paste(TOO_LONG);
  await user.keyboard("{Control>}s{/Control}");
  expect([saved, isEditing()]).toEqual([["새값"], true]);
  document.removeEventListener("keydown", onSave);
});

it("표 자체가 포커스를 받으면 입력 칸으로 넘긴다", async () => {
  const { box } = await setup();
  act(() => box.blur());
  // jsdom은 스크롤 영역에 포커스를 주지 않아 받을 수 있게 만든다.
  scroller().tabIndex = -1;
  act(() => scroller().focus());
  expect(document.activeElement).toBe(box);
});

it("다른 창에 다녀와도 편집이 이어진다", async () => {
  const { user, box, isEditing, text } = await setup();
  await user.keyboard("앞");
  // 창이 포커스를 잃으면 `blur`는 오지만 `document.activeElement`는 그대로다.
  act(() => void box.dispatchEvent(new FocusEvent("focusout", { bubbles: true })));
  expect(isEditing()).toBe(true);
  await user.keyboard("뒤{Enter}");
  expect(text(0, 0)).toBe("앞뒤");
});

it("편집 중에 앱이 선택을 옮기면 고치던 칸에 넣는다", async () => {
  const { user, editor, at, isEditing, text, select: pick } = await setup();
  await user.keyboard("원래 칸");
  pick({ row: 3, col: 3 });
  expect([at(), isEditing(), text(0, 0), text(3, 3)]).toEqual(["D4", false, "원래 칸", ""]);

  const { workbook } = editor;
  const [first, second] = [workbook.sheets[0]!, createSheet("둘째", 10, 3)];
  act(() => void runOps(editor, [{ type: "sheets", sheets: [first, second] }]));
  await user.keyboard("첫 시트");
  act(() => setSelection(editor, { ...getSelection(editor), sheetId: second.id }));
  expect([getSelection(editor).sheetId, isEditing()]).toEqual([second.id, false]);
  expect([cellText(workbook, first, 3, 3), text(3, 2)]).toEqual(["첫 시트", ""]);
});

it("옮긴 뒤 확정이 거절되면 고치던 칸으로 돌아온다", async () => {
  const { user, at, isEditing, select: pick } = await setup();
  await user.keyboard("가");
  await user.paste(TOO_LONG);
  pick({ row: 3, col: 3 });
  expect([at(), isEditing()]).toEqual(["A1", true]);
});

it("고치던 칸이 없어지면 편집을 닫는다", async () => {
  const { user, editor, isEditing, box, onReject, select: pick } = await setup();
  pick({ row: 99, col: 0 });
  await user.keyboard("가");
  act(() => void runOps(editor, [{ type: "rows", sheetId: activeSheet(editor).id, at: 99, cut: 1 }]));
  expect([isEditing(), onReject.mock.calls]).toEqual([false, [[{ ok: false, code: "out-of-range" }]]]);

  await user.keyboard("나");
  const next = createWorkbook();
  act(() => loadWorkbook(editor, next));
  expect([isEditing(), box.value, canUndo(editor)]).toEqual([false, "", false]);
  expect(next.strings).toEqual([]);
});

it("표가 사라지거나 편집기가 바뀌어도 친 글자를 넣는다", async () => {
  const { user, text, box, isEditing, editor, rerender } = await setup();
  await user.keyboard("하나");
  const other = createEditor();
  rerender({ now: other });
  expect([text(0, 0), isEditing(), box.value]).toEqual(["하나", false, ""]);
  rerender({ now: editor });
  await user.keyboard("둘");
  rerender({ isShown: false });
  expect(text(0, 0)).toBe("둘");
  expect(undo(other)).toBe(false);
});

it("표 밖의 입력 칸에서 친 키는 건드리지 않는다", async () => {
  const { user, at, text } = await setup([["그대로"]]);
  const search = screen.getByRole<HTMLInputElement>("textbox", { name: "검색" });
  await user.click(search);
  await user.keyboard("ab{ArrowLeft}{Backspace}{Enter}");
  await user.paste("x\ty");
  expect([search.value, at(), text(0, 0)]).toEqual(["x\tyb", "A1", "그대로"]);
});

it("손잡이로 치던 글자를 확정하고 표로 돌아온다", async () => {
  const ref = createRef<SheetGridHandle>();
  const { user, box, text, isEditing, onReject } = await setup([], { ref });
  expect(ref.current!.commitEdit()).toBe(true);
  const commitEdit = () => {
    let done;
    act(() => void (done = ref.current!.commitEdit()));
    return done;
  };
  await user.keyboard("서울");
  expect([commitEdit(), text(0, 0), isEditing()]).toEqual([true, "서울", false]);

  await user.click(screen.getByRole("button", { name: "받기" }));
  expect(document.activeElement).not.toBe(box);
  ref.current!.focus();
  expect(document.activeElement).toBe(box);

  await user.keyboard("부산");
  box.value = TOO_LONG;
  expect([commitEdit(), text(0, 0), isEditing()]).toEqual([false, "서울", true]);
  expect(onReject).toHaveBeenLastCalledWith({ ok: false, code: "text-too-long" });
});

it("손잡이는 방금 고른 칸도, 이미 그린 칸도 보인다", async () => {
  const ref = createRef<SheetGridHandle>();
  const { editor } = await setup([], { ref });
  const scrolled = () => [scroller().scrollTop, scroller().scrollLeft];
  const next = createSheet("둘째", 300, 40);
  editor.workbook.sheets.push(next);
  // 시트를 바꾸면 표가 스크롤을 처음으로 돌린다. 보이기는 그 뒤여야 하고, 새 시트의 크기로 세어야 한다.
  act(() => {
    setSelection(editor, { sheetId: next.id, anchor: { row: 200, col: 30 }, focus: { row: 200, col: 30 }, whole: "none" });
    ref.current!.reveal();
  });
  expect(scrolled()).toEqual([201 * 20 - 100, 31 * 64 - 256]);

  act(() => selectRows(editor, 50));
  expect(scrolled()).toEqual([3920, 1728]);
  // 줄 전체는 그 줄 쪽으로만 간다.
  act(() => ref.current!.reveal());
  expect(scrolled()).toEqual([1000, 1728]);
});

it("손잡이를 상태에 담아도 다시 그리기가 되풀이되지 않는다", () => {
  const seen: (SheetGridHandle | null)[] = [];
  const editor = createEditor();
  function App() {
    const [handle, setHandle] = useState<SheetGridHandle | null>(null);
    seen.push(handle);
    return <SheetGrid editor={editor} ref={setHandle} />;
  }
  render(<App />);
  act(() => select(editor, { row: 1, col: 1 }));
  expect(new Set(seen).size).toBe(2);
});
