import { MAX_ROWS } from "./address";
import type { Column, Sheet } from "./types";

/** `Column.k`의 값. */
export const KIND = { empty: 0, number: 1, text: 2, boolean: 3, error: 4 } as const;

/** 오류 칸의 `v`는 이 목록의 번호다. */
export const ERROR_NAMES: readonly string[] = [
  "#NULL!",
  "#DIV/0!",
  "#VALUE!",
  "#REF!",
  "#NAME?",
  "#NUM!",
  "#N/A",
  "#GETTING_DATA",
  "#SPILL!",
  "#CALC!",
  "#FIELD!",
  "#BLOCKED!",
  "#CONNECT!",
  "#BUSY!",
  "#UNKNOWN!",
];

/** 잘라 낸 행. 병합은 들지 않는다. */
export interface RowBlock {
  cols: (Column | undefined)[];
  height: Float64Array;
  format: Uint16Array;
}

/** 떼어 낸 열. 열 객체는 복사가 아니라 참조다. */
export interface ColumnBlock {
  cols: (Column | undefined)[];
  width: Float64Array;
  format: Uint16Array;
}

type Plane = Float64Array | Uint8Array | Uint16Array;

export function newColumn(length: number): Column {
  return { v: new Float64Array(length), k: new Uint8Array(length), s: new Uint16Array(length) };
}

function grown<T extends Plane>(from: T, length: number): T {
  const to = new (from.constructor as new (length: number) => T)(length);
  to.set(from);
  return to;
}

function growColumn(col: Column, length: number): void {
  col.v = grown(col.v, length);
  col.k = grown(col.k, length);
  col.s = grown(col.s, length);
}

/** `rows`줄이 들어갈 자리를 잡는다. 표의 크기(`rowCount`)는 바꾸지 않는다. */
export function ensureRows(sheet: Sheet, rows: number): void {
  if (rows <= sheet.rowCap) return;
  const cap = Math.max(rows, Math.min(sheet.rowCap * 2, MAX_ROWS));
  for (const col of sheet.cols) if (col) growColumn(col, cap);
  sheet.rowHeight = grown(sheet.rowHeight, cap);
  sheet.rowFormat = grown(sheet.rowFormat, cap);
  sheet.rowCap = cap;
}

/** 열의 배열을 준다. 빈 열이면 만든다. */
export function ensureColumn(sheet: Sheet, col: number): Column {
  return (sheet.cols[col] ??= newColumn(sheet.rowCap));
}

/** 빈 칸은 `{ k: 0, v: 0, s }`다. 많은 칸을 훑을 때는 `sheet.cols`의 배열을 바로 읽는다. */
export function readCell(sheet: Sheet, row: number, col: number): { k: number; v: number; s: number } {
  const column = sheet.cols[col];
  return { k: column?.k[row] ?? 0, v: column?.v[row] ?? 0, s: column?.s[row] ?? 0 };
}

/** 모자라면 자리를 늘린다. 표의 크기(`rowCount`·`colCount`)는 바꾸지 않는다. */
export function writeCell(sheet: Sheet, row: number, col: number, k: number, v: number, s: number): void {
  if (row >= sheet.rowCap) ensureRows(sheet, row + 1);
  const column = ensureColumn(sheet, col);
  column.k[row] = k;
  column.v[row] = v;
  column.s[row] = s;
}

function pullUp(plane: Plane, at: number, count: number, end: number): void {
  plane.copyWithin(at, at + count, end);
  plane.fill(0, end - count, end);
}

function pushDown<T extends Plane>(plane: T, at: number, count: number, end: number, data: T | undefined): void {
  plane.copyWithin(at + count, at, end);
  if (data) plane.set(data, at);
  else plane.fill(0, at, at + count);
}

/** 이어진 행을 잘라 낸다. 줄이 표 안에 있는지와 병합은 부르는 쪽이 본다. */
export function cutRows(sheet: Sheet, at: number, count: number): RowBlock {
  const end = sheet.rowCount;
  const cut = <T extends Plane>(plane: T): T => {
    const taken = plane.slice(at, at + count) as T;
    pullUp(plane, at, count, end);
    return taken;
  };
  const block: RowBlock = {
    cols: sheet.cols.map((col) => col && { v: cut(col.v), k: cut(col.k), s: cut(col.s) }),
    height: cut(sheet.rowHeight),
    format: cut(sheet.rowFormat),
  };
  sheet.rowCount = end - count;
  return block;
}

/** 빈 행을 몇 줄, 또는 잘라 낸 행을 끼운다. 한계와 병합은 부르는 쪽이 본다. */
export function putRows(sheet: Sheet, at: number, rows: number | RowBlock): void {
  const block = typeof rows === "number" ? undefined : rows;
  const count = typeof rows === "number" ? rows : rows.height.length;
  const end = sheet.rowCount;
  ensureRows(sheet, end + count);
  sheet.cols.forEach((col, i) => {
    if (!col) return;
    const data = block?.cols[i];
    pushDown(col.v, at, count, end, data?.v);
    pushDown(col.k, at, count, end, data?.k);
    pushDown(col.s, at, count, end, data?.s);
  });
  pushDown(sheet.rowHeight, at, count, end, block?.height);
  pushDown(sheet.rowFormat, at, count, end, block?.format);
  sheet.rowCount = end + count;
}

/** 이어진 열을 떼어 낸다. 열이 표 안에 있는지와 병합은 부르는 쪽이 본다. */
export function cutColumns(sheet: Sheet, at: number, count: number): ColumnBlock {
  const cut = <T extends Float64Array | Uint16Array>(info: T): T => {
    const taken = info.slice(at, at + count) as T;
    const last = info[info.length - 1]!;
    info.copyWithin(at, at + count);
    // `<col max="16384">`처럼 끝까지 이어진 열 정보가 넣기 → 되돌리기에서 끊기지 않게 끝 값을 잇는다.
    // shortcut: 마지막 열들의 값이 서로 다르면 넣기에서 밀려난 값을 잃는다. 그런 파일이 나오면 밀려난 값도 조각에 싣는다.
    info.fill(last, info.length - count);
    return taken;
  };
  const block = { cols: sheet.cols.splice(at, count), width: cut(sheet.colWidth), format: cut(sheet.colFormat) };
  sheet.colCount -= count;
  return block;
}

/** 빈 열을 몇 개, 또는 떼어 낸 열을 끼운다. 한계와 병합은 부르는 쪽이 본다. */
export function putColumns(sheet: Sheet, at: number, columns: number | ColumnBlock): void {
  const count = typeof columns === "number" ? columns : columns.cols.length;
  const block = typeof columns === "number" ? undefined : columns;
  const cols = block ? block.cols : new Array<undefined>(count).fill(undefined);
  // 떼어 둔 동안 표가 용량을 늘렸으면 배열이 짧다. 그대로 두면 끝 행에 쓴 값이 소리 없이 사라진다.
  for (const col of cols) if (col && col.k.length < sheet.rowCap) growColumn(col, sheet.rowCap);
  // 펼쳐 넘기는(...) 인자는 열 한계 16,384개까지라 호출 스택에 걸리지 않는다.
  sheet.cols.splice(at, 0, ...cols);
  sheet.colWidth.copyWithin(at + count, at);
  sheet.colFormat.copyWithin(at + count, at);
  if (block) {
    sheet.colWidth.set(block.width, at);
    sheet.colFormat.set(block.format, at);
  } else {
    sheet.colWidth.fill(NaN, at, at + count);
    sheet.colFormat.fill(0, at, at + count);
  }
  sheet.colCount += count;
}
