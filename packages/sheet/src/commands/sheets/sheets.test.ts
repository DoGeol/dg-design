import { describe, expect, it, vi } from "vitest";
import { createEditor, subscribe } from "../../editor/editor";
import { canUndo, redo, undo } from "../../editor/history";
import { getActiveSheet, getSelection, select } from "../../editor/selection";
import { createSheet } from "../../model/sheet";
import type { Editor, Workbook } from "../../model/types";
import { open, roundTrip } from "../../roundtrip/round-trip";
import { sampleBook } from "../../roundtrip/sample-book";
import { differences } from "../../roundtrip/same-document";
import { createWorkbook } from "../../styles/create-workbook";
import { READABLE } from "../../testing/fixtures";
import { zipFixture } from "../../testing/zip-fixture";
import { getDropped } from "../../xlsx-read/read";
import { setCell } from "../values/set-cell";
import { addSheet, removeSheet, renameSheet, selectSheet } from "./sheets";

const names = (editor: Editor) => editor.workbook.sheets.map(({ name }) => name);
const idOf = (editor: Editor, name: string) => editor.workbook.sheets.find((sheet) => sheet.name === name)!.id;
const activeName = (editor: Editor) => editor.workbook.sheets.find(({ id }) => id === getActiveSheet(editor))!.name;
const snapshot = (workbook: Workbook): Workbook => ({ ...workbook, sheets: structuredClone(workbook.sheets) });

function start(...sheetNames: string[]) {
  const workbook = createWorkbook();
  workbook.sheets = sheetNames.map((name) => createSheet(name));
  return createEditor(workbook);
}

/** 거절되면 문서·선택·기록이 그대로고 알림도 없다. */
function expectRejected(editor: Editor, run: () => unknown, code: string): void {
  const before = snapshot(editor.workbook);
  const [selection, undoable] = [getSelection(editor), canUndo(editor)];
  const listener = vi.fn();
  const stop = subscribe(editor, listener);
  expect(run()).toEqual({ ok: false, code });
  stop();
  expect(differences(editor.workbook, before)).toEqual([]);
  expect(editor.workbook.sheets.map(({ id }) => id)).toEqual(before.sheets.map(({ id }) => id));
  expect(getSelection(editor)).toBe(selection);
  expect(canUndo(editor)).toBe(undoable);
  expect(listener).not.toHaveBeenCalled();
}

describe("더하기", () => {
  it("지금 시트 바로 뒤에 더하고 고른다. 되돌리면 보던 칸으로 온다", () => {
    const editor = start("하나", "둘");
    select(editor, { row: 3, col: 2 });
    const result = addSheet(editor, "새것");
    expect(result).toEqual({ ok: true, sheetId: idOf(editor, "새것") });
    expect(names(editor)).toEqual(["하나", "새것", "둘"]);
    expect(getSelection(editor)).toMatchObject({ sheetId: idOf(editor, "새것"), active: { row: 0, col: 0 } });

    setCell(editor, { row: 0, col: 0 }, "글자");
    const edited = snapshot(editor.workbook);
    undo(editor);
    undo(editor);
    expect(names(editor)).toEqual(["하나", "둘"]);
    expect(getSelection(editor)).toMatchObject({ sheetId: idOf(editor, "하나"), active: { row: 3, col: 2 } });
    redo(editor);
    redo(editor);
    expect(differences(editor.workbook, edited)).toEqual([]);
    expect(activeName(editor)).toBe("새것");
  });

  it("이름을 안 주면 겹치지 않는 이름을 만든다", () => {
    const editor = start("sheet1", "Sheet3");
    addSheet(editor);
    addSheet(editor);
    expect(names(editor)).toEqual(["sheet1", "Sheet2", "Sheet4", "Sheet3"]);
  });

  it("할 수 없으면 바꾸지 않는다", () => {
    const editor = start("Data");
    for (const name of ["", "가".repeat(32), "a/b", "'a"]) expectRejected(editor, () => addSheet(editor, name), "invalid-sheet-name");
    expectRejected(editor, () => addSheet(editor, "data"), "duplicate-sheet-name");
    const full = start(...Array.from({ length: 1000 }, (_, i) => `${i}`));
    expect(addSheet(full)).toEqual({ ok: false, code: "limit-exceeded" });
    expect([full.workbook.sheets.length, activeName(full), canUndo(full)]).toEqual([1000, "0", false]);
  });
});

describe("지우기", () => {
  it("되돌리면 값·서식·병합과 순서, 보던 칸이 돌아온다", () => {
    const editor = createEditor(sampleBook());
    const before = snapshot(editor.workbook);
    const { id } = editor.workbook.sheets[0]!;
    select(editor, { row: 21, col: 1 });
    const selection = getSelection(editor);
    expect(removeSheet(editor, id)).toEqual({ ok: true });
    expect(names(editor)).toEqual(before.sheets.slice(1).map(({ name }) => name));
    undo(editor);
    expect(differences(editor.workbook, before)).toEqual([]);
    expect(editor.workbook.sheets[0]!.id).toBe(id);
    expect(getSelection(editor)).toEqual(selection);
    redo(editor);
    expect(names(editor)).toEqual(before.sheets.slice(1).map(({ name }) => name));
  });

  it("고른 시트를 지우면 다음, 없으면 앞 시트로 간다. 다른 시트를 지우면 선택은 그대로다", () => {
    const editor = start("하나", "둘", "셋", "넷");
    selectSheet(editor, idOf(editor, "둘"));
    select(editor, { row: 5, col: 5 });
    removeSheet(editor, idOf(editor, "하나"));
    expect([activeName(editor), getSelection(editor).active]).toEqual(["둘", { row: 5, col: 5 }]);
    removeSheet(editor, idOf(editor, "둘"));
    expect([activeName(editor), getSelection(editor).active]).toEqual(["셋", { row: 0, col: 0 }]);
    selectSheet(editor, idOf(editor, "넷"));
    removeSheet(editor, idOf(editor, "넷"));
    expect(activeName(editor)).toBe("셋");
  });

  it("마지막 한 장과 없는 시트는 못 지운다", () => {
    const editor = start("하나");
    expectRejected(editor, () => removeSheet(editor, getActiveSheet(editor)), "last-sheet");
    expectRejected(editor, () => removeSheet(editor, -1), "out-of-range");
  });
});

describe("이름 바꾸기", () => {
  it("고르지 않은 시트도 바꾸고, 되돌리고 다시 한다", () => {
    const editor = start("하나", "data");
    const id = idOf(editor, "data");
    // 대소문자만 바꾸는 것은 자기 이름과 겹치는 것이 아니다
    expect(renameSheet(editor, id, "Data")).toEqual({ ok: true });
    expect([names(editor), activeName(editor)]).toEqual([["하나", "Data"], "하나"]);
    undo(editor);
    expect(names(editor)).toEqual(["하나", "data"]);
    redo(editor);
    expect(names(editor)).toEqual(["하나", "Data"]);
  });

  it("같은 이름이면 기록을 남기지 않는다", () => {
    const editor = start("하나");
    expect(renameSheet(editor, getActiveSheet(editor), "하나")).toEqual({ ok: true });
    expect(canUndo(editor)).toBe(false);
  });

  it("할 수 없으면 바꾸지 않는다", () => {
    const editor = start("하나", "Data");
    const id = idOf(editor, "하나");
    for (const name of ["", "가".repeat(32), "a:b", "a'"]) expectRejected(editor, () => renameSheet(editor, id, name), "invalid-sheet-name");
    expectRejected(editor, () => renameSheet(editor, id, "DATA"), "duplicate-sheet-name");
    expectRejected(editor, () => renameSheet(editor, -1, "새것"), "out-of-range");
  });
});

it("고르기는 A1으로 가고 실행 취소에 남지 않는다. 없는 시트면 그대로다", () => {
  const editor = start("하나", "둘");
  const events: string[] = [];
  subscribe(editor, ({ type }) => events.push(type));
  selectSheet(editor, idOf(editor, "둘"));
  expect([activeName(editor), getSelection(editor).active, canUndo(editor)]).toEqual(["둘", { row: 0, col: 0 }, false]);
  selectSheet(editor, -1);
  expect([activeName(editor), events]).toEqual(["둘", ["selection"]]);
});

it("시트를 고친 문서를 받아 다시 읽으면 같다", async () => {
  const styles = String(READABLE.colsRows["xl/styles.xml"]);
  const editor = createEditor(await open(zipFixture(READABLE.colsRows)));
  renameSheet(editor, idOf(editor, "줄"), "가".repeat(31));
  addSheet(editor, `새 & <시트> "1"`);
  setCell(editor, { row: 1, col: 1 }, "남는 글자");
  addSheet(editor, "지울 시트");
  setCell(editor, { row: 0, col: 0 }, "지운 글자");
  removeSheet(editor, idOf(editor, "지울 시트"));
  removeSheet(editor, idOf(editor, "숨긴 기본 행"));
  const { again } = await roundTrip(editor.workbook, styles);
  expect(again.sheets.map(({ name }) => name)).toEqual(["가".repeat(31), `새 & <시트> "1"`]);
  // 지운 시트의 글자는 파일에 남지 않는다
  expect(again.strings).toContain("남는 글자");
  expect(again.strings).not.toContain("지운 글자");
  undo(editor);
  undo(editor);
  const { again: restored } = await roundTrip(editor.workbook, styles);
  expect(restored.sheets).toHaveLength(4);
  expect(restored.strings).toContain("지운 글자");
});

it("지운 시트의 빠지는 것은 알리지 않는다", async () => {
  const editor = createEditor(await open(zipFixture(READABLE.formulas)));
  const lost = getDropped(editor.workbook).find((item) => item.sheetId !== undefined)!;
  addSheet(editor);
  removeSheet(editor, lost.sheetId!);
  expect(getDropped(editor.workbook).some((item) => item.sheetId === lost.sheetId)).toBe(false);
  undo(editor);
  expect(getDropped(editor.workbook)).toContainEqual(lost);
});
