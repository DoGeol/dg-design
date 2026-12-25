import { beforeEach, describe, expect, it } from "vitest";
import { createEditor } from "../editor/editor";
import { canUndo, undo } from "../editor/history";
import { extendSelection, getSelection, select, selectColumns, selectRows } from "../editor/selection";
import { parseCell, parseRange, rangeName } from "../model/address";
import type { Editor } from "../model/types";
import { createWorkbook } from "../styles/create-workbook";
import { getFormat } from "./format/get-format";
import { setFormat } from "./format/set-format";
import { mergeCells, unmergeCells } from "./structure/merge";
import { clearRange } from "./values/clear";
import { copy, cut, paste } from "./values/clipboard";
import { getDisplayTexts } from "./values/read-values";
import { setCell } from "./values/set-cell";

let editor: Editor;
const texts = () => getDisplayTexts(editor.workbook, getSelection(editor).sheetId, parseRange("A1:D4")!).map((row) => row.join("|"));
const merges = () => editor.workbook.sheets[0]!.merges.map(rangeName);
const active = () => getSelection(editor).active;

/** 1행은 A1:D1을 합친 제목, 2행은 A2:B2와 C2:D2를 합친 묶음 제목, 그 아래는 값이다. */
beforeEach(() => {
  editor = createEditor(createWorkbook());
  const cells = { A1: "제목", A2: "앞", C2: "뒤", A3: "1", B3: "2", C3: "3", D3: "4", A4: "5", D4: "8" };
  for (const [ref, text] of Object.entries(cells)) setCell(editor, parseCell(ref)!, text);
  for (const range of ["A1:D1", "A2:B2", "C2:D2"]) mergeCells(editor, parseRange(range)!);
});

describe("제목이 병합된 표에서 머리글로 고르기", () => {
  it("열 하나를 지워도 제목과 다른 열이 남는다", () => {
    selectColumns(editor, 3);
    expect(rangeName(getSelection(editor).range)).toBe("D1:D100");
    clearRange(editor);
    expect(texts()).toEqual(["제목|||", "앞||뒤|", "1|2|3|", "5|||"]);
    undo(editor);
    expect(cut(editor)).toMatch(/^\n\n4\n8\n/);
    expect(texts()).toEqual(["제목|||", "앞||뒤|", "1|2|3|", "5|||"]);
  });

  it("행 하나를 지워도 세로로 병합된 다른 행이 남는다", () => {
    mergeCells(editor, parseRange("A3:A4")!);
    selectRows(editor, 3);
    expect([rangeName(getSelection(editor).range), active()]).toEqual(["A4:Z4", parseCell("B4")]);
    clearRange(editor);
    expect(texts().slice(2)).toEqual(["1|2|3|4", "|||"]);
  });

  it("서식은 고른 열에만 준다", () => {
    selectColumns(editor, 3);
    setFormat(editor, { bold: true });
    expect(["A1", "C2", "C3", "D3"].map((ref) => getFormat(editor, parseCell(ref)!).bold)).toEqual([false, false, false, true]);
    // 버튼의 눌림 상태도 고른 열의 것이다
    expect(getFormat(editor).bold).toBe(true);
  });

  it("활성 셀은 앞 열에서 시작한 병합을 건너뛴 첫 칸이다", () => {
    selectColumns(editor, 3);
    expect(active()).toEqual(parseCell("D3"));
    // C2:D2는 고른 줄 안에서 시작한다
    selectColumns(editor, 2);
    expect(active()).toEqual(parseCell("C2"));
    selectColumns(editor, 0);
    expect(active()).toEqual(parseCell("A1"));
    // 거꾸로 끌어 D에서 C로
    selectColumns(editor, 3);
    extendSelection(editor, 0, -1);
    expect([rangeName(getSelection(editor).range), active()]).toEqual(["C1:D100", parseCell("C2")]);
  });

  it("줄이 통째로 덮였으면 병합의 왼쪽 위 칸이다", () => {
    unmergeCells(editor, parseRange("A1:D2")!);
    mergeCells(editor, parseRange("A1:B100")!);
    selectColumns(editor, 1);
    expect(active()).toEqual(parseCell("A1"));
  });

  it("병합을 가로지르는 줄은 합치지 않는다. 푸는 것은 된다", () => {
    select(editor, parseCell("A1")!);
    selectColumns(editor, 3);
    const before = texts();
    expect(mergeCells(editor)).toEqual({ ok: false, code: "merge-conflict" });
    expect([texts(), merges()]).toEqual([before, ["A1:D1", "A2:B2", "C2:D2"]]);
    unmergeCells(editor);
    expect(merges()).toEqual(["A2:B2"]);
    expect(canUndo(editor)).toBe(true);
  });

  it("값 하나는 활성 셀에 붙고, 여러 칸은 한 줄씩 밀리지 않게 거절한다", () => {
    selectColumns(editor, 3);
    const column = copy(editor);
    expect(paste(editor, column)).toEqual({ ok: false, code: "merge-conflict" });
    expect(paste(editor, "가\n나")).toEqual({ ok: false, code: "merge-conflict" });
    expect(paste(editor, "가")).toEqual({ ok: true });
    expect(texts()).toEqual(["제목|||", "앞||뒤|", "1|2|3|가", "5|||8"]);
  });
});
