import { activeSheet } from "../../editor/editor";
import { runOps } from "../../editor/history";
import { selectedLines } from "../../editor/selection";
import { MAX_COL_WIDTH, MAX_ROW_HEIGHT } from "../../model/size";
import type { CommandResult, Editor } from "../../model/types";

/** `rowPx`를 거꾸로 푼다. */
const toRowHeight = (px: number) => Math.min((px * 72) / 96, MAX_ROW_HEIGHT);
/** `colPx`를 거꾸로 푼다. Excel처럼 256분의 1 단위로 적는다. */
const toColumnWidth = (px: number) => Math.min(Math.trunc((px / 7) * 256) / 256, MAX_COL_WIDTH);

function setSize(editor: Editor, axis: "row" | "column", px: number, start?: number, count?: number): CommandResult {
  const { id: sheetId, rowCount, colCount } = activeSheet(editor);
  const selected = selectedLines(editor, axis === "row" ? "row" : "col");
  const at = start ?? selected.start;
  const lines = count ?? (start === undefined ? selected.count : 1);
  const end = axis === "row" ? rowCount : colCount;
  const isInside = Number.isInteger(at) && Number.isInteger(lines) && at >= 0 && lines >= 1 && at + lines <= end;
  // 0은 모델에서 "기본 높이"라 0px로 만들 수 없다.
  const size = Math.round(px);
  if (!isInside || !(size >= 1)) return { ok: false, code: "out-of-range" };
  const sizes = new Float64Array(lines).fill(axis === "row" ? toRowHeight(size) : toColumnWidth(size));
  return runOps(editor, [{ type: "size", sheetId, axis, at, sizes }]);
}

/** 행 높이. 줄을 안 주면 선택한 행이다. Excel의 끝(546px)보다 크면 끝에 맞춘다. 1px보다 작으면 `out-of-range`다. */
export function setRowHeight(editor: Editor, px: number, start?: number, count?: number): CommandResult {
  return setSize(editor, "row", px, start, count);
}

/** 열 너비. 줄을 안 주면 선택한 열이다. Excel의 끝(1785px)보다 크면 끝에 맞춘다. 1px보다 작으면 `out-of-range`다. */
export function setColumnWidth(editor: Editor, px: number, start?: number, count?: number): CommandResult {
  return setSize(editor, "column", px, start, count);
}
