import { act, render, screen, within } from "@testing-library/react";
import { StrictMode, useLayoutEffect } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createEditor, loadWorkbook } from "../../editor/editor";
import { runOps } from "../../editor/history";
import { select, selectColumns } from "../../editor/selection";
import { KIND, writeCell } from "../../model/column-store";
import { createSheet } from "../../model/sheet";
import type { Merge } from "../../model/types";
import { addString } from "../../model/workbook";
import { createWorkbook } from "../../styles/create-workbook";
import { derive } from "../../styles/derive";
import { DEFAULT_STYLES, parseStyles } from "../../styles/parse";
import { SheetGrid } from "./SheetGrid";

/** 칸 글자는 `{ "행,열": 글자 }`로 준다. */
function book(texts: Record<string, string> = {}, merges: Merge[] = []) {
  const workbook = createWorkbook();
  const sheet = workbook.sheets[0]!;
  sheet.merges = merges;
  for (const [at, text] of Object.entries(texts)) {
    const [row, col] = at.split(",").map(Number);
    writeCell(sheet, row!, col!, KIND.text, addString(workbook, text), 0);
  }
  return workbook;
}

/** 화면에 없으면 null. 행·열 번호는 머리글을 1로 센다. */
const cellAt = (row: number, col: number) =>
  document.querySelector<HTMLElement>(`[aria-rowindex="${row + 2}"] > [role="gridcell"][aria-colindex="${col + 2}"]`);
const drawnRows = () => screen.getAllByRole("rowheader").map((head) => Number(head.textContent));
const scroller = () => screen.getByRole("grid").closest<HTMLElement>(".sheet")!;

// 행 20px, 열 64px짜리 표에서 다섯 행과 네 열이 보이는 크기. jsdom에는 배치가 없다.
beforeEach(() => {
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(100);
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(256);
});
afterEach(() => vi.restoreAllMocks());

it("표의 크기와 칸의 행·열 번호를 알린다", () => {
  render(<SheetGrid editor={createEditor(book({ "0,0": "지역", "1,2": "서울" }))} aria-label="매출" />);
  const grid = screen.getByRole("grid", { name: "매출" });
  expect(grid).toHaveProperty("ariaMultiSelectable", "true");
  expect([grid.getAttribute("aria-rowcount"), grid.getAttribute("aria-colcount")]).toEqual(["101", "27"]);
  expect(within(grid).getAllByRole("columnheader").map((head) => head.textContent)).toEqual(["", "A", "B", "C", "D", "E", "F", "G"]);
  const row = within(grid).getByRole("row", { name: /서울/ });
  expect(row.getAttribute("aria-rowindex")).toBe("3");
  expect(within(row).getByRole("rowheader").textContent).toBe("2");
  expect(within(row).getByRole("gridcell", { name: "서울" }).getAttribute("aria-colindex")).toBe("4");
  // grid의 자식은 row뿐이다.
  expect([...grid.children].every((child) => child.getAttribute("role") === "row")).toBe(true);
});

it("cornerLabel이 모서리 칸의 이름이 된다", () => {
  render(<SheetGrid editor={createEditor()} cornerLabel="전체 선택" />);
  expect(screen.getByRole("columnheader", { name: "전체 선택" }).getAttribute("aria-colindex")).toBe("1");
});

it("병합은 왼쪽 위 칸 하나로 그린다", () => {
  render(<SheetGrid editor={createEditor(book({ "1,1": "합친 칸" }, [{ r1: 1, c1: 1, r2: 3, c2: 2 }]))} />);
  const merged = cellAt(1, 1)!;
  expect(merged.textContent).toBe("합친 칸");
  expect([merged.getAttribute("aria-rowspan"), merged.getAttribute("aria-colspan")]).toEqual(["3", "2"]);
  expect([merged.style.left, merged.style.width, merged.style.height]).toEqual(["64px", "128px", "60px"]);
  expect([cellAt(1, 2), cellAt(2, 1), cellAt(3, 2)]).toEqual([null, null, null]);
  expect(cellAt(2, 0)!.hasAttribute("aria-rowspan")).toBe(false);
});

it("보이는 행만 그리고, 위에서 걸친 병합은 그 행을 따로 그린다", () => {
  render(<SheetGrid editor={createEditor(book({ "2,0": "긴 병합" }, [{ r1: 2, c1: 0, r2: 60, c2: 0 }]))} />);
  // 보이는 행 뒤로 6행을 더 그린다.
  expect(drawnRows()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  const scrollTo = (top: number) =>
    act(() => {
      scroller().scrollTop = top;
      scroller().dispatchEvent(new Event("scroll"));
    });
  scrollTo(800);
  expect(drawnRows()).toEqual([3, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52]);
  expect(cellAt(2, 0)!.textContent).toBe("긴 병합");
  expect([cellAt(2, 1), cellAt(40, 0)]).toEqual([null, null]);
  scrollTo(1700);
  expect(cellAt(2, 0)).toBeNull();
});

it("한 화면의 두 표는 저마다 자기 활성 칸을 가리킨다", () => {
  render(
    <>
      <SheetGrid editor={createEditor()} aria-label="왼쪽" />
      <SheetGrid editor={createEditor()} aria-label="오른쪽" />
    </>,
  );
  for (const grid of screen.getAllByRole("grid")) {
    const input = within(grid.closest<HTMLElement>(".sheet")!).getByRole("textbox");
    expect(input.getAttribute("aria-controls")).toBe(grid.id);
    expect(grid.contains(document.getElementById(input.getAttribute("aria-activedescendant")!))).toBe(true);
  }
});

it("줄바꿈이 꺼진 칸은 공백을 지키고 한 줄로, 켜진 칸은 여러 줄로 그린다", () => {
  const workbook = book({ "0,0": "  가\n나", "0,1": "가\n나" });
  workbook.sheets[0]!.cols[1]!.s[0] = derive(workbook.styles, 0, { wrap: true })!;
  render(<SheetGrid editor={createEditor(workbook)} />);
  expect([cellAt(0, 0)!.textContent, cellAt(0, 1)!.textContent]).toEqual(["  가 나", "가\n나"]);
});

it("선택이 바뀌면 고른 칸과 머리글, 활성 칸의 주소가 바뀐다", () => {
  const editor = createEditor(book({}, [{ r1: 4, c1: 4, r2: 5, c2: 5 }]));
  render(<SheetGrid editor={editor} />);
  const selected = () => screen.getAllByRole("gridcell", { selected: true }).map((cell) => cell.id.split("-").slice(-2).join());
  const heads = () => [...document.querySelectorAll(".is-selected")].map((head) => head.textContent);
  const input = screen.getByRole("textbox", { name: "A1" });
  expect(selected()).toEqual(["0,0"]);

  act(() => select(editor, { r1: 2, c1: 2, r2: 1, c2: 1 }));
  expect(selected()).toEqual(["1,1", "1,2", "2,1", "2,2"]);
  expect(heads()).toEqual(["B", "C", "2", "3"]);
  expect(input.getAttribute("aria-label")).toBe("C3");
  expect(document.getElementById(input.getAttribute("aria-activedescendant")!)).toBe(cellAt(2, 2));

  // 병합의 가려진 칸을 골라도 왼쪽 위 칸이 활성이고, 표시는 병합 전체다.
  act(() => select(editor, { row: 5, col: 5 }));
  expect(selected()).toEqual(["4,4"]);
  expect(input.getAttribute("aria-label")).toBe("E5");
  const active = document.querySelector<HTMLElement>(".sheet-active")!.style;
  expect([active.left, active.top, active.width, active.height]).toEqual(["256px", "80px", "128px", "40px"]);

  act(() => selectColumns(editor, 1));
  expect(document.querySelector<HTMLElement>(".sheet-range")!.style.height).toBe("2000px");
});

it("문서가 바뀌면 값과 크기를 다시 그린다", () => {
  const editor = createEditor(book({ "0,0": "앞" }));
  render(<SheetGrid editor={editor} />);
  const { workbook } = editor;
  const sheetId = workbook.sheets[0]!.id;
  act(() => {
    const v = Float64Array.of(addString(workbook, "뒤"));
    runOps(editor, [
      { type: "cells", sheetId, row: 0, col: 0, columns: [{ v }] },
      { type: "size", sheetId, axis: "row", at: 0, sizes: Float64Array.of(30) },
    ]);
  });
  expect(cellAt(0, 0)!.textContent).toBe("뒤");
  expect(cellAt(1, 0)!.parentElement!.style.top).toBe("40px");
});

it("다른 문서를 열면 처음 자리에서 보인다", () => {
  const editor = createEditor(book({ "0,0": "처음 문서" }));
  render(<SheetGrid editor={editor} />);
  scroller().scrollTop = 800;
  scroller().scrollLeft = 300;
  const next = book({ "0,0": "다음 문서" });
  next.sheets.push(createSheet("둘째", 10, 3));
  act(() => loadWorkbook(editor, next));
  expect([scroller().scrollTop, scroller().scrollLeft]).toEqual([0, 0]);
  expect(cellAt(0, 0)!.textContent).toBe("다음 문서");
});

it("표가 구독하기 전에 바뀐 문서도 그린다", () => {
  const editor = createEditor();
  const { workbook } = editor;
  function App() {
    useLayoutEffect(() => {
      const sheetId = workbook.sheets[0]!.id;
      const columns = [{ k: Uint8Array.of(KIND.number), v: Float64Array.of(7) }];
      runOps(editor, [
        { type: "cells", sheetId, row: 0, col: 0, columns },
        { type: "size", sheetId, axis: "row", at: 0, sizes: Float64Array.of(30) },
      ]);
    }, []);
    return <SheetGrid editor={editor} />;
  }
  render(<App />);
  expect(cellAt(0, 0)!.textContent).toBe("7");
  expect(cellAt(0, 0)!.parentElement!.style.height).toBe("40px");
});

it("편집기를 바꾸면 새 편집기를 따른다", () => {
  const [first, second] = [createEditor(book({ "0,0": "하나" })), createEditor(book({ "0,0": "둘" }))];
  const { rerender } = render(<SheetGrid editor={first} />, { wrapper: StrictMode });
  rerender(<SheetGrid editor={second} />);
  expect(cellAt(0, 0)!.textContent).toBe("둘");
  act(() => select(first, { row: 3, col: 3 }));
  expect(screen.getByRole("textbox").getAttribute("aria-label")).toBe("A1");
  act(() => select(second, { row: 1, col: 1 }));
  expect(screen.getByRole("textbox").getAttribute("aria-label")).toBe("B2");
});

it("파일의 글자와 글꼴 이름은 HTML이나 다른 스타일이 되지 않는다", () => {
  const html = `<img src=x onerror="alert(1)"><script>alert(1)</script>`;
  const workbook = book({ "0,0": html });
  workbook.styles = parseStyles(
    DEFAULT_STYLES.replace("</fonts>", `<font><sz val="11"/><name val="a&quot;;}position:fixed;x:url(//x)"/></font></fonts>`).replace(
      "</cellXfs>",
      `<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0"/></cellXfs>`,
    ),
    null,
  );
  workbook.sheets[0]!.cols[0]!.s[0] = 1;
  render(<SheetGrid editor={createEditor(workbook)} />);
  const cell = cellAt(0, 0)!;
  expect([...cell.childNodes].map((node) => [node.nodeType, node.textContent])).toEqual([[Node.TEXT_NODE, html]]);
  expect(document.querySelector("img, script")).toBeNull();
  expect(cell.style.position).toBe("");
  expect(cell.style.left).toBe("0px");
});
