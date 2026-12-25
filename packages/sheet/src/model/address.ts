import type { CellRef, Range } from "./types";

export const MAX_ROWS = 1_048_576;
export const MAX_COLS = 16_384;

/** 0 → `A`, 26 → `AA`. */
export function columnName(col: number): string {
  let name = "";
  for (let n = col + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

export function cellName({ row, col }: CellRef): string {
  return columnName(col) + (row + 1);
}

/** 한 칸이면 `A1`, 아니면 `A1:B2`. */
export function rangeName({ r1, c1, r2, c2 }: Range): string {
  const start = cellName({ row: r1, col: c1 });
  return r1 === r2 && c1 === c2 ? start : `${start}:${cellName({ row: r2, col: c2 })}`;
}

/** 주소가 아니거나 Excel의 행·열 한계를 넘으면 null. */
export function parseCell(text: string): CellRef | null {
  const match = /^([A-Z]{1,3})([1-9]\d{0,6})$/.exec(text);
  if (!match) return null;
  let col = 0;
  for (const letter of match[1]!) col = col * 26 + letter.charCodeAt(0) - 64;
  const row = Number(match[2]);
  return row <= MAX_ROWS && col <= MAX_COLS ? { row: row - 1, col: col - 1 } : null;
}

/** `B2:A1`처럼 뒤집힌 주소도 바로 세운다. */
export function parseRange(text: string): Range | null {
  const [first = "", second = first, ...rest] = text.split(":");
  const a = parseCell(first);
  const b = parseCell(second);
  if (!a || !b || rest.length > 0) return null;
  return {
    r1: Math.min(a.row, b.row),
    c1: Math.min(a.col, b.col),
    r2: Math.max(a.row, b.row),
    c2: Math.max(a.col, b.col),
  };
}
