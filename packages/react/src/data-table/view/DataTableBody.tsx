import clsx from "clsx";
import * as React from "react";

import { Button } from "../../button/Button";
import { Checkbox } from "../../checkbox/Checkbox";
import { ChevronRightIcon } from "../../icon/chevron-right-icon";
import { Skeleton } from "../../skeleton/Skeleton";
import { alignClass, columnId, rowKeyOf, type DataColumn, type DataTableLabels, type RowKey } from "../model/data-table-model";
import { onRowAuxClick, onRowClick, onRowMouseDown, ROW_ACTION } from "./row-press";

type DataTableBodyProps<T> = {
  rows: readonly T[];
  columns: readonly DataColumn<T>[];
  rowKey: RowKey<T>;
  caption: string;
  labels: DataTableLabels;
  loading: boolean;
  emptyText: React.ReactNode;
  selectable: boolean;
  rowLabel: ((row: T) => string) | undefined;
  onRowOpen: ((row: T) => void) | undefined;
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
  rowLabel,
  onRowOpen,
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
            {onRowOpen ? <td className="dds-table__cell dds-data-table__pinned dds-data-table__open" style={{ right: 0 }} /> : null}
          </tr>
        ))}
      </tbody>
    );
  }
  const pressable = onRowOpen !== undefined || columns.some((column) => column.rowAction);
  // tr에 role이나 tabIndex를 주면 표의 구조가 읽히지 않는다. 키보드는 칸 안의 링크나 버튼을 쓴다.
  const press = pressable ? { onClick: onRowClick, onAuxClick: onRowAuxClick, onMouseDown: onRowMouseDown } : undefined;
  return (
    <tbody className="dds-table__body">
      {virtual && range.first > 0 ? <tr aria-hidden="true" className="dds-data-table__spacer"><td colSpan={span} style={{ height: range.first * virtual.rowHeight }} /></tr> : null}
      {rows.slice(range.first, range.end).map((row, offset) => {
        const index = range.first + offset;
        const key = rowKeyOf(row, rowKey);
        const label = rowLabel?.(row);
        return (
          <tr key={key} data-row-index={index} aria-rowindex={virtual ? index + 2 : undefined} className="dds-table__row dds-data-table__row" style={virtual ? { height: virtual.rowHeight } : undefined} {...press}>
            {selectable ? (
              <td className="dds-table__cell dds-data-table__pinned dds-data-table__select" style={{ left: 0 }}>
                <Checkbox aria-label={labels.selectRow(caption, label ?? key)} checked={selectedSet.has(key)} motion="none" onChange={() => onToggleRow(key)} />
              </td>
            ) : null}
            {columns.map((column) => (
              <td key={columnId(column)} className={clsx("dds-table__cell", column.pin && "dds-data-table__pinned", alignClass(column))} style={pinStyle(column)} {...(column.rowAction && { [ROW_ACTION]: "" })}>
                <span className="dds-data-table__cell-content" onPointerEnter={titleWhenClipped}>{column.cell ? column.cell(row) : column.field === undefined || row[column.field] == null ? "" : String(row[column.field])}</span>
              </td>
            ))}
            {onRowOpen ? (
              <td className="dds-table__cell dds-data-table__pinned dds-data-table__open" style={{ right: 0 }} {...{ [ROW_ACTION]: "" }}>
                <Button
                  size="xsmall"
                  intent="neutral"
                  variant="ghost"
                  iconOnly
                  aria-label={labels.openRow(label ?? String(key))}
                  onClick={(event) => {
                    // Safari는 누른 버튼에 포커스를 주지 않아, 연 창을 닫을 때 돌아올 곳을 잃는다.
                    event.currentTarget.focus({ preventScroll: true });
                    onRowOpen(row);
                  }}
                >
                  <ChevronRightIcon size={16} />
                </Button>
              </td>
            ) : null}
          </tr>
        );
      })}
      {virtual && range.end < rows.length ? <tr aria-hidden="true" className="dds-data-table__spacer"><td colSpan={span} style={{ height: (rows.length - range.end) * virtual.rowHeight }} /></tr> : null}
      {rows.length === 0 ? <tr className="dds-table__row" aria-rowindex={virtual ? 2 : undefined}><td className="dds-table__cell dds-data-table__empty" colSpan={span}><div className="dds-data-table__empty-content"><div className="dds-data-table__empty-text">{emptyText}</div></div></td></tr> : null}
    </tbody>
  );
}
