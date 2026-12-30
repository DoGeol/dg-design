import clsx from "clsx";
import * as React from "react";

import { Button } from "../../button/Button";
import { Checkbox } from "../../checkbox/Checkbox";
import { ChevronRightIcon } from "../../icon/chevron-right-icon";
import { useSkeletonWave } from "../../internal/skeleton-loading";
import { Skeleton } from "../../skeleton/Skeleton";
import { alignClass, columnId, listSlots, rowKeyOf, type DataColumn, type DataTableLabels, type RowKey } from "../model/data-table-model";
import { ExpandedRow } from "./ExpandedRow";
import { onRowAuxClick, onRowClick, onRowMouseDown, ROW_ACTION } from "./row-press";

type DataTableBodyProps<T> = {
  rows: readonly T[];
  columns: readonly DataColumn<T>[];
  rowKey: RowKey<T>;
  caption: string;
  labels: DataTableLabels;
  loading: boolean;
  /** 보일 행이 없던 첫 요청이다. Skeleton을 0.2초 늦게 보인다. */
  late: boolean;
  /** 방금 Skeleton이 행으로 바뀌었다. */
  revealing: boolean;
  emptyText: React.ReactNode;
  selectable: boolean;
  rowLabel: ((row: T) => string) | undefined;
  onRowOpen: ((row: T) => void) | undefined;
  renderExpanded: ((row: T) => React.ReactNode) | undefined;
  expandedSet: ReadonlySet<React.Key>;
  /** 펼치기 칸의 위치. 칸이 없으면 undefined. */
  expandStyle: React.CSSProperties | undefined;
  /** 남는 폭을 받는 빈 칸을 넣을 자리. 없으면 undefined. */
  fillAt: number | undefined;
  selectedSet: ReadonlySet<React.Key>;
  virtual: false | { height: number; rowHeight: number };
  range: { first: number; end: number };
  span: number;
  pinStyle: (column: DataColumn<T>) => React.CSSProperties | undefined;
  onToggleRow: (key: React.Key) => void;
  onToggleExpanded: (key: React.Key) => void;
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
  late,
  revealing,
  emptyText,
  selectable,
  rowLabel,
  onRowOpen,
  renderExpanded,
  expandedSet,
  expandStyle,
  fillAt,
  selectedSet,
  virtual,
  range,
  span,
  pinStyle,
  onToggleRow,
  onToggleExpanded,
}: DataTableBodyProps<T>): React.ReactElement {
  const expandedId = React.useId();
  const bodyRef = React.useRef<HTMLTableSectionElement>(null);
  useSkeletonWave(bodyRef, loading);
  const slotOf = React.useMemo(() => listSlots(columns), [columns]);
  // display를 바꾼 표는 Safari가 표로 읽지 않는다. 목록이 되는 표에만 역할을 다시 적는다.
  const role = (name: string) => (slotOf ? name : undefined);
  const cells = (render: (column: DataColumn<T>) => React.ReactNode, rowAction: boolean) => {
    const list = columns.map((column) => {
      const { at, ...slot } = slotOf?.(column) ?? {};
      return (
        <td
          key={columnId(column)}
          role={role("cell")}
          className={clsx("dds-table__cell", column.pin && "dds-data-table__pinned", alignClass(column))}
          style={at === undefined ? pinStyle(column) : ({ ...pinStyle(column), "--dds-list-at": at } as React.CSSProperties)}
          {...slot}
          {...(rowAction && column.rowAction && { [ROW_ACTION]: "" })}
        >
          {render(column)}
        </td>
      );
    });
    if (fillAt !== undefined) list.splice(fillAt, 0, <td key=":fill" aria-hidden="true" className="dds-table__cell dds-data-table__fill" />);
    return list;
  };
  if (loading) {
    const count = virtual ? Math.ceil(virtual.height / virtual.rowHeight) : SKELETON_ROWS;
    return (
      <tbody ref={bodyRef} className="dds-table__body dds-data-table__waiting" data-late={late || undefined}>
        {Array.from({ length: count }, (_, index) => (
          <tr key={index} aria-hidden="true" className="dds-table__row dds-data-table__row dds-data-table__skeleton-row" style={virtual ? { height: virtual.rowHeight } : undefined}>
            {selectable ? <td className="dds-table__cell dds-data-table__pinned dds-data-table__select" style={{ left: 0 }} /> : null}
            {expandStyle ? <td className="dds-table__cell dds-data-table__pinned dds-data-table__expand" style={expandStyle} /> : null}
            {cells(() => <Skeleton className="dds-data-table__skeleton" radius="small" />, false)}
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
    <tbody role={role("rowgroup")} className="dds-table__body" data-revealing={revealing || undefined}>
      {virtual && range.first > 0 ? <tr aria-hidden="true" className="dds-data-table__spacer"><td colSpan={span} style={{ height: range.first * virtual.rowHeight }} /></tr> : null}
      {rows.slice(range.first, range.end).map((row, offset) => {
        const index = range.first + offset;
        const key = rowKeyOf(row, rowKey);
        const label = rowLabel?.(row);
        const detail = renderExpanded?.(row);
        const expanded = expandedSet.has(key);
        const rowElement = (
          <tr key={key} role={role("row")} data-row-index={index} aria-rowindex={virtual ? index + 2 : undefined} className="dds-table__row dds-data-table__row" style={virtual ? { height: virtual.rowHeight } : undefined} {...press}>
            {selectable ? (
              <td role={role("cell")} className="dds-table__cell dds-data-table__pinned dds-data-table__select" style={{ left: 0 }}>
                <Checkbox aria-label={labels.selectRow(caption, label ?? key)} checked={selectedSet.has(key)} motion="none" onChange={() => onToggleRow(key)} />
              </td>
            ) : null}
            {expandStyle ? (
              <td role={role("cell")} className="dds-table__cell dds-data-table__pinned dds-data-table__expand" style={expandStyle}>
                {detail == null ? null : (
                  <Button
                    size="xsmall"
                    intent="neutral"
                    variant="ghost"
                    iconOnly
                    aria-label={labels.expandRow(label ?? String(key))}
                    aria-expanded={expanded}
                    aria-controls={`${expandedId}-${index}`}
                    onClick={() => onToggleExpanded(key)}
                  >
                    <ChevronRightIcon size={16} />
                  </Button>
                )}
              </td>
            ) : null}
            {cells((column) => (
              <span className="dds-data-table__cell-content" onPointerEnter={titleWhenClipped}>{column.cell ? column.cell(row) : column.field === undefined || row[column.field] == null ? "" : String(row[column.field])}</span>
            ), true)}
            {onRowOpen ? (
              <td role={role("cell")} className="dds-table__cell dds-data-table__pinned dds-data-table__open" style={{ right: 0 }} {...{ [ROW_ACTION]: "" }}>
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
        if (!renderExpanded) return rowElement;
        return (
          <React.Fragment key={key}>
            {rowElement}
            <ExpandedRow list={slotOf !== undefined} id={`${expandedId}-${index}`} open={expanded && detail != null} span={span}>{detail}</ExpandedRow>
          </React.Fragment>
        );
      })}
      {virtual && range.end < rows.length ? <tr aria-hidden="true" className="dds-data-table__spacer"><td colSpan={span} style={{ height: (rows.length - range.end) * virtual.rowHeight }} /></tr> : null}
      {rows.length === 0 ? <tr role={role("row")} className="dds-table__row" aria-rowindex={virtual ? 2 : undefined}><td role={role("cell")} className="dds-table__cell dds-data-table__empty" colSpan={span}><div className="dds-data-table__empty-content"><div className="dds-data-table__empty-text">{emptyText}</div></div></td></tr> : null}
    </tbody>
  );
}
