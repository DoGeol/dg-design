import * as React from "react";

import {
  processRows,
  rowDependencies,
  rowKeyOf,
  type DataColumn,
  type DataTableFilters,
  type DataTableSelection,
  type DataTableSort,
} from "../model/data-table-model";
import type { DataTableProps } from "./DataTable";

const EMPTY_FILTERS: DataTableFilters = {};
const EMPTY_SELECTION: DataTableSelection = [];
const NO_ROWS: readonly never[] = [];

function nextSort(current: DataTableSort, id: string): DataTableSort {
  if (current?.id !== id) return { id, direction: "asc" };
  if (current.direction === "asc") return { id, direction: "desc" };
  return null;
}

/** 필터·정렬 결과. 결과를 바꾸는 값이 그대로면 같은 배열을 돌려준다(useMemo는 의존성 개수가 변할 수 없다). */
function useProcessedRows<T>(
  { data, locale, manual, matchText }: DataTableProps<T>,
  columns: readonly DataColumn<T>[],
  sort: DataTableSort,
  filters: DataTableFilters,
): readonly T[] {
  const cache = React.useRef<{ deps: readonly unknown[]; rows: readonly T[] } | null>(null);
  if (manual) return data;
  const deps = [data, locale, JSON.stringify([sort, filters]), ...rowDependencies(columns, sort, filters, matchText)];
  const previous = cache.current;
  if (previous && previous.deps.length === deps.length && deps.every((dep, index) => Object.is(dep, previous.deps[index]))) {
    return previous.rows;
  }
  const rows = processRows(data, columns, sort, filters, locale, matchText);
  cache.current = { deps, rows };
  return rows;
}

/**
 * undefined를 계속 넘기면 표가 상태를 들고, 값을 넘기다 undefined로 바꾸면 비운다(부모의 "초기화").
 * useControllableState는 controlled가 되기 전에 든 값을 남겨 초기화 때 되살린다 — 값을 받는 동안 비워 둔다.
 */
export function useTableState<S>(
  value: S | undefined,
  defaultValue: S | undefined,
  empty: S,
  onChange?: (next: S) => void,
): [S, (next: S) => void] {
  const [own, setOwn] = React.useState(defaultValue ?? empty);
  if (value !== undefined && own !== empty) setOwn(empty);
  return [
    value === undefined ? own : value,
    (next) => {
      if (value === undefined) setOwn(next);
      onChange?.(next);
    },
  ];
}

export function useDataTableState<T>(props: DataTableProps<T>, columns: readonly DataColumn<T>[], skeleton: boolean) {
  const [sort, setSort] = useTableState<DataTableSort>(props.sort, props.defaultSort, null, props.onSortChange);
  const [filters, setFilters] = useTableState(props.filters, props.defaultFilters, EMPTY_FILTERS, props.onFiltersChange);
  const [selectedKeys, setSelectedKeys] = useTableState(
    props.selectedKeys,
    props.defaultSelectedKeys,
    EMPTY_SELECTION,
    props.onSelectedKeysChange,
  );
  const [expandedKeys, setExpandedKeys] = useTableState(
    props.expandedKeys,
    props.defaultExpandedKeys,
    EMPTY_SELECTION,
    props.onExpandedKeysChange,
  );
  const expandedSet = React.useMemo(() => new Set(expandedKeys), [expandedKeys]);
  const effectiveFilters = filters ?? EMPTY_FILTERS;
  const effectiveSelectedKeys = selectedKeys ?? EMPTY_SELECTION;
  const processedRows = useProcessedRows(props, columns, sort, effectiveFilters);
  const rows: readonly T[] = skeleton ? NO_ROWS : processedRows;
  const selectedSet = React.useMemo(() => new Set(effectiveSelectedKeys), [effectiveSelectedKeys]);
  const selectedCount = React.useMemo(() => {
    if (!props.selectable) return 0;
    let count = 0;
    for (const row of rows) if (selectedSet.has(rowKeyOf(row, props.rowKey))) count++;
    return count;
  }, [rows, selectedSet, props.selectable, props.rowKey]);
  const allSelected = rows.length > 0 && selectedCount === rows.length;
  const someSelected = selectedCount > 0 && !allSelected;

  function setFilter(id: string, value: string) {
    const next = { ...effectiveFilters };
    if (value) next[id] = value;
    else delete next[id];
    setFilters(next);
  }

  function toggled(keys: ReadonlySet<React.Key>, key: React.Key) {
    const next = new Set(keys);
    if (!next.delete(key)) next.add(key);
    return [...next];
  }

  function toggleAll() {
    const next = new Set(effectiveSelectedKeys);
    for (const row of rows) {
      const key = rowKeyOf(row, props.rowKey);
      if (allSelected) next.delete(key);
      else next.add(key);
    }
    setSelectedKeys([...next]);
  }

  return {
    rows,
    sort,
    filters: effectiveFilters,
    selectedSet,
    expandedSet,
    allSelected,
    someSelected,
    selectedCount,
    onSortChange: setSort,
    onSort: (id: string) => setSort(nextSort(sort, id)),
    onFilter: setFilter,
    onToggleRow: (key: React.Key) => setSelectedKeys(toggled(selectedSet, key)),
    onToggleExpanded: (key: React.Key) => setExpandedKeys(toggled(expandedSet, key)),
    onToggleAll: toggleAll,
  };
}
