import clsx from "clsx";
import * as React from "react";

import { Checkbox } from "../../checkbox/Checkbox";
import { Skeleton } from "../../skeleton/Skeleton";
import { alignClass, columnId, rowKeyOf, type DataColumn, type DataTableLabels, type RowKey } from "../model/data-table-model";

type DataTableBodyProps<T> = {
  rows: readonly T[];
  columns: readonly DataColumn<T>[];
  rowKey: RowKey<T>;
  caption: string;
  labels: DataTableLabels;
  loading: boolean;
  emptyText: React.ReactNode;
  selectable: boolean;
  selectedSet: ReadonlySet<React.Key>;
  virtual: false | { height: number; rowHeight: number };
  range: { first: number; end: number };
  span: number;
  pinStyle: (column: DataColumn<T>) => React.CSSProperties | undefined;
  onToggleRow: (key: React.Key) => void;
};

/** 가상 스크롤이 아닌 표의 로딩 행 수. 가상 스크롤은 높이를 채운다. */
const SKELETON_ROWS = 5;

/** 잘린 칸만 전체 글을 툴팁으로 보인다. 항상 달면 다 보이는 글에도 같은 툴팁이 뜬다. */
function titleWhenClipped({ currentTarget: content }: React.PointerEvent<HTMLElement>): void {
  if (content.scrollWidth > content.clientWidth) content.title = content.textContent ?? "";
  else content.removeAttribute("title");
}

export function DataTableBody<T>({
  rows,
  columns,
  rowKey,
  caption,
  labels,
  loading,
  emptyText,
  selectable,
  selectedSet,
  virtual,
  range,
  span,
  pinStyle,
  onToggleRow,
}: DataTableBodyProps<T>): React.ReactElement {
  if (loading) {
    const count = virtual ? Math.ceil(virtual.height / virtual.rowHeight) : SKELETON_ROWS;
    return (
      <tbody className="dds-table__body">
        {Array.from({ length: count }, (_, index) => (
          <tr key={index} aria-hidden="true" className="dds-table__row dds-data-table__row dds-data-table__skeleton-row" style={virtual ? { height: virtual.rowHeight } : undefined}>
            {selectable ? <td className="dds-table__cell dds-data-table__pinned dds-data-table__select" style={{ left: 0 }} /> : null}
            {columns.map((column) => (
              <td key={columnId(column)} className={clsx("dds-table__cell", column.pin && "dds-data-table__pinned", alignClass(column))} style={pinStyle(column)}>
                <Skeleton className="dds-data-table__skeleton" radius="small" />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    );
  }
  return (
    <tbody className="dds-table__body">
      {virtual && range.first > 0 ? <tr aria-hidden="true" className="dds-data-table__spacer"><td colSpan={span} style={{ height: range.first * virtual.rowHeight }} /></tr> : null}
      {rows.slice(range.first, range.end).map((row, offset) => {
        const index = range.first + offset;
        const key = rowKeyOf(row, rowKey);
        return (
          <tr key={key} data-row-index={index} aria-rowindex={virtual ? index + 2 : undefined} className="dds-table__row dds-data-table__row" style={virtual ? { height: virtual.rowHeight } : undefined}>
            {selectable ? (
              <td className="dds-table__cell dds-data-table__pinned dds-data-table__select" style={{ left: 0 }}>
                <Checkbox aria-label={labels.selectRow(caption, key)} checked={selectedSet.has(key)} motion="none" onChange={() => onToggleRow(key)} />
              </td>
            ) : null}
            {columns.map((column) => (
              <td key={columnId(column)} className={clsx("dds-table__cell", column.pin && "dds-data-table__pinned", alignClass(column))} style={pinStyle(column)}>
                <span className="dds-data-table__cell-content" onPointerEnter={titleWhenClipped}>{column.cell ? column.cell(row) : column.field === undefined || row[column.field] == null ? "" : String(row[column.field])}</span>
              </td>
            ))}
          </tr>
        );
      })}
      {virtual && range.end < rows.length ? <tr aria-hidden="true" className="dds-data-table__spacer"><td colSpan={span} style={{ height: (rows.length - range.end) * virtual.rowHeight }} /></tr> : null}
      {rows.length === 0 ? <tr className="dds-table__row" aria-rowindex={virtual ? 2 : undefined}><td className="dds-table__cell dds-data-table__empty" colSpan={span}><div className="dds-data-table__empty-content"><div className="dds-data-table__empty-text">{emptyText}</div></div></td></tr> : null}
    </tbody>
  );
}
