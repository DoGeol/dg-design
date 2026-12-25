import { expect, it } from "vitest";
import { createEditor } from "../../editor/editor";
import { canUndo, undo } from "../../editor/history";
import { select, selectAll, selectRows } from "../../editor/selection";
import { colPx, rowPx } from "../../model/size";
import { createWorkbook } from "../../styles/create-workbook";
import { setColumnWidth, setRowHeight } from "./size";

function start() {
  const editor = createEditor(createWorkbook());
  return { editor, sheet: editor.workbook.sheets[0]! };
}

it("준 px가 그대로 화면의 px가 된다", () => {
  const { editor, sheet } = start();
  for (let px = 1; px <= 546; px++) {
    setRowHeight(editor, px, 0);
    setColumnWidth(editor, px, 0);
    expect([rowPx(sheet.rowHeight[0]!), colPx(sheet.colWidth[0]!)]).toEqual([px, px]);
  }
  // Excel이 64px 열에 적는 값
  setColumnWidth(editor, 64, 0);
  expect(sheet.colWidth[0]).toBe(9.140625);
});

it("줄을 안 주면 선택한 줄, 시작만 주면 한 줄이다. 한 번에 되돌린다", () => {
  const { editor, sheet } = start();
  selectRows(editor, 2, 3);
  setRowHeight(editor, 40);
  expect([...sheet.rowHeight.slice(1, 6)]).toEqual([0, 30, 30, 30, 0]);
  undo(editor);
  expect([...sheet.rowHeight.slice(1, 6)]).toEqual([0, 0, 0, 0, 0]);
  setRowHeight(editor, 40, 7);
  expect([...sheet.rowHeight.slice(6, 9)]).toEqual([0, 30, 0]);

  select(editor, { r1: 0, c1: 3, r2: 5, c2: 1 });
  setColumnWidth(editor, 70);
  expect([...sheet.colWidth.slice(0, 5)].map((width) => Number.isNaN(width))).toEqual([true, false, false, false, true]);
  selectAll(editor);
  setColumnWidth(editor, 70);
  expect([sheet.colWidth[0], sheet.colWidth[25], sheet.colWidth[26]]).toEqual([10, 10, NaN]);
});

it("Excel의 끝보다 크면 끝에 맞춘다", () => {
  const { editor, sheet } = start();
  setRowHeight(editor, 9999, 0);
  setColumnWidth(editor, 9999, 0);
  expect([sheet.rowHeight[0], sheet.colWidth[0]]).toEqual([409.5, 255]);
});

it("할 수 없으면 바꾸지 않고 이유를 준다", () => {
  const { editor, sheet } = start();
  const before = structuredClone(sheet);
  for (const px of [0, -5, 0.4, NaN]) expect(setRowHeight(editor, px, 0)).toEqual({ ok: false, code: "out-of-range" });
  for (const [at, count] of [[100, 1], [-1, 1], [99, 2], [0, 0], [0.5, 1]] as const)
    expect(setRowHeight(editor, 20, at, count)).toEqual({ ok: false, code: "out-of-range" });
  expect(setColumnWidth(editor, 20, 26)).toEqual({ ok: false, code: "out-of-range" });

  // 전체 높이의 한계: 16,777,216px
  sheet.rowCount = 40_000;
  sheet.rowHeight = new Float64Array(40_000);
  expect(setRowHeight(editor, 500, 0, 40_000)).toEqual({ ok: false, code: "limit-exceeded" });
  expect(sheet.rowHeight.every((height) => height === 0)).toBe(true);
  expect([canUndo(editor), sheet.colWidth]).toEqual([false, before.colWidth]);
});
