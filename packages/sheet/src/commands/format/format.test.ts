import { describe, expect, it } from "vitest";
import { cellFormat } from "../../editor/cell-read";
import { createEditor } from "../../editor/editor";
import { canUndo, redo, undo } from "../../editor/history";
import { getSelection, select, selectAll, selectColumns, selectRows } from "../../editor/selection";
import { MAX_COLS } from "../../model/address";
import { KIND, readCell, writeCell } from "../../model/column-store";
import { createSheet, contentSize, fitTable, formatIdAt } from "../../model/sheet";
import type { CellFormat, Editor, FormatPatch, Range, Workbook } from "../../model/types";
import { MAX_FORMATS } from "../../model/workbook";
import { open, roundTrip } from "../../roundtrip/round-trip";
import { sampleBook } from "../../roundtrip/sample-book";
import { differences } from "../../roundtrip/same-document";
import { createWorkbook } from "../../styles/create-workbook";
import { derive } from "../../styles/derive";
import { DEFAULT_STYLES, parseStyles } from "../../styles/parse";
import { resolveFormat } from "../../styles/resolve";
import { serializeStyles } from "../../styles/serialize";
import { READABLE } from "../../testing/fixtures";
import { zipFixture } from "../../testing/zip-fixture";
import { clearRange } from "../values/clear";
import { paste } from "../values/clipboard";
import { setCell } from "../values/set-cell";
import { getFormat } from "./get-format";
import { setFormat } from "./set-format";

const start = (workbook = createWorkbook()) => ({ editor: createEditor(workbook), sheet: workbook.sheets[0]! });
const cells = (r1: number, c1: number, r2 = r1, c2 = c1): Range => ({ r1, c1, r2, c2 });
const openFixture = (name: keyof typeof READABLE) => open(zipFixture(READABLE[name]));

const ALL: FormatPatch = {
  bold: true,
  italic: true,
  underline: true,
  strike: true,
  color: "#1550A9",
  fill: "#FFF2CC",
  horizontal: "right",
  vertical: "middle",
  wrap: true,
  numberFormat: { kind: "number", decimals: 3, comma: true },
};
const PLAIN: FormatPatch = {
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  color: null,
  fill: null,
  horizontal: "general",
  vertical: "bottom",
  wrap: false,
  numberFormat: { kind: "general" },
};

/** 표의 모든 칸의 화면용 서식. */
function formats(workbook: Workbook): CellFormat[][] {
  const sheet = workbook.sheets[0]!;
  return Array.from({ length: sheet.rowCount }, (_, r) =>
    Array.from({ length: sheet.colCount }, (_, c) => cellFormat(workbook, sheet, r, c)),
  );
}

describe("줄 수 있는 서식을 주고 읽는다", () => {
  it.each<[string, FormatPatch, object]>([
    ["굵게", { bold: true }, { bold: true }],
    ["기울임", { italic: true }, { italic: true }],
    ["밑줄", { underline: true }, { underline: true }],
    ["취소선", { strike: true }, { strike: true }],
    ["글자색", { color: "#1550A9" }, { color: "#1550A9" }],
    ["배경색", { fill: "#fff2cc" }, { fill: "#FFF2CC" }],
    ["가로", { horizontal: "center" }, { horizontal: "center" }],
    ["세로", { vertical: "middle" }, { vertical: "middle" }],
    ["줄바꿈", { wrap: true }, { wrap: true }],
    ["쉼표", { numberFormat: { kind: "number", decimals: 0, comma: true } }, { numberFormat: { kind: "number", decimals: 0, comma: true, code: "#,##0" } }],
    ["소수", { numberFormat: { kind: "number", decimals: 3, comma: false } }, { numberFormat: { kind: "number", decimals: 3, comma: false, code: "0.000" } }],
    ["퍼센트", { numberFormat: { kind: "percent", decimals: 1 } }, { numberFormat: { kind: "percent", decimals: 1, comma: false, code: "0.0%" } }],
    ["날짜", { numberFormat: { kind: "date" } }, { numberFormat: { kind: "date", decimals: 0, comma: false, code: "yyyy-mm-dd" } }],
    ["글자", { numberFormat: { kind: "text" } }, { numberFormat: { kind: "text", decimals: 0, comma: false, code: "@" } }],
  ])("%s", async (_, patch, expected) => {
    const { editor } = start();
    const before = getFormat(editor);
    select(editor, cells(1, 1, 2, 2));
    setCell(editor, { row: 1, col: 1 }, "46381.5");
    expect(setFormat(editor, patch)).toEqual({ ok: true });
    expect(getFormat(editor)).toEqual({ ...before, ...expected });
    expect(getFormat(editor, { row: 2, col: 2 })).toEqual({ ...before, ...expected });
    expect(getFormat(editor, { row: 3, col: 2 })).toEqual(before);
    const { again } = await roundTrip(editor.workbook);
    expect(getFormat(start(again).editor, { row: 1, col: 1 })).toEqual({ ...before, ...expected });
    undo(editor);
    expect(getFormat(editor)).toEqual(before);
    redo(editor);
    expect(getFormat(editor)).toEqual({ ...before, ...expected });
  });
});

const last = 1000; // 표 끝보다 크면 끝으로 맞춘다
describe.each(["excel2016", "colsRows", "merges", "otherTool", "colors"] as const)("받은 파일 %s", (name) => {
  it.each<[string, Range]>([
    ["칸 몇 개", cells(0, 0, 3, 8)],
    ["열 전체", cells(0, 0, last, 8)],
    ["가운데 열 전체", cells(0, 6, last, 9)],
    ["행 전체", cells(1, 0, 2, last)],
    ["표 전체", cells(0, 0, last, last)],
  ])("%s: 적은 것만 바뀌고 범위 밖과 나머지 서식은 그대로다. 되돌리기, 다시 하기, 왕복", async (_, asked) => {
    const original = await openFixture(name);
    const { editor, sheet } = start(await openFixture(name));
    const { workbook } = editor;
    const range = { ...asked, r2: Math.min(asked.r2, sheet.rowCount - 1), c2: Math.min(asked.c2, sheet.colCount - 1) };
    const content = contentSize(sheet).cols;
    const before = formats(workbook);
    const values = structuredClone(sheet.cols.map((column) => column && [column.k, column.v]));
    const lines = structuredClone([sheet.rowHeight, sheet.colWidth, sheet.colFormat.slice(sheet.colCount), sheet.merges]);

    expect(setFormat(editor, { bold: true, fill: "#00FF00", vertical: "top" }, range)).toEqual({ ok: true });
    select(editor, range);
    const target = getSelection(editor).range; // 걸친 병합까지
    const expected = before.map((row, r) =>
      row.map((format, c) =>
        r >= target.r1 && r <= target.r2 && c >= target.c1 && c <= target.c2 ? { ...format, bold: true, fill: "#00FF00", vertical: "top" } : format,
      ),
    );
    expect(formats(workbook)).toEqual(expected);
    sheet.cols.forEach((column, c) => {
      if (values[c]) expect([column!.k, column!.v]).toEqual(values[c]);
      else expect(column?.k.some(Boolean) ?? false).toBe(false);
    });
    expect([sheet.rowHeight, sheet.colWidth, sheet.colFormat.slice(sheet.colCount), sheet.merges]).toEqual(lines);
    if (range.r2 === sheet.rowCount - 1 && !sheet.rowFormat.some(Boolean)) expect(contentSize(sheet).cols).toBe(content);
    const { again } = await roundTrip(workbook, String(READABLE[name]["xl/styles.xml"]));
    formats(again).slice(0, 8).forEach((row, r) => expect(row.slice(0, 20)).toEqual(expected[r]!.slice(0, 20)));

    undo(editor);
    // 덧붙인 서식 항목은 되돌려도 표에 남는다. 칸과 줄은 원본과 같아야 한다.
    expect(formats(workbook)).toEqual(before);
    expect(differences(original, workbook).filter((line) => !line.startsWith("styles.xml"))).toEqual([]);
    redo(editor);
    expect(formats(workbook)).toEqual(expected);
  });
});

it("한 벌 담은 문서의 서식을 모두 켰다가 모두 끈다", async () => {
  const { editor } = start((await roundTrip(sampleBook())).again);
  selectAll(editor);
  setFormat(editor, ALL);
  await roundTrip(editor.workbook);
  setFormat(editor, PLAIN);
  await roundTrip(editor.workbook);
  const plain = getFormat(start().editor);
  expect(new Set(formats(editor.workbook).flat().map((format) => JSON.stringify(format)))).toEqual(new Set([JSON.stringify(plain)]));
});

describe("줄 전체", () => {
  it("열 전체는 열의 서식만 바꾼다. 내용이 커지지 않고 새 값이 물려받는다", () => {
    const { editor, sheet } = start();
    setCell(editor, { row: 0, col: 1 }, "가");
    selectColumns(editor, 1, 2);
    setFormat(editor, { bold: true });
    expect([sheet.cols[1]!.s.filter(Boolean).length, sheet.cols[2]]).toEqual([1, undefined]);
    expect([getFormat(editor, { row: 99, col: 2 }).bold, getFormat(editor, { row: 99, col: 3 }).bold]).toEqual([true, false]);
    setCell(editor, { row: 50, col: 2 }, "나");
    expect(getFormat(editor, { row: 50, col: 2 }).bold).toBe(true);
    setFormat(editor, { bold: false });
    expect([getFormat(editor, { row: 50, col: 2 }).bold, getFormat(editor, { row: 9, col: 2 }).bold]).toEqual([false, false]);
  });

  it("행 전체는 행의 서식을 바꾸고, 열의 서식이 다른 칸은 그 위에 얹는다", () => {
    const { editor, sheet } = start();
    selectColumns(editor, 1);
    setFormat(editor, { fill: "#FF0000" });
    selectRows(editor, 4);
    setFormat(editor, { bold: true });
    expect(contentSize(sheet)).toEqual({ rows: 5, cols: 2 });
    expect(getFormat(editor, { row: 4, col: 1 })).toMatchObject({ bold: true, fill: "#FF0000" });
    expect(getFormat(editor, { row: 4, col: 2 })).toMatchObject({ bold: true, fill: null });
    // 열 전체를 다시 바꾸면 행의 서식이 걸린 칸도 바뀐다
    selectColumns(editor, 2);
    setFormat(editor, { italic: true });
    expect(getFormat(editor, { row: 4, col: 2 })).toMatchObject({ bold: true, italic: true });
    expect(getFormat(editor, { row: 5, col: 2 })).toMatchObject({ bold: false, italic: true });
  });

  it("행 전체에 주어도 표 밖의 열이 갖던 서식은 남는다", async () => {
    // 시트 전체에 배경을 준 파일은 열 서식이 16,384열까지 이어진다
    const { editor, sheet } = start();
    const { styles } = editor.workbook;
    const beyond = (row: number) => resolveFormat(styles, formatIdAt(sheet, row, MAX_COLS - 1));
    sheet.colFormat.fill(derive(styles, 0, { fill: "#FFFFFF" })!);
    selectRows(editor, 0);
    setFormat(editor, { bold: true });
    expect([beyond(0), beyond(1)]).toMatchObject([{ bold: true, fill: "#FFFFFF" }, { bold: false, fill: "#FFFFFF" }]);
    expect([getFormat(editor), contentSize(sheet).cols]).toMatchObject([{ bold: true, fill: "#FFFFFF" }, 0]);
    await roundTrip(editor.workbook);
    undo(editor);
    expect(sheet.rowFormat[0]).toBe(0);
    // 표 밖에서 바뀌는 것이 없으면 행의 서식을 만들지 않는다
    setFormat(editor, { fill: "#FFFFFF" });
    expect([sheet.rowFormat[0], canUndo(editor)]).toEqual([0, false]);
  });

  it("표 밖의 열에서 만든 행의 서식을 표 안의 기본 서식 칸이 물려받지 않는다", async () => {
    const { editor, sheet } = start();
    sheet.colFormat.fill(derive(editor.workbook.styles, 0, { italic: true, fill: "#FF0000" })!, 3);
    selectRows(editor, 0);
    setFormat(editor, { fill: null });
    expect([2, 3].map((col) => getFormat(editor, { row: 0, col }))).toMatchObject([{ italic: false, fill: null }, { italic: true, fill: null }]);
    await roundTrip(editor.workbook);
  });

  it("목표 크기의 문서에서도 편집 한 번과 전체 서식 세 번을 모두 되돌린다", () => {
    const { editor, sheet } = start();
    for (let c = 0; c < 20; c++) for (let r = 0; r < 100_000; r++) writeCell(sheet, r, c, KIND.number, r, 0);
    fitTable(sheet);
    setCell(editor, { row: 2, col: 0 }, "중요한 편집");
    for (const select of [selectAll, (e: Editor) => selectRows(e, 0, 100_000)]) {
      select(editor);
      for (const patch of [{ bold: true }, { horizontal: "center" }, { wrap: true }] satisfies FormatPatch[])
        expect(setFormat(editor, patch)).toEqual({ ok: true });
      for (let i = 0; i < 3; i++) expect(undo(editor)).toBe(true);
      expect([getFormat(editor).bold, readCell(sheet, 2, 0).k]).toEqual([false, KIND.text]);
    }
    expect(undo(editor)).toBe(true);
    expect(readCell(sheet, 2, 0)).toEqual({ k: KIND.number, v: 2, s: 0 });
  });

  it("서식을 준 뒤의 편집을 되돌리고 자리가 늘어나도 값이 섞이지 않는다", () => {
    const { editor, sheet } = start();
    setCell(editor, { row: 0, col: 0 }, "1");
    selectAll(editor);
    setFormat(editor, { bold: true });
    setCell(editor, { row: 0, col: 0 }, "2");
    selectRows(editor, 0);
    setFormat(editor, { italic: true });
    setCell(editor, { row: 0, col: 3 }, "3");
    // 표의 끝을 넘겨 붙이면 열 배열이 새로 잡힌다
    paste(editor, "4\n5\n6", { row: 98, col: 0 });
    for (let i = 0; i < 5; i++) undo(editor);
    expect([readCell(sheet, 0, 0).v, getFormat(editor).bold]).toEqual([1, false]);
    undo(editor);
    expect(canUndo(editor)).toBe(false);
    expect(sheet.cols.every((column) => !column?.k.some(Boolean) && !column?.s.some(Boolean))).toBe(true);
    expect([sheet.rowFormat.some(Boolean), sheet.colFormat.some(Boolean)]).toEqual([false, false]);
    while (redo(editor));
    expect([readCell(sheet, 0, 0).v, readCell(sheet, 0, 3).v, readCell(sheet, 100, 0).v]).toEqual([2, 3, 6]);
    expect(getFormat(editor, { row: 0, col: 3 })).toMatchObject({ bold: true, italic: true });
  });

  it("빈 칸이 많은 큰 표도 한계에 걸리지 않고, 끝 열까지 이어진 열 서식을 끊지 않는다", () => {
    const { editor, sheet } = start();
    const big = createSheet("큰 표", 190_050);
    big.id = sheet.id;
    editor.workbook.sheets[0] = big;
    big.colFormat.fill(derive(editor.workbook.styles, 0, { italic: true })!, 21);
    // 내용 190,000 × 20 = 380만 칸. 여유 칸까지 적으면 400만을 넘는다
    writeCell(big, 189_999, 19, KIND.number, 1, 0);
    selectAll(editor);
    expect(setFormat(editor, { bold: true })).toEqual({ ok: true });
    expect(getFormat(editor, { row: 190_049, col: 25 })).toMatchObject({ bold: true, italic: true });
    expect(contentSize(big)).toEqual({ rows: 190_000, cols: 20 });
    expect(big.colFormat[MAX_COLS - 1]).toBe(1);
    undo(editor);
    expect([big.colFormat[0], big.colFormat[25], big.colFormat[MAX_COLS - 1]]).toEqual([0, 1, 1]);
    selectRows(editor, 0);
    expect(setFormat(editor, { bold: true }, cells(0, 0, 0, 21))).toEqual({ ok: false, code: "limit-exceeded" });
    big.colFormat.fill(0);
    expect(setFormat(editor, { bold: true })).toEqual({ ok: true });
  });
});

it("병합은 통째로 바뀌고, 덮인 칸을 물으면 왼쪽 위 칸의 서식을 준다", async () => {
  const { editor, sheet } = start(await openFixture("merges"));
  setFormat(editor, { fill: "#00FF00" }, cells(1, 2));
  for (const [row, col] of [[0, 0], [0, 2], [1, 1]] as const) {
    expect(cellFormat(editor.workbook, sheet, row, col)).toMatchObject({ fill: "#00FF00", border: { top: { width: 1 } } });
  }
  expect(cellFormat(editor.workbook, sheet, 0, 3).fill).toBeNull();
  writeCell(sheet, 1, 1, KIND.empty, 0, 0);
  expect(getFormat(editor, { row: 1, col: 1 }).fill).toBe("#00FF00");
});

/** 배경색을 없앤 결과가 0번 서식과 같은 문서. */
function clearableBook(maxCells?: number): Workbook {
  const workbook = createWorkbook({ limits: { maxCells } });
  workbook.styles = parseStyles(DEFAULT_STYLES.replace(`/></cellXfs>`, ` applyFill="1"/></cellXfs>`), null);
  expect(derive(workbook.styles, derive(workbook.styles, 0, { fill: "#FF0000" })!, { fill: null })).toBe(0);
  return workbook;
}

it("서식을 없앤 빈 칸이 줄의 서식을 다시 물려받지 않고, 값을 지워도 서식이 남는다", async () => {
  const { editor, sheet } = start(clearableBook());
  selectColumns(editor, 0);
  setFormat(editor, { fill: "#FF0000" });
  setFormat(editor, { fill: null }, cells(2, 0));
  setCell(editor, { row: 3, col: 0 }, "1");
  setFormat(editor, { bold: true, fill: null }, cells(3, 0));
  clearRange(editor, cells(3, 0));
  expect([1, 2, 3].map((row) => getFormat(editor, { row, col: 0 }).fill)).toEqual(["#FF0000", null, null]);
  expect(getFormat(editor, { row: 3, col: 0 }).bold).toBe(true);
  expect(formatIdAt(sheet, 2, 0)).not.toBe(0);
  await roundTrip(editor.workbook);
});

it("시트 전체에 색이 있는 파일에서 한 행의 색을 없애면 표 밖의 열에서도 없어진다", async () => {
  const { editor, sheet } = start(clearableBook());
  const { styles } = editor.workbook;
  sheet.colFormat.fill(derive(styles, 0, { fill: "#FF0000" })!);
  selectRows(editor, 0);
  setFormat(editor, { fill: null });
  const fills = [25, MAX_COLS - 1].flatMap((col) => [0, 1].map((row) => resolveFormat(styles, formatIdAt(sheet, row, col)).fill));
  expect([fills, contentSize(sheet).cols]).toEqual([[null, "#FF0000", null, "#FF0000"], 0]);
  await roundTrip(editor.workbook);
});

it("바뀌는 것이 없으면 기록하지 않는다", async () => {
  const { editor } = start(await openFixture("colsRows"));
  expect([setFormat(editor, {}), setFormat(editor, { bold: false }, cells(0, 0, 0, 6))]).toEqual([{ ok: true }, { ok: true }]);
  // 줄과 같은 서식을 빈 칸에도 적는 파일이 있다
  writeCell(editor.workbook.sheets[0]!, 1, 3, KIND.empty, 0, 1);
  selectAll(editor);
  expect([setFormat(editor, {}), setFormat(editor, { italic: false })]).toEqual([{ ok: true }, { ok: true }]);
  expect(canUndo(editor)).toBe(false);
});

it("켰다 꺼도 서식 항목이 끝없이 늘지 않는다", () => {
  const { editor } = start();
  const count = () => editor.workbook.styles.added.cellXfs.length;
  for (const bold of [true, false]) setFormat(editor, { bold });
  const before = count();
  for (const bold of [true, false, true, false]) setFormat(editor, { bold });
  expect(count()).toBe(before);
});

describe("거절하면 문서가 그대로다", () => {
  it("표 밖이거나 거꾸로인 범위", () => {
    const { editor } = start();
    for (const range of [cells(0, 26), cells(100, 0), cells(-1, 0), cells(2, 0, 1, 0), cells(0.5, 0)])
      expect(setFormat(editor, ALL, range)).toEqual({ ok: false, code: "out-of-range" });
    expect(canUndo(editor)).toBe(false);
  });

  it("서식 65,535개를 넘을 때. 그 뒤에도 남은 자리만큼은 쓸 수 있다", () => {
    const xfs = Array.from({ length: MAX_FORMATS - 2 }, (_, i) => `<xf numFmtId="0" fontId="0" fillId="0" borderId="0"${i ? ` n="${i}"` : ""}/>`);
    const build = () => {
      const workbook = createWorkbook();
      workbook.styles = parseStyles(DEFAULT_STYLES.replace(/<cellXfs.*<\/cellXfs>/, `<cellXfs>${xfs.join("")}</cellXfs>`), null);
      for (let r = 0; r < 3; r++) writeCell(workbook.sheets[0]!, r, 0, KIND.number, r, r + 1);
      return workbook;
    };
    const { editor, sheet } = start(build());
    const { styles } = editor.workbook;
    const xml = serializeStyles(styles);
    for (const range of [cells(0, 0, 2, 0), cells(0, 0, 99, 0), cells(0, 0, 2, 25)])
      expect(setFormat(editor, { ...ALL, numberFormat: { kind: "date" } }, range)).toEqual({ ok: false, code: "limit-exceeded" });
    expect([...sheet.cols[0]!.s.slice(0, 4)]).toEqual([1, 2, 3, 0]);
    expect(serializeStyles(styles) === xml).toBe(true);
    expect([sheet.rowFormat.some(Boolean), sheet.colFormat.some(Boolean), canUndo(editor)]).toEqual([false, false, false]);

    // 두 자리가 남아 있다
    expect(setFormat(editor, ALL, cells(0, 0, 1, 0))).toEqual({ ok: true });
    expect([sheet.cols[0]!.s[0], sheet.cols[0]!.s[1]]).toEqual([MAX_FORMATS - 2, MAX_FORMATS - 1]);
    expect(getFormat(editor, { row: 1, col: 0 })).toMatchObject({ bold: true, fill: "#FFF2CC", numberFormat: { code: "#,##0.000" } });
    expect(setFormat(editor, ALL, cells(2, 0))).toEqual({ ok: false, code: "limit-exceeded" });
  });

  it("칸 수의 한계를 넘을 때", () => {
    const { editor, sheet } = start(createWorkbook({ limits: { maxCells: 100 } }));
    sheet.colFormat[0] = derive(editor.workbook.styles, 0, { bold: true })!;
    const xml = serializeStyles(editor.workbook.styles);
    expect(setFormat(editor, { bold: false, fill: "#FF0000" }, cells(0, 0, 50, 2))).toEqual({ ok: false, code: "limit-exceeded" });
    expect(serializeStyles(editor.workbook.styles)).toBe(xml);
    expect([contentSize(sheet), canUndo(editor)]).toEqual([{ rows: 0, cols: 0 }, false]);
    expect(setFormat(editor, { fill: "#FF0000" }, cells(0, 0, 9, 2))).toEqual({ ok: true });
    expect(getFormat(editor).fill).toBe("#FF0000");
  });

  it("0번을 복제한 서식까지 만든 뒤 거절해도 0번을 잃지 않는다", async () => {
    const { editor, sheet } = start(clearableBook(100));
    const { styles } = editor.workbook;
    const red = derive(styles, 0, { fill: "#FF0000" })!;
    sheet.colFormat.fill(red, 0, 3);
    const xml = serializeStyles(styles);
    expect(setFormat(editor, { fill: null }, cells(0, 0, 50, 2))).toEqual({ ok: false, code: "limit-exceeded" });
    expect([serializeStyles(styles) === xml, derive(styles, red, { fill: null })]).toEqual([true, 0]);
    expect(setFormat(editor, { fill: null }, cells(0, 0, 9, 2))).toEqual({ ok: true });
    await roundTrip(editor.workbook);
  });

  it("#RRGGBB가 아닌 색은 던진다", () => {
    const { editor } = start();
    expect(() => setFormat(editor, { fill: "red" })).toThrow(TypeError);
    expect(canUndo(editor)).toBe(false);
  });
});
