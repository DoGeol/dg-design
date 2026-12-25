import { describe, expect, it, vi } from "vitest";
import { MAX_COLS, MAX_ROWS } from "../model/address";
import { KIND, readCell, writeCell } from "../model/column-store";
import { createSheet, fitTable } from "../model/sheet";
import type { Editor, Workbook } from "../model/types";
import { sampleBook } from "../roundtrip/sample-book";
import { differences } from "../roundtrip/same-document";
import { createWorkbook } from "../styles/create-workbook";
import { createEditor, stateOf, subscribe } from "./editor";
import { canRedo, canUndo, redo, runOps, undo } from "./history";
import type { Op } from "./ops";
import { getSelection, select } from "./selection";

/** 조각은 문서를 제자리에서 고치므로 견줄 시트는 통째로 복사해 둔다. 나머지는 조각이 건드리지 않는다. */
const snapshot = (workbook: Workbook): Workbook => ({ ...workbook, sheets: structuredClone(workbook.sheets) });

/** 내용뿐 아니라 표의 크기, 시트 번호, 배열의 길이까지 같은지 본다. */
function expectSame(workbook: Workbook, expected: Workbook): void {
  expect(differences(workbook, expected)).toEqual([]);
  const shape = ({ sheets }: Workbook) => sheets.map(({ id, rowCount, colCount, cols }) => [id, rowCount, colCount, cols.length]);
  expect(shape(workbook)).toEqual(shape(expected));
  for (const { cols, rowCap, rowHeight, rowFormat } of workbook.sheets)
    for (const plane of [rowHeight, rowFormat, ...cols.flatMap((col) => (col ? [col.v, col.k, col.s] : []))])
      expect(plane.length).toBe(rowCap);
}

/** 값 종류, 병합, 행·열 서식이 다 든 문서. 마지막 열까지 쓰는 둘째 시트는 느려서 뺀다. */
function sampleEditor(): Editor {
  const workbook = sampleBook();
  workbook.sheets.splice(1, 1);
  workbook.sheets.forEach(fitTable);
  return createEditor(workbook);
}
const first = (editor: Editor) => editor.workbook.sheets[0]!;
const putNumber = (editor: Editor, row: number, value: number): Op => ({
  type: "cells",
  sheetId: first(editor).id,
  row,
  col: 0,
  columns: [{ v: Float64Array.of(value), k: Uint8Array.of(KIND.number) }],
});

const cases: [name: string, make: (editor: Editor) => Op, read: (editor: Editor) => unknown, expected: unknown][] = [
  [
    "칸: 바뀌는 면만",
    (e) => ({
      type: "cells",
      sheetId: first(e).id,
      row: 0,
      col: 0,
      columns: [{ s: Uint16Array.of(2, 2) }, undefined, { v: Float64Array.of(7), k: Uint8Array.of(KIND.number) }],
    }),
    (e) => [readCell(first(e), 1, 0), readCell(first(e), 0, 1).k, readCell(first(e), 0, 2)],
    [{ k: KIND.number, v: -1.5, s: 2 }, KIND.text, { k: KIND.number, v: 7, s: 0 }],
  ],
  [
    "칸: 배열이 없던 열",
    (e) => ({
      type: "cells",
      sheetId: first(e).id,
      row: 4,
      col: 9,
      columns: [{ v: Float64Array.of(1), k: Uint8Array.of(KIND.number), s: Uint16Array.of(1) }],
    }),
    (e) => readCell(first(e), 4, 9),
    { k: KIND.number, v: 1, s: 1 },
  ],
  ["행 넣기", (e) => ({ type: "rows", sheetId: first(e).id, at: 3, put: 40 }), (e) => [first(e).rowCount, readCell(first(e), 43, 0).k], [115, KIND.number]],
  ["행 지우기", (e) => ({ type: "rows", sheetId: first(e).id, at: 1, cut: 24 }), (e) => [first(e).rowCount, readCell(first(e), 1, 0).k], [51, KIND.empty]],
  ["열 넣기", (e) => ({ type: "cols", sheetId: first(e).id, at: 1, put: 2 }), (e) => [first(e).colCount, first(e).colWidth[3]], [38, 40.5]],
  ["표 끝에 열 더하기", (e) => ({ type: "cols", sheetId: first(e).id, grow: 3 }), (e) => [first(e).colCount, first(e).cols.length], [39, 39]],
  ["열 지우기", (e) => ({ type: "cols", sheetId: first(e).id, at: 0, cut: 2 }), (e) => [first(e).colCount, readCell(first(e), 0, 0).k], [34, KIND.error]],
  [
    "병합",
    (e) => ({ type: "merges", sheetId: first(e).id, merges: [{ r1: 0, c1: 0, r2: 1, c2: 0 }] }),
    (e) => first(e).merges,
    [{ r1: 0, c1: 0, r2: 1, c2: 0 }],
  ],
  ["행 높이", (e) => ({ type: "size", sheetId: first(e).id, axis: "row", at: 19, sizes: Float64Array.of(10, 0) }), (e) => [...first(e).rowHeight.slice(19, 21)], [10, 0]],
  ["열 너비", (e) => ({ type: "size", sheetId: first(e).id, axis: "column", at: 1, sizes: Float64Array.of(NaN, 9) }), (e) => [...first(e).colWidth.slice(1, 3)], [NaN, 9]],
  ["행 서식", (e) => ({ type: "format", sheetId: first(e).id, axis: "row", at: 0, formats: Uint16Array.of(2, 1) }), (e) => [...first(e).rowFormat.slice(0, 2)], [2, 1]],
  ["열 서식", (e) => ({ type: "format", sheetId: first(e).id, axis: "column", at: 1, formats: Uint16Array.of(1, 2) }), (e) => [...first(e).colFormat.slice(1, 3)], [1, 2]],
  ["시트 더하기", (e) => ({ type: "sheets", sheets: [...e.workbook.sheets, createSheet("새")] }), (e) => e.workbook.sheets[2]!.name, "새"],
  ["시트 지우기", (e) => ({ type: "sheets", sheets: e.workbook.sheets.slice(1) }), (e) => e.workbook.sheets.length, 1],
  ["시트 이름", (e) => ({ type: "sheets", sheetId: first(e).id, name: "바꿈" }), (e) => first(e).name, "바꿈"],
];

it.each(cases)("%s: 되돌리면 처음과, 다시 하면 바뀐 것과 같다", (_, make, read, expected) => {
  const editor = sampleEditor();
  const before = snapshot(editor.workbook);
  expect(runOps(editor, [make(editor)])).toEqual({ ok: true });
  expect(read(editor)).toEqual(expected);
  const after = snapshot(editor.workbook);
  for (let i = 0; i < 2; i++) {
    expect(undo(editor)).toBe(true);
    expectSame(editor.workbook, before);
    expect(redo(editor)).toBe(true);
    expectSame(editor.workbook, after);
  }
});

describe("무작위 명령 열", () => {
  /** 씨앗이 같으면 같은 수가 나온다. */
  function randomInt(seed: number) {
    let state = seed;
    return (from: number, to: number) => {
      state = (Math.imul(state, 1_103_515_245) + 12_345) >>> 0;
      return from + Math.floor((state / 2 ** 32) * (to - from + 1));
    };
  }

  function randomOp(editor: Editor, int: (from: number, to: number) => number): Op {
    const { sheets } = editor.workbook;
    const { id: sheetId, rowCount, colCount, merges } = sheets[int(0, sheets.length - 1)]!;
    const at = int(0, rowCount - 1);
    const col = int(0, colCount - 1);
    switch (int(0, 12)) {
      case 0:
        return { type: "rows", sheetId, at: int(0, rowCount), put: int(1, 60) };
      case 1:
        return rowCount > 1 ? { type: "rows", sheetId, at, cut: int(1, Math.min(20, rowCount - at, rowCount - 1)) } : { type: "merges", sheetId, merges: [] };
      case 2:
        return { type: "cols", sheetId, at: int(0, colCount), put: int(1, 4) };
      case 3:
        return colCount > 1 ? { type: "cols", sheetId, at: col, cut: int(1, Math.min(4, colCount - col, colCount - 1)) } : { type: "merges", sheetId, merges: [] };
      case 4:
        return { type: "merges", sheetId, merges: [...merges.slice(1), { r1: 1000 + int(0, 9), c1: 0, r2: 1010, c2: 1 }] };
      case 5:
        return { type: "size", sheetId, axis: "row", at, sizes: Float64Array.from({ length: int(1, rowCount - at) }, () => int(0, 40)) };
      case 6:
        return { type: "size", sheetId, axis: "column", at: col, sizes: Float64Array.from({ length: int(1, colCount - col) }, () => int(0, 1) ? NaN : int(1, 40)) };
      case 7:
        if (sheets.length === 1 || int(0, 1)) return { type: "sheets", sheets: [...sheets, createSheet(`새 ${int(0, 1e9)}`)] };
        return { type: "sheets", sheets: sheets.filter((sheet) => sheet.id !== sheetId) };
      case 8:
        return { type: "sheets", sheetId, name: `이름 ${int(0, 1e9)}` };
      case 9:
        return { type: "format", sheetId, axis: "row", at, formats: Uint16Array.from({ length: int(1, rowCount - at) }, () => int(0, 3)) };
      case 10:
        return { type: "format", sheetId, axis: "column", at: col, formats: Uint16Array.from({ length: int(1, colCount - col) }, () => int(0, 3)) };
      default: {
        const length = int(1, rowCount - at);
        const column = () => ({
          v: Float64Array.from({ length }, () => int(0, 9)),
          k: Uint8Array.from({ length }, () => int(0, 1)),
          ...(int(0, 1) && { s: Uint16Array.from({ length }, () => int(0, 3)) }),
        });
        return { type: "cells", sheetId, row: at, col, columns: Array.from({ length: int(1, Math.min(4, colCount - col)) }, () => (int(0, 4) ? column() : undefined)) };
      }
    }
  }

  it.each(Array.from({ length: 12 }, (_, i) => i + 1))("모두 되돌리면 처음과, 모두 다시 하면 끝과 같다(씨앗 %i)", (seed) => {
    const editor = sampleEditor();
    const int = randomInt(seed);
    // states[i]는 명령 i개를 돌린 뒤의 문서다.
    let states = [snapshot(editor.workbook)];
    let now = 0;
    for (let step = 0; step < 40; step++) {
      if (int(0, 4) === 0) {
        const isUndo = int(0, 1) === 0;
        const target = now + (isUndo ? -1 : 1);
        expect(isUndo ? undo(editor) : redo(editor)).toBe(target in states);
        if (target in states) now = target;
        expectSame(editor.workbook, states[now]!);
      } else {
        // 뒤 조각은 앞 조각을 적용한 뒤의 문서를 기준으로 적으므로, 엮은 묶음은 연습용 편집기에서 미리 돌려 만든다.
        const rehearsal = createEditor(snapshot(editor.workbook));
        const ops: Op[] = [];
        for (let n = int(1, 3); n > 0; n--) {
          const op = randomOp(rehearsal, int);
          ops.push(structuredClone(op));
          runOps(rehearsal, [op]);
        }
        expect(runOps(editor, ops)).toEqual({ ok: true });
        states = [...states.slice(0, ++now), snapshot(editor.workbook)];
      }
    }
    while (now > 0) {
      expect(undo(editor)).toBe(true);
      expectSame(editor.workbook, states[--now]!);
    }
    expect(canUndo(editor)).toBe(false);
    while (now < states.length - 1) {
      expect(redo(editor)).toBe(true);
      expectSame(editor.workbook, states[++now]!);
    }
    expect(canRedo(editor)).toBe(false);
  });
});

describe("기록", () => {
  it("되돌린 뒤 새 명령을 돌리면 다시 할 것이 사라진다", () => {
    const editor = createEditor();
    runOps(editor, [putNumber(editor, 0, 1)]);
    runOps(editor, [putNumber(editor, 0, 2)]);
    undo(editor);
    expect(canRedo(editor)).toBe(true);
    runOps(editor, [putNumber(editor, 0, 3)]);
    expect([canRedo(editor), redo(editor)]).toEqual([false, false]);
    undo(editor);
    expect(readCell(first(editor), 0, 0).v).toBe(1);
  });

  it("예산을 넘으면 오래된 묶음부터 버리고 가장 새 묶음은 남긴다", () => {
    const editor = createEditor(createWorkbook({ limits: { historyBytes: 5000 } }));
    const fill = (value: number) =>
      runOps(editor, [{ type: "cells", sheetId: first(editor).id, row: 0, col: 0, columns: [{ v: new Float64Array(100).fill(value) }] }]);
    for (let value = 1; value <= 9; value++) fill(value);
    while (undo(editor));
    // 묶음 하나가 1,000바이트라 다섯 개가 남는다.
    expect(readCell(first(editor), 0, 0).v).toBe(4);
    while (redo(editor));
    expect(readCell(first(editor), 0, 0).v).toBe(9);

    const columns = Array.from({ length: 9 }, () => ({ v: new Float64Array(100) }));
    runOps(editor, [{ type: "cells", sheetId: first(editor).id, row: 0, col: 0, columns }]);
    expect(stateOf(editor).history).toHaveLength(1);
    expect(undo(editor)).toBe(true);
    expect(readCell(first(editor), 0, 0).v).toBe(9);
    expect(canRedo(editor)).toBe(true);
  });

  it("되돌리면서 커진 묶음도 예산에 센다", () => {
    const editor = createEditor(createWorkbook({ limits: { historyBytes: 20_000 } }));
    const { id: sheetId } = first(editor);
    runOps(editor, [putNumber(editor, 0, 1)]);
    // 넣기의 역은 비어 있지만, 되돌리면 잘라 낸 천 줄을 든다.
    runOps(editor, [{ type: "rows", sheetId, at: 0, put: 1000 }]);
    expect(stateOf(editor).history).toHaveLength(2);
    undo(editor);
    expect([canUndo(editor), canRedo(editor)]).toEqual([false, true]);
    redo(editor);
    expect(readCell(first(editor), 1000, 0).v).toBe(1);
  });

  it("조각이 없는 명령은 기록도 알림도 남기지 않는다", () => {
    const editor = createEditor();
    const listener = vi.fn();
    subscribe(editor, listener);
    expect(runOps(editor, [])).toEqual({ ok: true });
    expect([canUndo(editor), undo(editor), redo(editor)]).toEqual([false, false, false]);
    expect(listener).not.toHaveBeenCalled();
  });
});

describe("한계", () => {
  const tall = (editor: Editor): Op[] => [{ type: "rows", sheetId: first(editor).id, at: 0, put: MAX_ROWS }];
  it.each<[string, (editor: Editor) => Op[]]>([
    ["행 수", tall],
    ["열 수", (e) => [{ type: "cols", sheetId: first(e).id, at: 0, put: MAX_COLS }]],
    ["전체 높이", (e) => [{ type: "rows", sheetId: first(e).id, at: 0, put: 900_000 }]],
    ["칸 수", (e) => [{ type: "merges", sheetId: first(e).id, merges: [{ r1: 0, c1: 0, r2: 99, c2: 25 }] }]],
    ["시트 수", (e) => [{ type: "sheets", sheets: [...e.workbook.sheets, ...Array.from({ length: 1000 }, (_, i) => createSheet(`${i}`, 1, 1))] }]],
  ])("%s를 넘으면 앞의 조각까지 되돌리고 기록·선택·알림을 남기지 않는다", (_, make) => {
    const workbook = createWorkbook({ limits: { maxCells: 2000 } });
    const editor = createEditor(workbook);
    runOps(editor, [putNumber(editor, 0, 1)]);
    runOps(editor, [putNumber(editor, 1, 2)]);
    undo(editor);
    const before = snapshot(workbook);
    const selection = getSelection(editor);
    const listener = vi.fn();
    subscribe(editor, listener);
    expect(runOps(editor, [putNumber(editor, 0, 9), ...make(editor)])).toEqual({ ok: false, code: "limit-exceeded" });
    expectSame(workbook, before);
    expect(getSelection(editor)).toBe(selection);
    expect(listener).not.toHaveBeenCalled();
    expect(redo(editor)).toBe(true);
    expect(readCell(first(editor), 1, 0).v).toBe(2);
  });
});

describe("선택과 알림", () => {
  it("명령, 되돌리기, 다시 하기가 한 번씩 알리고, 알릴 때는 모두 끝나 있다", () => {
    const editor = createEditor();
    const events: unknown[] = [];
    subscribe(editor, (event) => events.push([event.type, readCell(first(editor), 0, 0).v, canUndo(editor)]));
    runOps(editor, [putNumber(editor, 0, 1), putNumber(editor, 1, 2), { type: "rows", sheetId: first(editor).id, at: 5, put: 1 }]);
    undo(editor);
    redo(editor);
    undo(editor);
    undo(editor);
    expect(events).toEqual([["document", 1, true], ["document", 0, false], ["document", 1, true], ["document", 0, false]]);
  });

  it("되돌리면 명령 앞의 선택과 시트로, 다시 하면 명령 뒤의 선택으로 간다", () => {
    const editor = createEditor();
    const home = first(editor);
    const other = createSheet("둘째");
    const at = { row: 2, col: 2 };
    select(editor, { r1: 3, c1: 1, r2: 1, c2: 4 });
    const before = getSelection(editor);
    runOps(editor, [{ type: "sheets", sheets: [home, other] }], { sheetId: other.id, anchor: at, focus: at, whole: "none" });
    expect(getSelection(editor)).toMatchObject({ sheetId: other.id, active: at });
    select(editor, { row: 9, col: 9 });
    undo(editor);
    expect(getSelection(editor)).toEqual(before);
    redo(editor);
    expect(getSelection(editor)).toMatchObject({ sheetId: other.id, active: at });
  });

  it("선택을 바뀐 표에 맞춘다", () => {
    const editor = createEditor();
    const sheetId = first(editor).id;
    select(editor, { row: 99, col: 25 });
    runOps(editor, [{ type: "rows", sheetId, at: 0, cut: 90 }]);
    expect(getSelection(editor).active).toEqual({ row: 9, col: 25 });
    select(editor, { row: 1, col: 1 });
    runOps(editor, [{ type: "merges", sheetId, merges: [{ r1: 0, c1: 0, r2: 2, c2: 2 }] }]);
    expect(getSelection(editor)).toMatchObject({ active: { row: 0, col: 0 }, range: { r1: 0, c1: 0, r2: 2, c2: 2 } });
    undo(editor);
    expect(getSelection(editor)).toMatchObject({ active: { row: 1, col: 1 }, range: { r1: 1, c1: 1, r2: 1, c2: 1 } });
  });
});

// 계획의 실측(부록)은 서식 적용 2.2ms·되돌리기 1.7ms, 5만 행 지우기 2.7ms·0.65ms·2.2ms다. 재려면 다른 일이 없을 때 SHEET_PERF=1로 돌린다.
it("200만 칸을 바꾸는 명령과 되돌리기가 화면을 멈추지 않는다", () => {
  const workbook = createWorkbook();
  const sheet = workbook.sheets[0]!;
  for (let c = 0; c < 20; c++) for (let r = 0; r < 100_000; r++) writeCell(sheet, r, c, KIND.number, r * 1.25 + c, c % 5);
  for (let i = 0; i < 5000; i++) sheet.merges.push({ r1: i * 20 + 2, c1: 20, r2: i * 20 + 4, c2: 22 });
  fitTable(sheet);
  const editor = createEditor(workbook);
  const time = (name: string, run: () => unknown) => {
    const start = performance.now();
    run();
    const took = performance.now() - start;
    if (process.env.SHEET_PERF) console.log(`${name} ${took.toFixed(2)}ms, 기록 ${stateOf(editor).history.reduce((sum, entry) => sum + entry.bytes, 0)}바이트`);
    // 다른 일과 함께 돌면 몇 배로 는다. 평소에는 화면이 멈출 만큼 느려진 것만 잡는다.
    expect(took).toBeLessThan(process.env.SHEET_PERF ? 200 : 2000);
  };
  const { id: sheetId } = sheet;
  const columns = Array.from({ length: 20 }, () => ({ s: new Uint16Array(100_000).fill(3) }));
  const merges = sheet.merges.filter((m) => m.r1 < 1000 || m.r1 >= 51_000).map((m) => (m.r1 < 1000 ? m : { ...m, r1: m.r1 - 50_000, r2: m.r2 - 50_000 }));
  for (let round = 0; round < (process.env.SHEET_PERF ? 3 : 1); round++) {
    time("한 칸", () => runOps(editor, [putNumber(editor, 0, 1)]));
    time("서식 200만 칸", () => runOps(editor, [{ type: "cells", sheetId, row: 0, col: 0, columns: structuredClone(columns) }]));
    time("서식 되돌리기", () => undo(editor));
    time("5만 행 지우기", () => runOps(editor, [{ type: "merges", sheetId, merges }, { type: "rows", sheetId, at: 1000, cut: 50_000 }]));
    time("지우기 되돌리기", () => undo(editor));
    time("지우기 다시 하기", () => redo(editor));
    undo(editor);
    undo(editor);
  }
  expect(readCell(sheet, 99_999, 19)).toEqual({ k: KIND.number, v: 99_999 * 1.25 + 19, s: 4 });
});
