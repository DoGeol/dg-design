import { describe, expect, it } from "vitest";
import { cellFormat } from "../../editor/cell-read";
import { createEditor, loadWorkbook } from "../../editor/editor";
import { canUndo, redo, undo } from "../../editor/history";
import { getSelection, select, selectAll, selectColumns } from "../../editor/selection";
import { MAX_COLS } from "../../model/address";
import { KIND, readCell } from "../../model/column-store";
import { contentSize } from "../../model/sheet";
import type { Editor, Limits, Range, Workbook } from "../../model/types";
import { roundTrip } from "../../roundtrip/round-trip";
import { sampleBook } from "../../roundtrip/sample-book";
import { differences } from "../../roundtrip/same-document";
import { createWorkbook } from "../../styles/create-workbook";
import { derive } from "../../styles/derive";
import { setColumnWidth, setRowHeight } from "../size/size";
import { clearRange } from "./clear";
import { copy, cut, paste } from "./clipboard";
import { getDisplayTexts, getUsedRange } from "./read-values";
import { setCell } from "./set-cell";

const snapshot = (workbook: Workbook): Workbook => ({ ...workbook, sheets: structuredClone(workbook.sheets) });
const first = (editor: Editor) => editor.workbook.sheets[0]!;
const range = (r1: number, c1: number, r2 = r1, c2 = c1): Range => ({ r1, c1, r2, c2 });
const shown = (editor: Editor, target: Range) => getDisplayTexts(editor.workbook, first(editor).id, target);

function start(limits?: Partial<Limits>): Editor {
  const workbook = createWorkbook({ limits });
  const editor = createEditor(workbook);
  const bold = derive(workbook.styles, 0, { bold: true })!;
  [["이름", "값"], ["가", "12.5%"], ["나\n다", ""]].forEach((cells, row) => cells.forEach((text, col) => setCell(editor, { row, col }, text)));
  first(editor).cols[0]!.s.fill(bold, 0, 3);
  return editor;
}

const sizeOf = (editor: Editor) => [first(editor).rowCount, first(editor).colCount];

/** 거절되면 문서도 기록도 그대로다. */
function expectRefused(editor: Editor, run: () => unknown, code: string): void {
  const [before, size, could] = [snapshot(editor.workbook), sizeOf(editor), canUndo(editor)];
  expect(run()).toMatchObject({ ok: false, code });
  expect(differences(editor.workbook, before)).toEqual([]);
  expect([sizeOf(editor), canUndo(editor)]).toEqual([size, could]);
}

describe("복사와 붙여넣기", () => {
  it("화면 글자를 싣고, 같은 문서에 붙이면 값과 서식이 함께 간다", () => {
    const editor = start();
    const text = copy(editor, range(0, 0, 2, 1));
    expect(text).toBe('이름\t값\n가\t12.5%\n"나\n다"\t');
    // Windows의 클립보드는 줄바꿈을 CRLF로 바꾼다
    expect(paste(editor, text.replaceAll("\n", "\r\n"), { row: 5, col: 3 })).toEqual({ ok: true });
    expect(shown(editor, range(5, 3, 7, 4))).toEqual(shown(editor, range(0, 0, 2, 1)));
    expect(readCell(first(editor), 6, 4).v).toBe(0.125);
    expect(cellFormat(editor.workbook, first(editor), 7, 3).bold).toBe(true);
    expect(getSelection(editor)).toMatchObject({ active: { row: 5, col: 3 }, range: range(5, 3, 7, 4) });
  });

  it("복사한 뒤 원본을 고쳐도 복사한 때의 것을 붙이고, 여러 번 붙일 수 있다", () => {
    const editor = start();
    const text = copy(editor, range(0, 0));
    setCell(editor, { row: 0, col: 0 }, "바뀜");
    paste(editor, text, { row: 9, col: 0 });
    paste(editor, text, { row: 9, col: 1 });
    setCell(editor, { row: 9, col: 0 }, "또 바뀜");
    paste(editor, text, { row: 9, col: 2 });
    expect(shown(editor, range(9, 0, 9, 2))).toEqual([["또 바뀜", "이름", "이름"]]);
  });

  it("밖에서 온 글자는 해석해 값만 넣는다. 빈 칸은 지운다", () => {
    const editor = start();
    select(editor, { row: 0, col: 0 });
    expect(paste(editor, "1,234\t007\r\n\t50%\r\n3\r\n")).toEqual({ ok: true });
    expect(shown(editor, range(0, 0, 2, 2))).toEqual([["1234", "007", ""], ["", "50.0%", ""], ["3", "", ""]]);
    expect([0, 1, 2].map((row) => cellFormat(editor.workbook, first(editor), row, 0).bold)).toEqual([true, true, true]);
  });

  it("다른 문서를 열면 전에 복사한 것은 값만 붙는다", () => {
    const editor = start();
    const text = copy(editor, range(0, 0));
    loadWorkbook(editor, createWorkbook());
    paste(editor, text);
    expect(shown(editor, range(0, 0))).toEqual([["이름"]]);
    expect(cellFormat(editor.workbook, first(editor), 0, 0).bold).toBe(false);
  });

  it("열에서 물려받은 서식도 옮기고, 서식 없는 빈 칸은 서식 걸린 열에서도 기본 모양이다", () => {
    const editor = start();
    const sheet = first(editor);
    const italic = derive(editor.workbook.styles, 0, { italic: true })!;
    sheet.colFormat[5] = italic;
    const isItalic = (row: number, col: number) => cellFormat(editor.workbook, sheet, row, col).italic;
    paste(editor, copy(editor, range(20, 5)), { row: 20, col: 8 });
    paste(editor, copy(editor, range(20, 9)), { row: 21, col: 5 });
    paste(editor, copy(editor, range(0, 1)), { row: 22, col: 5 });
    expect([isItalic(20, 8), isItalic(21, 5), isItalic(22, 5), isItalic(23, 5)]).toEqual([true, false, false, true]);
    // 물려받을 것과 같은 빈 칸은 내용으로 세지 않는다
    paste(editor, copy(editor, range(30, 5, 90, 5)), { row: 31, col: 5 });
    expect(contentSize(sheet).rows).toBe(23);
  });

  it("리치 글자는 원문째 붙는다", () => {
    const editor = createEditor(sampleBook());
    paste(editor, copy(editor, range(4, 3)), { row: 10, col: 6 });
    expect(editor.workbook.richStrings.has(readCell(first(editor), 10, 6).v)).toBe(true);
  });

  it("빈 글자(그림 따위)는 아무것도 하지 않는다. 빈 칸을 복사했으면 빈 칸을 붙인다", () => {
    const editor = start();
    expect(paste(editor, "", { row: 0, col: 0 })).toEqual({ ok: true });
    expect(shown(editor, range(0, 0))).toEqual([["이름"]]);
    paste(editor, copy(editor, range(9, 9)), { row: 0, col: 0 });
    expect(shown(editor, range(0, 0))).toEqual([[""]]);
  });

  it("범위가 표 밖이면 복사하지 않는다", () => {
    const editor = start();
    expect([copy(editor, range(0, 0, 100, 0)), cut(editor, range(2, 0, 0, 0))]).toEqual(["", ""]);
    expect(shown(editor, range(0, 0))).toEqual([["이름"]]);
  });
});

describe("병합", () => {
  function merged() {
    const editor = start();
    first(editor).merges = [range(5, 0, 6, 1), range(5, 4, 5, 6)];
    setCell(editor, { row: 5, col: 0 }, "제목");
    return editor;
  }

  it("걸친 붙여넣기는 거절한다", () => {
    const editor = merged();
    const text = copy(editor, range(0, 0, 1, 0));
    expectRefused(editor, () => paste(editor, text, { row: 4, col: 1 }), "merge-conflict");
    expectRefused(editor, () => paste(editor, "1\t2", { row: 5, col: 5 }), "merge-conflict");
  });

  it("값 하나는 병합 하나에 붙는다. 병합 하나를 복사한 것도 값 하나다", () => {
    const editor = merged();
    expect(paste(editor, "밖", { row: 6, col: 1 })).toEqual({ ok: true });
    expect(shown(editor, range(5, 0, 6, 1))).toEqual([["밖", ""], ["", ""]]);
    select(editor, { row: 6, col: 1 });
    expect(copy(editor)).toBe("밖");
    expect(paste(editor, "밖", { row: 5, col: 4 })).toEqual({ ok: true });
    paste(editor, "밖", { row: 1, col: 0 });
    expect(shown(editor, range(1, 0, 2, 1))).toEqual([["밖", "12.5%"], ["나\n다", ""]]);
    expect(shown(editor, range(5, 4))).toEqual([["밖"]]);
  });

  it("범위에 걸친 병합은 통째로 복사하고 지운다", () => {
    const editor = merged();
    expect(copy(editor, range(4, 1, 5, 1))).toBe("\t\n제목\t\n\t");
    clearRange(editor, range(6, 1));
    expect(shown(editor, range(5, 0))).toEqual([[""]]);
  });
});

describe("표 끝과 한계", () => {
  it("표 끝을 넘으면 행과 열을 더하고, 한 번에 되돌린다", () => {
    const editor = start();
    const sheet = first(editor);
    const italic = derive(editor.workbook.styles, 0, { italic: true })!;
    // 표 밖의 열에도 파일이 적어 둔 너비와 서식
    sheet.colFormat.fill(italic, 20);
    sheet.colWidth.fill(20, 20);
    const before = snapshot(editor.workbook);
    expect(paste(editor, "1\t2\t3\n4\t5\t6", { row: 99, col: 24 })).toEqual({ ok: true });
    expect([sheet.rowCount, sheet.colCount, sheet.cols.length]).toEqual([101, 27, 27]);
    expect(shown(editor, range(99, 24, 100, 26))).toEqual([["1", "2", "3"], ["4", "5", "6"]]);
    expect([sheet.colWidth[26], cellFormat(editor.workbook, sheet, 100, 26).italic, cellFormat(editor.workbook, sheet, 0, 26).italic]).toEqual([20, true, true]);
    undo(editor);
    expect(differences(editor.workbook, before)).toEqual([]);
    expect([sheet.rowCount, sheet.colCount]).toEqual([100, 26]);
    redo(editor);
    expect(shown(editor, range(100, 26))).toEqual([["6"]]);
  });

  it("열을 더해도 표 밖의 열에 적힌 너비와 서식은 제자리에 남는다", () => {
    const editor = start();
    const sheet = first(editor);
    sheet.colWidth[29] = 40;
    sheet.colFormat[29] = derive(editor.workbook.styles, 0, { italic: true })!;
    const outside = () => [sheet.colWidth, sheet.colFormat].map((line) => [...line].flatMap((value, col) => (value ? [col] : [])));
    paste(editor, "a\tb\tc", { row: 0, col: 25 });
    expect([sheet.colCount, outside()]).toEqual([28, [[29], [29]]]);
    undo(editor);
    expect([sheet.colCount, sheet.cols.length, outside()]).toEqual([26, 26, [[29], [29]]]);
    redo(editor);
    expect([sheet.colCount, shown(editor, range(0, 27)), outside()]).toEqual([28, [["c"]], [[29], [29]]]);
  });

  it("한계를 넘으면 거절한다", () => {
    const editor = start({ maxCells: 1000 });
    expectRefused(editor, () => paste(editor, "1", { row: 100, col: 0 }), "out-of-range");
    expectRefused(editor, () => paste(editor, "\t".repeat(MAX_COLS - 1), { row: 0, col: 1 }), "limit-exceeded");
    // 칸 수로는 넘지 않지만 붙인 뒤의 문서가 넘는다
    expectRefused(editor, () => paste(editor, "1\n2", { row: 99, col: 10 }), "limit-exceeded");
    expectRefused(editor, () => paste(editor, `가\t${"가".repeat(32_768)}`), "text-too-long");
  });

  it("한 줄만 아주 긴 글자는 자리를 잡기 전에 거절한다", () => {
    const editor = start();
    // 글자는 3만 6천 자인데 칸은 3억 2천만 개다
    expectRefused(editor, () => paste(editor, "\n".repeat(20_000) + "\t".repeat(16_000)), "limit-exceeded");
  });

  it("열 한계 끝까지만 더한다", () => {
    const editor = start();
    expectRefused(editor, () => paste(editor, "\t".repeat(MAX_COLS), { row: 0, col: 0 }), "limit-exceeded");
    expectRefused(editor, () => paste(editor, "\t".repeat(MAX_COLS - 1), { row: 0, col: 1 }), "limit-exceeded");
    expect(paste(editor, `${"\t".repeat(MAX_COLS - 1)}끝`, { row: 0, col: 0 })).toEqual({ ok: true });
    expect(getUsedRange(editor.workbook, first(editor).id)?.c2).toBe(MAX_COLS - 1);
  });
});

describe("지우기와 잘라내기", () => {
  it("값만 지우고 보이는 서식은 남긴다", () => {
    const editor = start();
    const sheet = first(editor);
    const italic = derive(editor.workbook.styles, 0, { italic: true })!;
    sheet.colFormat[1] = italic;
    const looks = () => [0, 1, 2, 3].map((row) => [0, 1].map((col) => JSON.stringify(cellFormat(editor.workbook, sheet, row, col))));
    const before = looks();
    expect(clearRange(editor, range(0, 0, 3, 1))).toEqual({ ok: true });
    expect(getUsedRange(editor.workbook, sheet.id)).toBeNull();
    // 기본 서식이던 B1이 열의 기울임을 물려받으면 안 된다
    expect(looks()).toEqual(before);
    undo(editor);
    expect(shown(editor, range(0, 0, 1, 1))).toEqual([["이름", "값"], ["가", "12.5%"]]);
  });

  it("안 주면 선택을 지운다. 지울 값이 없으면 기록하지 않는다", () => {
    const editor = createEditor(createWorkbook());
    selectAll(editor);
    expect(clearRange(editor)).toEqual({ ok: true });
    expect(canUndo(editor)).toBe(false);
    setCell(editor, { row: 3, col: 1 }, "1");
    setCell(editor, { row: 3, col: 2 }, "2");
    selectColumns(editor, 1);
    clearRange(editor);
    expect(shown(editor, range(3, 1, 3, 2))).toEqual([["", "2"]]);
    expectRefused(editor, () => clearRange(editor, range(0, 0, 100, 0)), "out-of-range");
  });

  it("잘라내면 값이 지워지고, 붙이면 서식째 온다. 하나씩 되돌린다", () => {
    const editor = start();
    const text = cut(editor, range(0, 0));
    expect(shown(editor, range(0, 0))).toEqual([[""]]);
    paste(editor, text, { row: 0, col: 4 });
    expect([shown(editor, range(0, 4)), cellFormat(editor.workbook, first(editor), 0, 4).bold]).toEqual([[["이름"]], true]);
    undo(editor);
    undo(editor);
    expect(shown(editor, range(0, 0, 0, 4))).toEqual([["이름", "값", "", "", ""]]);
  });
});

it("명령으로 고친 문서를 받아 다시 읽으면 같고, 모두 되돌리면 처음과 같다", async () => {
  const workbook = sampleBook();
  // 열 16,384개를 쓰는 둘째 시트는 느려서 뺀다
  workbook.sheets.splice(1, 1);
  const editor = createEditor(workbook);
  const before = snapshot(workbook);
  const steps = [
    () => setCell(editor, { row: 0, col: 0 }, "12.34%"),
    () => setCell(editor, { row: 2, col: 3 }, "2026-12-25 08:00"),
    () => setCell(editor, { row: 60, col: 1 }, " 새 글자\n둘째 줄 "),
    () => paste(editor, copy(editor, range(0, 0, 14, 3)), { row: 90, col: 22 }),
    () => paste(editor, '가\t"나\n다"\t1,234\n\t5%', { row: 24, col: 0 }),
    () => clearRange(editor, range(3, 0, 8, 2)),
    () => paste(editor, cut(editor, range(20, 0)), { row: 20, col: 3 }),
    () => setRowHeight(editor, 41, 20, 3),
    () => setColumnWidth(editor, 133, 2, 2),
  ];
  for (const step of steps) expect(step()).toEqual({ ok: true });

  const { again } = await roundTrip(workbook);
  const everything = range(0, 0, 104, 25);
  expect(getDisplayTexts(again, again.sheets[0]!.id, everything)).toEqual(shown(editor, everything));
  expect(shown(editor, range(2, 3))).toEqual([["2026-12-25"]]);

  while (undo(editor));
  // 되돌려도 덧붙인 서식은 표에 남는다. styles가 같은 객체라 견주는 데 걸리지 않는다.
  expect(differences(workbook, before)).toEqual([]);
  expect(readCell(first(editor), 104, 22).k).toBe(KIND.empty);
});
