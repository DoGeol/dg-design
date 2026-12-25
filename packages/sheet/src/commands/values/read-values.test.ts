import { expect, it, vi } from "vitest";
import { createEditor, subscribe } from "../../editor/editor";
import { getActiveSheet } from "../../editor/selection";
import { createSheet } from "../../model/sheet";
import { createWorkbook } from "../../styles/create-workbook";
import { derive } from "../../styles/derive";
import { clearRange } from "./clear";
import { getDisplayTexts, getSheets, getUsedRange, getValues } from "./read-values";
import { setCell } from "./set-cell";

function start() {
  const workbook = createWorkbook();
  const sheet = workbook.sheets[0]!;
  sheet.colFormat[2] = derive(workbook.styles, 0, { numberFormat: { kind: "date" } })!;
  const editor = createEditor(workbook);
  setCell(editor, { row: 1, col: 1 }, "이름");
  setCell(editor, { row: 1, col: 2 }, "2026-12-24 13:30");
  setCell(editor, { row: 3, col: 1 }, "12.50%");
  return { editor, workbook, id: getActiveSheet(editor) };
}

it("범위를 안 주면 쓰인 범위를 읽는다. 날짜는 Date다", () => {
  const { workbook, id } = start();
  expect(getUsedRange(workbook, id)).toEqual({ r1: 1, c1: 1, r2: 3, c2: 2 });
  expect(getValues(workbook, id)).toEqual([["이름", new Date(2026, 11, 24, 13, 30)], [null, null], [0.125, null]]);
  expect(getDisplayTexts(workbook, id)).toEqual([["이름", "2026-12-24"], ["", ""], ["12.50%", ""]]);
});

it("범위를 주면 그 모양대로 준다. 표 밖은 빈 칸이다", () => {
  const { workbook, id } = start();
  expect(getValues(workbook, id, { r1: 3, c1: 0, r2: 3, c2: 1 })).toEqual([[null, 0.125]]);
  expect(getValues(workbook, id, { r1: 99, c1: 25, r2: 100, c2: 26 })).toEqual([[null, null], [null, null]]);
});

it("값이 없는 시트와 없는 시트는 비어 있다", () => {
  const { workbook } = start();
  const blank = createSheet("빈 시트");
  workbook.sheets.push(blank);
  for (const id of [blank.id, -1]) expect([getUsedRange(workbook, id), getValues(workbook, id), getDisplayTexts(workbook, id)]).toEqual([null, [], []]);
  expect(getSheets(workbook).map(({ name, rowCount, colCount }) => [name, rowCount, colCount])).toEqual([
    ["Sheet1", 100, 26],
    ["빈 시트", 100, 26],
  ]);
});

it("값이 바뀌면 알림을 받고, 그 안에서 새 값을 읽는다", () => {
  const { editor, workbook, id } = start();
  const seen: unknown[] = [];
  const listener = vi.fn(() => seen.push(getValues(workbook, id, { r1: 1, c1: 1, r2: 1, c2: 1 })[0]![0]));
  subscribe(editor, listener);
  setCell(editor, { row: 1, col: 1 }, "새 이름");
  setCell(editor, { row: 1, col: 1 }, "새 이름");
  clearRange(editor, { r1: 1, c1: 1, r2: 1, c2: 1 });
  expect(seen).toEqual(["새 이름", null]);
  expect(listener).toHaveBeenCalledWith({ type: "document" });
});
