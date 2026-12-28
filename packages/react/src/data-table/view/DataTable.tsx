"use client";

import "../../table/table.css";
import "./data-table.css";

import * as React from "react";

import { devWarn } from "../../internal/dev-warning";
import { Progress } from "../../progress/Progress";
import {
  columnId,
  type DataColumn,
  type DataTableFilters,
  type DataTableLabels,
  type DataTableSelection,
  type DataTableSort,
  type RowKey,
} from "../model/data-table-model";
import { columnsFromChildren, type ColumnComponent } from "./columns";
import { DataTableBody } from "./DataTableBody";
import { DataTableHeader } from "./DataTableHeader";
import { revealFocus } from "./reveal-focus";
import { useDataTableState } from "./use-data-table-state";
import { useVirtualViewport } from "./use-virtual-viewport";

export type DataTableVirtual = false | { height: number; rowHeight: number; overscan?: number };

type DataTableBaseProps<T> = {
  data: readonly T[];
  rowKey: RowKey<T>;
  caption: string;
  /** 표 이름을 화면에서만 감춘다. 바로 위에 같은 제목이 있을 때 쓴다. 스크린리더에는 그대로 읽힌다. */
  hideCaption?: boolean;
  /** 첫 칸과 마지막 칸의 바깥쪽 여백을 없애 글자를 표 밖의 제목과 맞춘다. */
  flush?: boolean;
  /** 행을 누르면 부른다. 창을 여는 화면용이다. 주소가 있으면 대신 링크를 넣은 열에 `rowAction`을 준다. */
  onRowOpen?: (row: T) => void;
  /** 체크박스와 열기 버튼의 이름에 쓰는 행 이름. 없으면 `rowKey`다. */
  rowLabel?: (row: T) => string;
  selectable?: boolean;
  /** `data`가 이미 정렬·필터된 현재 페이지다. 받은 순서대로 그리고, 정렬·필터 버튼은 상태와 콜백만 바꾼다. */
  manual?: boolean;
  /** `manual`일 때 현재 필터에 맞는 전체 건수. 결과 건수 문구에 쓴다. 생략하면 건수를 내지 않는다. */
  totalCount?: number;
  /**
   * 데이터를 불러오는 중. 표에 `aria-busy`를 단다.
   * - `true`: `data`에 행이 있으면 그대로 두고 표 위쪽에 진행 막대를 겹친다. 비었으면 Skeleton을 그린다.
   * - `"skeleton"`: 행이 있어도 Skeleton으로 바꾼다.
   */
  loading?: boolean | "skeleton";
  /** 보여 줄 행이 없을 때의 문구. */
  emptyText?: React.ReactNode;
  /** 정렬·필터 비교 언어(BCP 47). 생략하면 실행 환경의 언어라 서버와 브라우저의 행 순서가 다를 수 있다. */
  locale?: string;
  /** 고정 문구와 스크린리더 이름. 준 항목만 바뀐다. */
  labels?: Partial<DataTableLabels>;
  sort?: DataTableSort;
  defaultSort?: DataTableSort;
  onSortChange?: (sort: DataTableSort) => void;
  filters?: DataTableFilters;
  defaultFilters?: DataTableFilters;
  onFiltersChange?: (filters: DataTableFilters) => void;
  selectedKeys?: DataTableSelection;
  defaultSelectedKeys?: DataTableSelection;
  onSelectedKeysChange?: (keys: DataTableSelection) => void;
};

/** 머리글을 붙이는 방법은 하나만 고른다. 셋 다 표나 페이지 가운데 무엇이 스크롤하는지를 정한다. */
type DataTableScroll =
  | { virtual?: DataTableVirtual; maxHeight?: undefined; stickyHeader?: false }
  | {
      virtual?: false;
      /** 표가 이보다 길면 안에서 스크롤하고 머리글이 위에 붙는다. */
      maxHeight: number | string;
      stickyHeader?: false;
    }
  | {
      virtual?: false;
      maxHeight?: undefined;
      /**
       * 페이지를 내릴 때 머리글이 화면 위에 붙는다. 표가 가로로 넘치는 동안에는 붙지 않는다.
       * 앱의 고정 막대 높이는 CSS 변수 `--dds-data-table-sticky-top`으로 준다.
       */
      stickyHeader?: boolean;
    };

export type DataTableProps<T> = DataTableBaseProps<T> & DataTableScroll &
  (
    | { columns: readonly DataColumn<T>[]; children?: never }
    | { columns?: never; children: (api: { Column: ColumnComponent<T> }) => React.ReactNode }
  );

function resolveColumns<T>(columns: readonly DataColumn<T>[]): readonly DataColumn<T>[] {
  if (columns.length === 0) throw new Error("DataTable requires at least one column.");
  const ids = columns.map(columnId);
  if (new Set(ids).size !== ids.length) throw new Error("DataTable column ids must be unique.");
  for (const column of columns) {
    if (column.width !== undefined && (!Number.isFinite(column.width) || column.width <= 0)) {
      throw new Error(`DataTable column "${columnId(column)}" requires a positive width.`);
    }
  }
  return columns;
}

const DEFAULT_LABELS: DataTableLabels = {
  sort: (header) => `${header} 정렬`,
  filter: (header) => `${header} 필터`,
  filterAll: "전체",
  filterResult: (count) => `필터 결과 ${count}건`,
  filterClear: "지우기",
  filterDone: "완료",
  selectAll: (caption) => `${caption} 필터 결과 전체 선택`,
  selectRow: (caption, key) => `${caption} ${String(key)} 선택`,
  openRow: (row) => `${row} 열기`,
  scroll: (caption) => `${caption} 스크롤`,
};

/** undefined로 넘긴 항목은 기본값을 지우지 않는다. */
function resolveLabels(labels: Partial<DataTableLabels> = {}, manual: boolean): DataTableLabels {
  const defaults = manual ? { ...DEFAULT_LABELS, selectAll: (caption: string) => `${caption} 현재 페이지 전체 선택` } : DEFAULT_LABELS;
  return { ...defaults, ...Object.fromEntries(Object.entries(labels).filter(([, value]) => value !== undefined)) };
}

/** 체크박스와 열기 버튼 칸의 폭. */
const EDGE_WIDTH = 44;

function createPinStyle<T>(columns: readonly DataColumn<T>[], selectable: boolean, openable: boolean) {
  const leftOffsets = new Map<string, number>();
  let left = selectable ? EDGE_WIDTH : 0;
  for (const column of columns) {
    if (column.pin === "left") {
      leftOffsets.set(columnId(column), left);
      left += column.width;
    }
  }
  const rightOffsets = new Map<string, number>();
  let right = openable ? EDGE_WIDTH : 0;
  for (const column of [...columns].reverse()) {
    if (column.pin === "right") {
      rightOffsets.set(columnId(column), right);
      right += column.width;
    }
  }
  return (column: DataColumn<T>): React.CSSProperties | undefined => {
    if (column.pin === "left") return { left: leftOffsets.get(columnId(column)) };
    if (column.pin === "right") return { right: rightOffsets.get(columnId(column)) };
    return undefined;
  };
}

/** width를 준 열과 섞인, width 없는 열이 0으로 눌리지 않게 표 폭에 더하는 값(px). */
const DEFAULT_COLUMN_WIDTH = 120;

export function DataTable<T>(props: DataTableProps<T>): React.ReactElement {
  const { rowKey, caption, onRowOpen, rowLabel, maxHeight, stickyHeader, selectable = false, virtual = false, manual = false, loading = false, emptyText = "표시할 데이터가 없습니다." } = props;
  const labels = resolveLabels(props.labels, manual);
  const skeleton = loading === "skeleton" || (loading && props.data.length === 0);
  const columns = React.useMemo(
    () => resolveColumns(props.columns ?? columnsFromChildren(props.children)),
    [props.columns, props.children],
  );
  const orderedColumns = React.useMemo(
    () => [
      ...columns.filter((column) => column.pin === "left"),
      ...columns.filter((column) => !column.pin),
      ...columns.filter((column) => column.pin === "right"),
    ],
    [columns],
  );
  const state = useDataTableState(props, orderedColumns, skeleton);
  const openable = onRowOpen !== undefined;
  const actionCount = columns.filter((column) => column.rowAction).length;
  React.useEffect(() => {
    if (actionCount > 1) devWarn("DataTable: `rowAction` 열은 하나만 둘 수 있습니다. 행을 누르면 첫 열만 눌립니다.");
    if (actionCount > 0 && openable) devWarn("DataTable: `onRowOpen`과 `rowAction`을 함께 쓰면 `rowAction`만 눌립니다. 하나만 주세요.");
  }, [actionCount, openable]);
  const edgeWidth = (selectable ? EDGE_WIDTH : 0) + (openable ? EDGE_WIDTH : 0);
  const pinnedWidth = orderedColumns.reduce((sum, column) => (column.pin ? sum + column.width : sum), edgeWidth);
  // 고정 열 옆에 열 하나도 못 보일 만큼 좁으면 고정을 푼다 — 고정 열이 가운데 열을 덮어 볼 방법이 없어진다.
  const viewport = useVirtualViewport(virtual, state.rows, orderedColumns, {
    data: props.data, rowKey, loading: skeleton, sort: state.sort, filters: state.filters,
  }, pinnedWidth + DEFAULT_COLUMN_WIDTH);
  const isVirtual = virtual !== false;
  const span = orderedColumns.length + (selectable ? 1 : 0) + (openable ? 1 : 0);
  const pinStyle = React.useMemo(
    () => createPinStyle(orderedColumns, selectable, openable),
    [orderedColumns, selectable, openable],
  );
  // 지킬 width가 하나도 없으면 CSS의 max-content로 두어 열이 내용을 따른다. 가상 스크롤은 보이는
  // 행이 바뀔 때마다 열이 흔들리므로 항상 합계로 고정한다.
  const width = virtual || orderedColumns.some((column) => column.width)
    ? orderedColumns.reduce((sum, column) => sum + (column.width ?? DEFAULT_COLUMN_WIDTH), edgeWidth)
    : undefined;
  const filterable = orderedColumns.some((column) => column.filter);
  const count = manual ? props.totalCount : state.rows.length;
  const filterResult = loading || count === undefined ? null : labels.filterResult(count);
  const filtered = orderedColumns.some((column) => column.filter && state.filters[columnId(column)]);

  return (
    <div
      ref={viewport.scrollRef}
      className="dds-table__wrapper dds-data-table__wrapper"
      data-sticky-header={stickyHeader ? "" : undefined}
      style={virtual ? { height: virtual.height } : maxHeight === undefined ? undefined : { maxHeight }}
      role={virtual || viewport.scrollable ? "region" : undefined}
      aria-label={virtual || viewport.scrollable ? labels.scroll(caption) : undefined}
      tabIndex={virtual || viewport.scrollable ? 0 : undefined}
      onScroll={viewport.onScroll}
      onFocus={revealFocus}
    >
      {/* 필터 결과는 포커스 밖에서 바뀐다. 내용이 바뀌기 전부터 있어야 읽히므로 필터가 없을 때도 빈 채로 둔다. */}
      {filterable ? <span role="status" className="dds-data-table__sr-only">{filtered ? filterResult : null}</span> : null}
      {/* 요청 중이라는 사실은 표의 aria-busy가 갖는다. */}
      {loading && !skeleton ? <div aria-hidden="true" className="dds-data-table__progress"><Progress indeterminate /></div> : null}
      <table
        className={`dds-table dds-data-table${virtual ? " dds-data-table--virtual" : ""}${props.flush ? " dds-table--flush" : ""}`}
        style={{ width, ...(virtual ? { "--dds-data-row-height": `${virtual.rowHeight}px` } : {}) } as React.CSSProperties}
        aria-busy={loading ? true : undefined}
        aria-rowcount={virtual ? skeleton ? -1 : Math.max(1, state.rows.length) + 1 : undefined}
      >
        <caption className={props.hideCaption ? "dds-data-table__sr-only" : "dds-table__caption"}>{caption}</caption>
        <colgroup>
          {selectable ? <col style={{ width: EDGE_WIDTH }} /> : null}
          {orderedColumns.map((column) => <col key={columnId(column)} style={column.width ? { width: column.width } : undefined} />)}
          {openable ? <col style={{ width: EDGE_WIDTH }} /> : null}
        </colgroup>
        <DataTableHeader
          columns={orderedColumns}
          caption={caption}
          labels={labels}
          selectable={selectable}
          openable={openable}
          rowCount={state.rows.length}
          allSelected={state.allSelected}
          someSelected={state.someSelected}
          sort={state.sort}
          filters={state.filters}
          filterResult={filterResult}
          virtual={isVirtual}
          pinStyle={pinStyle}
          onSort={state.onSort}
          onFilter={state.onFilter}
          onToggleAll={state.onToggleAll}
        />
        <DataTableBody
          rows={state.rows}
          columns={orderedColumns}
          rowKey={rowKey}
          caption={caption}
          labels={labels}
          loading={skeleton}
          emptyText={emptyText}
          selectable={selectable}
          rowLabel={rowLabel}
          onRowOpen={onRowOpen}
          selectedSet={state.selectedSet}
          virtual={virtual}
          range={viewport.range}
          span={span}
          pinStyle={pinStyle}
          onToggleRow={state.onToggleRow}
        />
      </table>
    </div>
  );
}
