import { describe, expect, it } from "vitest";
import { cellFormat, cellText } from "../../editor/cell-read";
import { createEditor } from "../../editor/editor";
import { canUndo, redo, undo } from "../../editor/history";
import { getSelection, select, selectAll, selectColumns, selectRows } from "../../editor/selection";
import { cellName, parseCell, parseRange, rangeName } from "../../model/address";
import { KIND, readCell, writeCell } from "../../model/column-store";
import { hasOverlap } from "../../model/merges";
import { fitTable, formatIdAt } from "../../model/sheet";
import type { CommandResult, Editor, Limits, Workbook } from "../../model/types";
import { open, roundTrip } from "../../roundtrip/round-trip";
import { sampleBook } from "../../roundtrip/sample-book";
import { differences } from "../../roundtrip/same-document";
import { createWorkbook } from "../../styles/create-workbook";
import { derive } from "../../styles/derive";
import { READABLE } from "../../testing/fixtures";
import { zipFixture } from "../../testing/zip-fixture";
import { setCell } from "../values/set-cell";
import { deleteColumns, insertColumns } from "./columns";
import { mergeCells, unmergeCells } from "./merge";
import { deleteRows, insertRows } from "./rows";

/** 명령은 문서를 제자리에서 고치므로 견줄 시트는 통째로 복사해 둔다. */
const snapshot = (workbook: Workbook): Workbook => ({ ...workbook, sheets: structuredClone(workbook.sheets) });

function expectSame(workbook: Workbook, expected: Workbook): void {
  expect(differences(workbook, expected)).toEqual([]);
  const size = ({ sheets }: Workbook) => sheets.map(({ rowCount, colCount, cols }) => [rowCount, colCount, cols.length]);
  expect(size(workbook)).toEqual(size(expected));
}

/** 명령을 돌리고, 되돌리면 처음과, 다시 하면 바뀐 것과 같은지 본다. 다시 한 상태로 끝난다. */
function run(editor: Editor, command: () => CommandResult): void {
  const before = snapshot(editor.workbook);
  expect(command()).toEqual({ ok: true });
  const after = snapshot(editor.workbook);
  expect(undo(editor)).toBe(true);
  expectSame(editor.workbook, before);
  expect(redo(editor)).toBe(true);
  expectSame(editor.workbook, after);
}

/** 거절된 명령은 문서도 선택도 기록도 바꾸지 않는다. */
function expectRejected(editor: Editor, command: () => CommandResult, code: string): void {
  const before = snapshot(editor.workbook);
  const [selection, hadUndo] = [getSelection(editor), canUndo(editor)];
  expect(command()).toEqual({ ok: false, code });
  expectSame(editor.workbook, before);
  expect([getSelection(editor), canUndo(editor)]).toEqual([selection, hadUndo]);
}

/** `{ A1: "글자" }`를 친 빈 문서. */
function start(cells: Record<string, string> = {}, limits?: Partial<Limits>) {
  const editor = createEditor(createWorkbook({ limits }));
  for (const [ref, input] of Object.entries(cells)) setCell(editor, parseCell(ref)!, input);
  return { editor, sheet: editor.workbook.sheets[0]! };
}

/** 값이 든 칸의 화면 글자. */
function texts({ workbook }: Editor): Record<string, string> {
  const sheet = workbook.sheets[0]!;
  const found: Record<string, string> = {};
  for (let row = 0; row < sheet.rowCount; row++)
    for (let col = 0; col < sheet.colCount; col++)
      if (sheet.cols[col]?.k[row]) found[cellName({ row, col })] = cellText(workbook, sheet, row, col);
  return found;
}

const mergeNames = ({ workbook }: Editor) => workbook.sheets[0]!.merges.map(rangeName);
const fillAt = ({ workbook }: Editor, ref: string) => {
  const { row, col } = parseCell(ref)!;
  return cellFormat(workbook, workbook.sheets[0]!, row, col).fill;
};
const merge = (editor: Editor, ...ranges: string[]) =>
  ranges.forEach((range) => expect(mergeCells(editor, parseRange(range)!)).toEqual({ ok: true }));

describe("행·열 넣기와 지우기", () => {
  it("행: 값·서식·높이·행 서식이 같이 움직이고 새 줄은 비어 있다", () => {
    const { editor, sheet } = start({ A2: "2", A3: "3", B3: "나" });
    const red = derive(editor.workbook.styles, 0, { fill: "#FF0000" })!;
    writeCell(sheet, 2, 2, KIND.empty, 0, red);
    sheet.rowHeight[2] = 33;
    sheet.rowFormat[2] = red;
    sheet.colWidth[1] = 20;

    run(editor, () => insertRows(editor, 2, 3));
    expect(texts(editor)).toEqual({ A2: "2", A6: "3", B6: "나" });
    expect([sheet.rowCount, sheet.rowHeight[2], sheet.rowHeight[5], sheet.rowFormat[2], sheet.rowFormat[5]]).toEqual([103, 0, 33, 0, red]);
    expect([fillAt(editor, "C6"), fillAt(editor, "C3"), sheet.colWidth[1]]).toEqual(["#FF0000", null, 20]);

    run(editor, () => deleteRows(editor, 1, 2));
    expect(texts(editor)).toEqual({ A4: "3", B4: "나" });
    expect([sheet.rowCount, sheet.rowHeight[3], sheet.rowFormat[3]]).toEqual([101, 33, red]);
  });

  it("열: 값·서식·너비·열 서식이 같이 움직이고 새 줄은 비어 있다", () => {
    const { editor, sheet } = start({ B1: "나", C1: "다", C2: "라" });
    const red = derive(editor.workbook.styles, 0, { fill: "#FF0000" })!;
    sheet.colWidth[2] = 20;
    sheet.colFormat[2] = red;
    sheet.rowHeight[0] = 33;

    run(editor, () => insertColumns(editor, 2, 2));
    expect(texts(editor)).toEqual({ B1: "나", E1: "다", E2: "라" });
    expect([sheet.colCount, sheet.colWidth[2], sheet.colWidth[4], sheet.colFormat[2], sheet.colFormat[4]]).toEqual([28, NaN, 20, 0, red]);
    expect(sheet.rowHeight[0]).toBe(33);

    run(editor, () => deleteColumns(editor, 1));
    expect(texts(editor)).toEqual({ D1: "다", D2: "라" });
    expect([sheet.colCount, sheet.colWidth[3], sheet.colFormat[3]]).toEqual([27, 20, red]);
  });

  it("줄을 안 주면 선택한 줄이다", () => {
    const { editor, sheet } = start({ A1: "1", A2: "2", A3: "3", A4: "4", D1: "가" });
    merge(editor, "B1:C1", "A6:A8");
    selectColumns(editor, 1);
    run(editor, () => deleteColumns(editor));
    expect([sheet.colCount, texts(editor).C1]).toEqual([25, "가"]);

    selectRows(editor, 1, 2);
    run(editor, () => insertRows(editor));
    expect(texts(editor)).toMatchObject({ A1: "1", A4: "2", A5: "3" });
    expect(getSelection(editor)).toMatchObject({ whole: "rows", range: { r1: 1, r2: 2 } });
    run(editor, () => deleteRows(editor));
    expect(texts(editor)).toMatchObject({ A1: "1", A2: "2", A3: "3" });

    // 병합 하나를 고르면 그 줄을 모두 고른 것이다
    select(editor, { row: 6, col: 0 });
    run(editor, () => deleteRows(editor));
    expect([sheet.rowCount, mergeNames(editor)]).toEqual([97, []]);
  });

  it("표의 끝에 더하고, 끝 줄을 지우면 선택을 표 안으로 맞춘다", () => {
    const { editor, sheet } = start();
    run(editor, () => insertRows(editor, 100, 2));
    run(editor, () => insertColumns(editor, 26));
    expect([sheet.rowCount, sheet.colCount]).toEqual([102, 27]);
    select(editor, { row: 101, col: 26 });
    run(editor, () => deleteRows(editor, 50, 52));
    run(editor, () => deleteColumns(editor, 1, 26));
    expect(getSelection(editor).active).toEqual({ row: 49, col: 0 });
    // 마지막 한 줄은 지울 수 없다
    expectRejected(editor, () => deleteColumns(editor, 0), "out-of-range");
    undo(editor);
    undo(editor);
    expect(getSelection(editor).active).toEqual({ row: 101, col: 26 });
  });

  it("고른 시트만 바뀐다", () => {
    const editor = createEditor(sampleBook());
    const others = structuredClone(editor.workbook.sheets.slice(1));
    run(editor, () => deleteRows(editor, 0, 5));
    run(editor, () => insertColumns(editor, 0, 5));
    expect(editor.workbook.sheets.slice(1)).toEqual(others);
  });
});

describe("병합이 걸친 줄", () => {
  // 표의 한 줄씩은 shift-merges.test.ts가 본다.
  it("넣으면 커지고, 지우면 줄거나 사라진다", () => {
    const { editor } = start({ B3: "가" });
    merge(editor, "B3:C5", "E1:E2", "F9:G9");
    run(editor, () => insertRows(editor, 3, 2));
    expect(mergeNames(editor)).toEqual(["B3:C7", "E1:E2", "F11:G11"]);
    run(editor, () => insertColumns(editor, 2));
    expect(mergeNames(editor)).toEqual(["B3:D7", "F1:F2", "G11:H11"]);
    run(editor, () => deleteRows(editor, 1, 1));
    expect(mergeNames(editor)).toEqual(["B2:D6", "G10:H10"]);
    run(editor, () => deleteColumns(editor, 2, 5));
    expect([mergeNames(editor), texts(editor)]).toEqual([["B2:B6"], { B2: "가" }]);
  });

  it("왼쪽 위 줄이 지워지면 남은 병합의 왼쪽 위 칸으로 값이 간다. 한 칸만 남아도 간다", () => {
    const { editor } = start({ A1: "제목", A3: "그대로", C2: "세로", E1: "사라짐", F2: "한 칸" });
    merge(editor, "A1:B2", "A3:A4", "C2:C4", "E1:E2", "F2:F3");
    run(editor, () => deleteRows(editor, 0, 2));
    expect(mergeNames(editor)).toEqual(["A1:A2", "C1:C2"]);
    expect(texts(editor)).toEqual({ A1: "그대로", C1: "세로", F1: "한 칸" });

    const { editor: wide } = start({ B1: "가로", B3: "4", D5: "그대로" });
    merge(wide, "B1:D1", "B3:C4", "D5:E5");
    run(wide, () => deleteColumns(wide, 0, 2));
    expect(mergeNames(wide)).toEqual(["A1:B1", "A3:A4", "B5:C5"]);
    expect(texts(wide)).toEqual({ A1: "가로", A3: "4", B5: "그대로" });
  });

  it("옮긴 값은 같은 모양으로 보인다. 모양이 같으면 덮여 있던 칸의 테두리를 지킨다", async () => {
    const { editor, sheet } = start({ A1: "2026-12-25", C1: "5" });
    const { styles } = editor.workbook;
    const date = derive(styles, 0, { numberFormat: { kind: "date" }, fill: "#00FF00" })!;
    writeCell(sheet, 0, 0, KIND.number, 46_381, date);
    // 빈 칸이 물려받을 행의 색이 병합의 모양을 바꾸면 안 된다
    sheet.rowFormat[1] = derive(styles, 0, { fill: "#FF0000" })!;
    merge(editor, "A1:B3", "C1:C3", "D1:D3");
    run(editor, () => deleteRows(editor, 0));
    expect(texts(editor)).toEqual({ A1: "2026-12-25", C1: "5" });
    expect(["A1", "B1", "C1", "D1", "E1"].map((ref) => fillAt(editor, ref))).toEqual(["#00FF00", "#FF0000", null, null, "#FF0000"]);
    await roundTrip(editor.workbook);

    // 덮인 칸에만 테두리(서식 1)가 있는 병합 A1:C2
    const file = createEditor(await open(zipFixture(READABLE.merges)));
    const first = file.workbook.sheets[0]!;
    first.cols[0]!.s[0] = 0;
    run(file, () => deleteRows(file, 0));
    expect(texts(file)).toEqual({ A1: "1", D1: "4", A2: "3", B4: "TRUE" });
    expect(cellFormat(file.workbook, first, 0, 0).border.bottom).toBeDefined();
  });

  it("화면에 그리지 않는 글자 회전과 들여쓰기도 값을 따라간다", () => {
    const { editor, sheet } = start({ A1: "서울" });
    const { styles } = editor.workbook;
    const rotated = styles.added.cellXfs.push(`<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment textRotation="90" indent="2"/></xf>`);
    sheet.cols[0]!.s[0] = rotated;
    merge(editor, "A1:A5");
    run(editor, () => deleteRows(editor, 0));
    expect([texts(editor), readCell(sheet, 0, 0).s]).toEqual([{ A1: "서울" }, rotated]);
  });

  it("리치 글자도 원문째 옮긴다", () => {
    const editor = createEditor(sampleBook());
    const { richStrings } = editor.workbook;
    merge(editor, "D5:E7");
    run(editor, () => deleteRows(editor, 4));
    const { k, v } = readCell(editor.workbook.sheets[0]!, 4, 3);
    expect([k, richStrings.has(v)]).toEqual([KIND.text, true]);
  });
});

describe("병합과 해제", () => {
  it("왼쪽 위 칸의 값만 남고 서식은 모두 남는다", () => {
    const { editor, sheet } = start({ A1: "1", A2: "2", B1: "3", B3: "4", C1: "5" });
    const { styles } = editor.workbook;
    const red = derive(styles, 0, { fill: "#FF0000" })!;
    writeCell(sheet, 0, 1, KIND.number, 3, red);
    sheet.rowFormat[1] = red;
    run(editor, () => mergeCells(editor, parseRange("A1:B3")!));
    expect([mergeNames(editor), texts(editor)]).toEqual([["A1:B3"], { A1: "1", C1: "5" }]);
    // A2는 값이 있던 기본 서식 칸이라, 비워도 행의 빨강을 물려받지 않는다
    expect(["A1", "B1", "A2", "B2"].map((ref) => fillAt(editor, ref))).toEqual([null, "#FF0000", null, "#FF0000"]);

    run(editor, () => unmergeCells(editor, parseRange("B2:B2")!));
    expect([mergeNames(editor), texts(editor)]).toEqual([[], { A1: "1", C1: "5" }]);
  });

  it("범위에 걸친 옛 병합까지 하나로 합친다", () => {
    const { editor } = start({ A1: "가", B2: "나", E5: "다" });
    merge(editor, "B2:C3", "E5:F5");
    run(editor, () => mergeCells(editor, parseRange("A1:B2")!));
    expect([mergeNames(editor), texts(editor)]).toEqual([["E5:F5", "A1:C3"], { A1: "가", E5: "다" }]);
    selectAll(editor);
    run(editor, () => unmergeCells(editor));
    expect([mergeNames(editor), texts(editor)]).toEqual([[], { A1: "가", E5: "다" }]);
  });

  it("범위를 안 주면 선택이고, 되돌리면 선택도 돌아온다", () => {
    const { editor } = start();
    select(editor, { r1: 3, c1: 3, r2: 1, c2: 1 });
    run(editor, () => mergeCells(editor));
    expect(getSelection(editor)).toMatchObject({ active: { row: 1, col: 1 }, range: { r1: 1, c1: 1, r2: 3, c2: 3 } });
    undo(editor);
    expect(getSelection(editor).active).toEqual({ row: 3, col: 3 });
  });

  it("바뀔 것이 없으면 기록을 남기지 않는다", () => {
    const { editor } = start();
    for (const command of [() => mergeCells(editor, parseRange("A1:A1")!), () => unmergeCells(editor)])
      expect([command(), canUndo(editor)]).toEqual([{ ok: true }, false]);
    merge(editor, "A1:B2");
    undo(editor);
    redo(editor);
    merge(editor, "A1:B2");
    undo(editor);
    expect(canUndo(editor)).toBe(false);
  });
});

describe("할 수 없으면 바꾸지 않고 이유를 준다", () => {
  const book = () => {
    const { editor } = start({ A1: "가", C3: "7" }, { maxCells: 400 });
    merge(editor, "A1:B2");
    return editor;
  };
  it.each<[string, (editor: Editor) => CommandResult]>([
    ["표 밖에 행 넣기", (e) => insertRows(e, 101)],
    ["표 밖에 열 넣기", (e) => insertColumns(e, 27)],
    ["앞에 넣기", (e) => insertRows(e, -1)],
    ["0줄 넣기", (e) => insertRows(e, 0, 0)],
    ["반 줄 넣기", (e) => insertColumns(e, 0.5)],
    ["끝없이 넣기", (e) => insertRows(e, 0, Infinity)],
    ["끝을 넘겨 행 지우기", (e) => deleteRows(e, 99, 2)],
    ["끝을 넘겨 열 지우기", (e) => deleteColumns(e, 26)],
    ["음수 줄 지우기", (e) => deleteRows(e, 3, -1)],
    ["모든 행 지우기", (e) => deleteRows(e, 0, 100)],
    ["모든 열 지우기", (e) => deleteColumns(e, 0, 26)],
    ["표 밖을 병합", (e) => mergeCells(e, { r1: 0, c1: 0, r2: 100, c2: 0 })],
    ["거꾸로 된 범위", (e) => mergeCells(e, { r1: 3, c1: 0, r2: 1, c2: 0 })],
    ["표 밖을 해제", (e) => unmergeCells(e, { r1: 0, c1: 0, r2: 0, c2: 26 })],
  ])("%s: out-of-range", (_, command) => {
    const editor = book();
    expectRejected(editor, () => command(editor), "out-of-range");
  });

  it.each<[string, (editor: Editor) => CommandResult]>([
    ["행 수", (e) => insertRows(e, 0, 1_048_576)],
    ["열 수", (e) => insertColumns(e, 0, 16_384)],
    ["전체 높이", (e) => insertRows(e, 100, 900_000)],
    ["칸 수(행)", (e) => insertRows(e, 1, 200)],
    ["칸 수(열)", (e) => insertColumns(e, 1, 200)],
    ["칸 수(병합)", (e) => mergeCells(e, { r1: 0, c1: 0, r2: 99, c2: 25 })],
  ])("%s: limit-exceeded", (_, command) => {
    const editor = book();
    expectRejected(editor, () => command(editor), "limit-exceeded");
  });
});

it("받은 파일에 명령을 돌린 뒤 다시 받아도 같다", async () => {
  for (const parts of [READABLE.merges, READABLE.colsRows, READABLE.excel2016, READABLE.otherTool]) {
    const editor = createEditor(await open(zipFixture(parts)));
    run(editor, () => deleteRows(editor, 0));
    run(editor, () => insertColumns(editor, 1, 2));
    run(editor, () => mergeCells(editor, parseRange("A1:B2")!));
    run(editor, () => insertRows(editor, 1, 3));
    run(editor, () => deleteColumns(editor, 0));
    await roundTrip(editor.workbook, String(parts["xl/styles.xml"]));
    run(editor, () => unmergeCells(editor, { r1: 0, c1: 0, r2: 9, c2: 9 }));
    await roundTrip(editor.workbook, String(parts["xl/styles.xml"]));
  }
});

/** 느리고 단순한 기준. 칸마다 값, 보이는 색, 병합 번호를 들고 2차원 배열을 자르고 끼운다. */
interface Cell {
  value: number;
  fill: number;
  merge: number;
}
type Grid = Cell[][];
const transpose = (grid: Grid): Grid => grid[0]!.map((_, c) => grid.map((line) => line[c]!));

/** 병합 번호 → 그 번호를 가진 칸의 자리. 왼쪽 위 칸이 맨 앞이다. */
function groups(grid: Grid): Map<number, [number, number][]> {
  const found = new Map<number, [number, number][]>();
  grid.forEach((line, r) =>
    line.forEach(({ merge: id }, c) => {
      if (id) found.set(id, [...(found.get(id) ?? []), [r, c]]);
    }),
  );
  return found;
}

function slowInsert(grid: Grid, at: number, count: number): Grid {
  const [above, below] = [grid[at - 1], grid[at]];
  const blank = () =>
    grid[0]!.map((_, c): Cell => ({ value: 0, fill: 0, merge: above && below && above[c]!.merge === below[c]!.merge ? above[c]!.merge : 0 }));
  return [...grid.slice(0, at), ...Array.from({ length: count }, blank), ...grid.slice(at)];
}

function slowDelete(grid: Grid, at: number, count: number): Grid {
  const next = grid.filter((_, r) => r < at || r >= at + count).map((line) => line.map((cell) => ({ ...cell })));
  const old = groups(grid);
  for (const [id, places] of groups(next)) {
    const [r, c] = places[0]!;
    const [oldR, oldC] = old.get(id)![0]!;
    const head = next[r]![c]!;
    Object.assign(head, { value: grid[oldR]![oldC]!.value, fill: grid[oldR]![oldC]!.fill });
    if (places.length === 1) head.merge = 0;
  }
  return next;
}

describe("무작위 명령을 2차원 배열과 견준다", () => {
  /** 씨앗이 같으면 같은 수가 나온다. */
  function randomInt(seed: number) {
    let state = seed;
    return (from: number, to: number) => {
      state = (Math.imul(state, 1_103_515_245) + 12_345) >>> 0;
      return from + Math.floor((state / 2 ** 32) * (to - from + 1));
    };
  }

  it.each(Array.from({ length: 60 }, (_, i) => i + 1))("씨앗 %i", async (seed) => {
    const int = randomInt(seed);
    const workbook = createWorkbook();
    const sheet = workbook.sheets[0]!;
    // 색 번호 0은 기본이다. 다른 색은 서식 번호로 바꿔 적고, 견줄 때 거꾸로 찾는다.
    const formats = [0, "#FF0000", "#00FF00", "#0000FF"].map((fill) => (fill ? derive(workbook.styles, 0, { fill: String(fill) })! : 0));
    Object.assign(sheet, { rowCount: 12, colCount: 8, cols: new Array(8).fill(undefined) });
    let grid: Grid = Array.from({ length: 12 }, (_, r) =>
      Array.from({ length: 8 }, (_, c) => {
        const [value, fill] = [int(0, 1) * int(1, 999), int(0, 3)];
        if (value || fill) writeCell(sheet, r, c, value ? KIND.number : KIND.empty, value, formats[fill]!);
        return { value, fill, merge: 0 };
      }),
    );
    const editor = createEditor(workbook);
    let lastMerge = 0;

    const first = snapshot(workbook);
    for (let step = 0; step < 25; step++) {
      const [rows, cols] = [grid.length, grid[0]!.length];
      const [r1, c1] = [int(0, rows - 1), int(0, cols - 1)];
      const kind = int(0, 9);
      if (kind < 4) {
        const range = { r1, c1, r2: Math.min(rows - 1, r1 + int(0, 4)), c2: Math.min(cols - 1, c1 + int(0, 3)) };
        const inside = (r: number, c: number) => r >= range.r1 && r <= range.r2 && c >= range.c1 && c <= range.c2;
        const hit = new Set(grid.flatMap((line, r) => line.filter((cell, c) => cell.merge && inside(r, c)).map((cell) => cell.merge)));
        if (kind === 3) {
          // 넓히는 규칙은 model의 시험이 본다. 여기서는 한 칸으로 병합 하나만 푼다.
          expect(unmergeCells(editor, { r1, c1, r2: r1, c2: c1 })).toEqual({ ok: true });
          const id = grid[r1]![c1]!.merge;
          for (const cell of grid.flat()) if (id && cell.merge === id) cell.merge = 0;
        } else if (!hit.size && (range.r1 < range.r2 || range.c1 < range.c2)) {
          expect(mergeCells(editor, range)).toEqual({ ok: true });
          lastMerge++;
          grid.forEach((line, r) =>
            line.forEach((cell, c) => {
              if (!inside(r, c)) return;
              cell.merge = lastMerge;
              if (r !== r1 || c !== c1) cell.value = 0;
            }),
          );
        }
      } else {
        const isRow = kind % 2 === 0;
        const end = isRow ? rows : cols;
        const isInsert = kind > 7 || end < 5;
        const at = isInsert ? int(0, end) : int(0, end - 1);
        const count = isInsert ? int(1, 3) : Math.min(int(1, 4), end - at);
        const command = isRow ? (isInsert ? insertRows : deleteRows) : isInsert ? insertColumns : deleteColumns;
        expect(command(editor, at, count)).toEqual({ ok: true });
        const apply = (lines: Grid) => (isInsert ? slowInsert : slowDelete)(lines, at, count);
        grid = isRow ? apply(grid) : transpose(apply(transpose(grid)));
      }

      expect([sheet.rowCount, sheet.colCount, hasOverlap(sheet.merges)]).toEqual([grid.length, grid[0]!.length, false]);
      const seen = grid.map((line, r) =>
        line.map((_, c) => [readCell(sheet, r, c).v, formats.indexOf(formatIdAt(sheet, r, c))]),
      );
      expect(seen).toEqual(grid.map((line) => line.map(({ value, fill }) => [value, fill])));
      const boxes = [...groups(grid).values()].map((places) => {
        const [[top, left], [r2, c2]] = [places[0]!, places.at(-1)!];
        expect(places).toHaveLength((r2 - top + 1) * (c2 - left + 1));
        return rangeName({ r1: top, c1: left, r2, c2 });
      });
      expect(sheet.merges.map(rangeName).sort()).toEqual(boxes.sort());
    }

    await roundTrip(workbook);
    const last = snapshot(workbook);
    while (undo(editor));
    expectSame(workbook, first);
    while (redo(editor));
    expectSame(workbook, last);
  });
});

// 재려면 다른 일이 없을 때 SHEET_PERF=1로 돌린다.
it("10만 행에서 5만 행을 지우고 되돌려도 화면을 멈추지 않는다", () => {
  const workbook = createWorkbook();
  const sheet = workbook.sheets[0]!;
  for (let c = 0; c < 20; c++) for (let r = 0; r < 100_000; r++) writeCell(sheet, r, c, KIND.number, r + c, 0);
  // 세로로 셋, 가로로 셋씩 묶은 병합 5,000개. 열 하나를 지우면 5,000개가 모두 값을 옮긴다.
  for (let i = 0; i < 5000; i++) {
    sheet.merges.push({ r1: i * 20 + 2, c1: 20, r2: i * 20 + 4, c2: 22 });
    writeCell(sheet, i * 20 + 2, 20, KIND.number, i, 0);
  }
  fitTable(sheet);
  const editor = createEditor(workbook);
  const before = snapshot(workbook);
  const time = (name: string, command: () => unknown) => {
    const from = performance.now();
    command();
    const took = performance.now() - from;
    if (process.env.SHEET_PERF) console.log(`${name} ${took.toFixed(2)}ms`);
    // 다른 일과 함께 돌면 몇 배로 는다. 평소에는 화면이 멈출 만큼 느려진 것만 잡는다.
    expect(took).toBeLessThan(process.env.SHEET_PERF ? 200 : 2000);
  };
  for (let round = 0; round < (process.env.SHEET_PERF ? 3 : 1); round++) {
    time("5만 행 지우기", () => deleteRows(editor, 1003, 50_000));
    expect([sheet.merges.length, sheet.rowCount, readCell(sheet, 1003, 20).v]).toEqual([2501, 50_050, 2550]);
    time("되돌리기", () => undo(editor));
    time("다시 하기", () => redo(editor));
    undo(editor);
    time("값 5,000개를 옮기는 열 지우기", () => deleteColumns(editor, 20));
    expect(readCell(sheet, 99_982, 20).v).toBe(4999);
    time("되돌리기", () => undo(editor));
    time("5만 행 넣기", () => insertRows(editor, 3, 50_000));
    time("되돌리기", () => undo(editor));
    time("200만 칸 병합", () => mergeCells(editor, { r1: 0, c1: 0, r2: 99_999, c2: 19 }));
    time("되돌리기", () => undo(editor));
  }
  expectSame(workbook, before);
});
