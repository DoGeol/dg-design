import { memo } from "react";
import { cellText } from "../../editor/cell-read";
import type { Sheet, Workbook } from "../../model/types";
import { spanPx } from "../layout/axis";
import { cellStyle } from "../layout/cell-style";
import type { Axis, VisibleCell } from "../layout/types";

/** 이보다 좁은 칸(px)은 여백을 뺀다. 칸은 여백과 테두리보다 좁아질 수 없어 옆 칸을 덮는다. */
const TIGHT_WIDTH = 12;

export const cellId = (gridId: string, row: number, col: number) => `${gridId}-${row}-${col}`;

interface RowProps {
  gridId: string;
  workbook: Workbook;
  sheet: Sheet;
  /** 문서는 제자리에서 바뀐다. 이 수가 바뀌어야 다시 그린다. */
  version: number;
  rows: Axis;
  cols: Axis;
  row: number;
  cells: VisibleCell[];
  /** 이 행에서 고른 열. 고르지 않은 행은 끝이 시작보다 앞이다. */
  selectedFrom: number;
  selectedTo: number;
}

export const Row = memo(function Row({ gridId, workbook, sheet, rows, cols, row, cells, selectedFrom, selectedTo }: RowProps) {
  return (
    <div role="row" aria-rowindex={row + 2} className="sheet-row" style={{ top: rows.offsets[row], height: spanPx(rows, row, row) }}>
      <div role="rowheader" aria-colindex={1} className={selectedFrom <= selectedTo ? "sheet-rowhead is-selected" : "sheet-rowhead"}>
        {row + 1}
        {/* 아래 행의 머리글이 경계를 덮는다. 그래서 윗행의 경계도 이 행이 반쪽을 갖는다. */}
        {row > 0 && <div className="sheet-row-resizer is-previous" data-resize-row={row - 1} />}
        <div className="sheet-row-resizer" data-resize-row={row} />
      </div>
      {cells.map((cell) => {
        const { col, rowSpan, colSpan } = cell;
        const width = spanPx(cols, col, col + colSpan - 1);
        const style = cellStyle(workbook.styles, sheet, row, cell);
        const text = cellText(workbook, sheet, row, col);
        return (
          <div
            key={col}
            id={cellId(gridId, row, col)}
            role="gridcell"
            aria-colindex={col + 2}
            aria-rowspan={rowSpan > 1 ? rowSpan : undefined}
            aria-colspan={colSpan > 1 ? colSpan : undefined}
            aria-selected={col + colSpan > selectedFrom && col <= selectedTo}
            className={width < TIGHT_WIDTH ? "sheet-cell is-tight" : "sheet-cell"}
            style={{
              ...style,
              left: cols.offsets[col],
              width,
              height: rowSpan > 1 ? spanPx(rows, row, row + rowSpan - 1) : undefined,
            }}
          >
            {style.whiteSpace ? text : text.replace(/\r?\n/g, " ")}
          </div>
        );
      })}
    </div>
  );
});
