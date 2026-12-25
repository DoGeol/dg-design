import { type ColumnBlock, type RowBlock, cutColumns, cutRows, ensureColumn, putColumns, putRows } from "../model/column-store";
import type { Column, Merge, Sheet, SheetId, Workbook } from "../model/types";
import { findSheet } from "../model/workbook";

/**
 * 되돌림 조각. 문서를 바꾸는 일은 모두 이것으로 한다. 적용하면 문서를 제자리에서 고치고 역 조각을 준다.
 * 배열과 목록은 복사하지 않고 넘겨받는다. 조각을 만든 쪽은 넘긴 뒤에 다시 쓰지 않는다.
 */
export type Op =
  /** 사각형. 왼쪽 열부터 새 값을 담는다. 안 바뀌는 면과 열은 비운다. */
  | { type: "cells"; sheetId: SheetId; row: number; col: number; columns: (Partial<Column> | undefined)[] }
  /** `put`은 빈 줄의 수, 또는 되살릴 줄이다. 병합은 옮기지 않으므로 `merges` 조각을 함께 엮는다. */
  | { type: "rows"; sheetId: SheetId; at: number; put: number | RowBlock }
  | { type: "rows"; sheetId: SheetId; at: number; cut: number }
  | { type: "cols"; sheetId: SheetId; at: number; put: number | ColumnBlock }
  | { type: "cols"; sheetId: SheetId; at: number; cut: number }
  /** 표 끝의 빈 열을 더하거나(음수면) 뺀다. 표 밖의 열에 적힌 너비와 서식은 제자리에 둔다. */
  | { type: "cols"; sheetId: SheetId; grow: number }
  /** 시트의 새 병합 목록 전체. */
  | { type: "merges"; sheetId: SheetId; merges: Merge[] }
  /** `at`부터 이어진 줄의 새 크기. 단위와 "기본"의 값은 `Sheet`의 `rowHeight`(pt, 0)·`colWidth`(글자 수, NaN)와 같다. */
  | { type: "size"; sheetId: SheetId; axis: "row" | "column"; at: number; sizes: Float64Array }
  /** `at`부터 이어진 줄의 새 서식 번호. */
  | { type: "format"; sheetId: SheetId; axis: "row" | "column"; at: number; formats: Uint16Array }
  /** 새 시트 목록 전체. */
  | { type: "sheets"; sheets: Sheet[] }
  | { type: "sheets"; sheetId: SheetId; name: string };

/** 배열 객체 하나가 자료 말고 더 쓰는 메모리의 어림. 안 세면 한 칸짜리 편집 수백만 개가 예산에 걸리지 않는다. */
const ARRAY_OVERHEAD = 200;

/** `data`를 끼우고, 있던 값을 `data`에 담는다. */
function swap(plane: Float64Array | Uint8Array | Uint16Array, at: number, data: Float64Array | Uint8Array | Uint16Array): void {
  const old = plane.slice(at, at + data.length);
  plane.set(data, at);
  data.set(old);
}

export function applyOp(workbook: Workbook, op: Op): Op {
  if (op.type === "sheets") {
    if ("sheets" in op) {
      const { sheets } = workbook;
      workbook.sheets = op.sheets;
      return { type: "sheets", sheets };
    }
    const sheet = findSheet(workbook, op.sheetId)!;
    const { name } = sheet;
    sheet.name = op.name;
    return { ...op, name };
  }

  const sheet = findSheet(workbook, op.sheetId)!;
  const { sheetId } = op;
  switch (op.type) {
    case "cells":
      op.columns.forEach((data, i) => {
        if (!data) return;
        const column = ensureColumn(sheet, op.col + i);
        if (data.v) swap(column.v, op.row, data.v);
        if (data.k) swap(column.k, op.row, data.k);
        if (data.s) swap(column.s, op.row, data.s);
      });
      return op;
    case "rows":
      if ("cut" in op) return { type: "rows", sheetId, at: op.at, put: cutRows(sheet, op.at, op.cut) };
      putRows(sheet, op.at, op.put);
      return { type: "rows", sheetId, at: op.at, cut: typeof op.put === "number" ? op.put : op.put.height.length };
    case "cols":
      if ("grow" in op) {
        sheet.colCount += op.grow;
        sheet.cols = Array.from({ length: sheet.colCount }, (_, c) => sheet.cols[c]);
        return { type: "cols", sheetId, grow: -op.grow };
      }
      if ("cut" in op) return { type: "cols", sheetId, at: op.at, put: cutColumns(sheet, op.at, op.cut) };
      putColumns(sheet, op.at, op.put);
      return { type: "cols", sheetId, at: op.at, cut: typeof op.put === "number" ? op.put : op.put.cols.length };
    case "merges": {
      const { merges } = sheet;
      sheet.merges = op.merges;
      return { type: "merges", sheetId, merges };
    }
    case "size":
      swap(op.axis === "row" ? sheet.rowHeight : sheet.colWidth, op.at, op.sizes);
      return op;
    case "format":
      swap(op.axis === "row" ? sheet.rowFormat : sheet.colFormat, op.at, op.formats);
      return op;
  }
}

function arrayBytes(arrays: (ArrayBufferView | undefined)[]): number {
  return arrays.reduce((sum, array) => sum + (array ? array.byteLength + ARRAY_OVERHEAD : 0), 0);
}

function columnBytes(columns: (Partial<Column> | undefined)[]): number {
  return columns.reduce((sum, column) => sum + (column ? arrayBytes([column.v, column.k, column.s]) : 0), 0);
}

const mergeBytes = (merges: Merge[]) => merges.length * 32;

/** 기록이 붙잡은 조각의 바이트. 지운 시트를 세려고 지금 문서와 견주므로, 묶음을 모두 적용한 뒤에 부른다. */
export function opBytes(workbook: Workbook, op: Op): number {
  switch (op.type) {
    case "cells":
      return columnBytes(op.columns);
    case "rows":
      return "put" in op && typeof op.put !== "number" ? columnBytes(op.put.cols) + arrayBytes([op.put.height, op.put.format]) : 0;
    case "cols":
      return "put" in op && typeof op.put !== "number" ? columnBytes(op.put.cols) + arrayBytes([op.put.width, op.put.format]) : 0;
    case "merges":
      return mergeBytes(op.merges);
    case "size":
      return arrayBytes([op.sizes]);
    case "format":
      return arrayBytes([op.formats]);
    case "sheets":
      if (!("sheets" in op)) return 0;
      return op.sheets
        .filter((sheet) => !workbook.sheets.includes(sheet))
        .reduce(
          (sum, { cols, rowHeight, rowFormat, colWidth, colFormat, merges }) =>
            sum + columnBytes(cols) + arrayBytes([rowHeight, rowFormat, colWidth, colFormat]) + mergeBytes(merges),
          0,
        );
  }
}
