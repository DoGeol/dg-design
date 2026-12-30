import clsx from "clsx";
import * as React from "react";

import { Checkbox } from "../../checkbox/Checkbox";
import { alignClass, columnId, type DataColumn, type DataTableFilters, type DataTableLabels, type DataTableSort } from "../model/data-table-model";
import { ColumnResizer } from "./ColumnResizer";
import { DataTableColumnFilter } from "./DataTableColumnFilter";
import { DataTableListSort } from "./DataTableListSort";

/** `resizable`일 때 머리글 경계가 부르는 함수. */
export type ColumnResize = {
  onResize: (id: string, width: number, header: HTMLTableRowElement) => void;
  onResizeCommit: (id: string, width: number, header: HTMLTableRowElement) => void;
  onResizeEnd: () => void;
  onResizeReset: (id: string) => void;
};

type DataTableHeaderProps<T> = {
  columns: readonly DataColumn<T>[];
  caption: string;
  labels: DataTableLabels;
  selectable: boolean;
  /** 펼치기 칸의 위치. 칸이 없으면 undefined. */
  expandStyle: React.CSSProperties | undefined;
  openable: boolean;
  /** 남는 폭을 받는 빈 칸을 넣을 자리. 없으면 undefined. */
  fillAt: number | undefined;
  resize: ColumnResize | undefined;
  rowCount: number;
  /** 좁으면 목록이 되는 표. */
  list: boolean;
  selectedCount: number;
  allSelected: boolean;
  someSelected: boolean;
  sort: DataTableSort;
  filters: DataTableFilters;
  /** 필터 창에 보일 결과 건수. 불러오는 중이면 null. */
  filterResult: string | null;
  virtual: boolean;
  pinStyle: (column: DataColumn<T>) => React.CSSProperties | undefined;
  onSort: (id: string) => void;
  onSortChange: (sort: DataTableSort) => void;
  onFilter: (id: string, value: string) => void;
  onToggleAll: () => void;
};

export function DataTableHeader<T>({
  columns,
  caption,
  labels,
  selectable,
  expandStyle,
  openable,
  fillAt,
  resize,
  rowCount,
  list,
  selectedCount,
  allSelected,
  someSelected,
  sort,
  filters,
  filterResult,
  virtual,
  pinStyle,
  onSort,
  onSortChange,
  onFilter,
  onToggleAll,
}: DataTableHeaderProps<T>): React.ReactElement {
  const heads = columns.map((column) => {
    const id = columnId(column);
    const direction = sort?.id === id ? sort.direction : undefined;
    return (
      <th
        key={id}
        scope="col"
        role={list ? "columnheader" : undefined}
        // 경계의 이름이 머리글 이름에 섞이면 칸마다 "이름 열 폭"까지 읽힌다.
        aria-label={resize ? column.header : undefined}
        className={clsx("dds-table__head", column.pin && "dds-data-table__pinned", alignClass(column))}
        style={pinStyle(column)}
        aria-sort={column.sortable ? (direction === "asc" ? "ascending" : direction === "desc" ? "descending" : "none") : undefined}
      >
        <div className="dds-data-table__heading">
          {column.sortable ? (
            <button type="button" className="dds-data-table__sort" aria-label={labels.sort(column.header)} onClick={() => onSort(id)}>
              <span className="dds-data-table__heading-label">{column.header}</span><SortIcon direction={direction} />
            </button>
          ) : <span className="dds-data-table__heading-label">{column.header}</span>}
          {column.filter ? (
            <DataTableColumnFilter
              header={column.header}
              filter={column.filter}
              value={filters[id] ?? ""}
              labels={labels}
              result={filterResult}
              named={list}
              onChange={(value) => onFilter(id, value)}
            />
          ) : null}
        </div>
        {resize ? (
          <ColumnResizer
            label={labels.resizeColumn(column.header)}
            width={column.width}
            side={column.pin === "right" ? "start" : "end"}
            onResize={(width, header) => resize.onResize(id, width, header)}
            onCommit={(width, header) => resize.onResizeCommit(id, width, header)}
            onEnd={resize.onResizeEnd}
            onReset={() => resize.onResizeReset(id)}
          />
        ) : null}
      </th>
    );
  });
  if (fillAt !== undefined) heads.splice(fillAt, 0, <td key=":fill" aria-hidden="true" className="dds-table__head dds-data-table__fill" />);
  const sortable = list ? columns.filter((column) => column.sortable) : [];
  return (
    <thead className="dds-table__header" role={list ? "rowgroup" : undefined}>
      <tr className="dds-table__row" role={list ? "row" : undefined} aria-rowindex={virtual ? 1 : undefined}>
        {selectable ? (
          <th scope="col" role={list ? "columnheader" : undefined} className="dds-table__head dds-data-table__pinned dds-data-table__select" style={{ left: 0 }}>
            <Checkbox
              aria-label={labels.selectAll(caption)}
              checked={allSelected}
              disabled={rowCount === 0}
              indeterminate={someSelected}
              motion="none"
              onChange={onToggleAll}
            />
            {list && selectedCount > 0 ? <span className="dds-data-table__list-count">{labels.selected(selectedCount)}</span> : null}
          </th>
        ) : null}
        {expandStyle ? <td className="dds-table__head dds-data-table__pinned dds-data-table__expand" style={expandStyle} /> : null}
        {heads}
        {/* 이름 없는 th는 화면 낭독기에 빈 머리글로 읽힌다. 버튼마다 이름이 있어 머리글이 필요 없다. */}
        {openable ? <td className="dds-table__head dds-data-table__pinned dds-data-table__open" style={{ right: 0 }} /> : null}
      </tr>
      {/* 머리글 줄의 칸으로 넣으면 끝 칸이 바뀌어 고정 열·flush 규칙이 어긋난다. */}
      {sortable.length > 0 ? (
        <tr role="row" className="dds-data-table__list-tools">
          <td role="cell" colSpan={columns.length}>
            <DataTableListSort columns={sortable} sort={sort} labels={labels} onSort={onSortChange} />
          </td>
        </tr>
      ) : null}
    </thead>
  );
}

const SORT_PATH = { asc: "M4 10l4-4 4 4", desc: "M4 6l4 4 4-4", none: "M5 6.5l3-3 3 3M5 9.5l3 3 3-3" } as const;

/** 저장소에 아이콘 모듈이 없다(Pagination 선례) — 정렬 방향 셰브론을 로컬로 둔다. */
function SortIcon({ direction }: { direction?: "asc" | "desc" }) {
  return (
    <svg className="dds-data-table__sort-icon" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d={SORT_PATH[direction ?? "none"]} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
