import type * as React from "react";

export type DataTableSort = { id: string; direction: "asc" | "desc" } | null;
export type DataTableFilters = Record<string, string>;
export type DataTableSelection = readonly React.Key[];
/** 열 id마다 바꾼 폭(px). */
export type DataTableColumnWidths = Readonly<Record<string, number>>;
/** 표가 스스로 만드는 글자와 스크린리더 이름. */
export type DataTableLabels = {
  /** 정렬 버튼 이름 */
  sort: (header: string) => string;
  /** 필터 버튼·창·입력칸 이름. 걸린 필터의 버튼은 뒤에 값이 붙는다("이름 필터: 김") */
  filter: (header: string) => string;
  /** 선택형 필터의 첫 항목 */
  filterAll: string;
  /** 필터 창에 보이고, 필터가 걸린 동안 스크린리더에 알리는 결과 건수 */
  filterResult: (count: number) => string;
  /** 필터 창의 지우기 버튼 */
  filterClear: string;
  /** 필터·정렬 Sheet의 닫기 버튼 */
  filterDone: string;
  /** 좁은 목록의 정렬 버튼. 정렬하지 않은 동안의 글자이자 창의 이름이다 */
  sortList: string;
  /** 좁은 목록의 정렬 창에서 고르는 항목. 고르면 버튼 글자가 된다("금액 내림차순") */
  sortOption: (header: string, direction: "asc" | "desc") => string;
  /** 좁은 목록의 정렬 창에서 정렬을 푸는 항목 */
  sortNone: string;
  /** 좁은 목록의 전체 선택 옆에 보이는 고른 건수 */
  selected: (count: number) => string;
  selectAll: (caption: string) => string;
  /** 행 체크박스 이름. `rowLabel`을 주면 key 자리에 그 이름이 온다 */
  selectRow: (caption: string, key: React.Key) => string;
  /** `onRowOpen`의 행 버튼 이름. `rowLabel`이 없으면 rowKey가 온다 */
  openRow: (row: string) => string;
  /** `renderExpanded`의 화살표 버튼 이름. `rowLabel`이 없으면 rowKey가 온다 */
  expandRow: (row: string) => string;
  /** `resizable`의 머리글 경계 이름 */
  resizeColumn: (header: string) => string;
  /** 스크롤 영역 이름 */
  scroll: (caption: string) => string;
};
export type RowKey<T> = Extract<keyof T, string> | ((row: T) => React.Key);

export type DataTableFilter =
  | "text"
  | { options: readonly { label: string; value: string }[] };

/** 글자 필터에 걸리는지. `text`는 칸의 값, `query`는 친 그대로의 검색어다. */
export type DataTableMatchText = (text: string, query: string) => boolean;

type Comparator<T> = (a: T, b: T) => number;

type ColumnWidth =
  | { width?: number; pin?: undefined }
  | { width: number; pin: "left" | "right" };

type ColumnBase = {
  header: string;
  /** 머리글·본문의 가로 정렬. 숫자 열은 end — 머리글의 정렬·필터 아이콘이 라벨 앞으로 와 라벨 끝이 숫자 끝선에 맞는다. */
  align?: "start" | "center" | "end";
  /** 행의 아무 곳이나 누르면 이 칸의 첫 링크나 버튼을 누른다. 표에 하나만 둔다. */
  rowAction?: boolean;
  /**
   * 표가 좁을 때(576px 미만) 행이 두 줄 목록이 되면 이 열이 놓일 자리. 표에 하나라도 있으면 목록이 되고, 자리가 없는 열은 목록에서 빠진다.
   * - `title`: 첫 줄. 하나만 둔다.
   * - `meta`: 둘째 줄. 열 순서대로 가운뎃점으로 잇는다.
   * - `end`: 오른쪽 끝. 둘이면 위아래로 놓인다.
   */
  list?: "title" | "meta" | "end";
} & ColumnWidth;

type FieldColumn<T> = ColumnBase & {
  field: Extract<keyof T, string>;
  id?: never;
  cell?: (row: T) => React.ReactNode;
  sortable?: boolean | Comparator<T>;
  filter?: DataTableFilter;
  filterValue?: never;
};

type ComputedColumn<T> = ColumnBase & {
  id: string;
  field?: never;
  cell: (row: T) => React.ReactNode;
  sortable?: false | Comparator<T>;
} & (
    | { filter?: undefined; filterValue?: never }
    | { filter: DataTableFilter; filterValue: (row: T) => unknown }
  );

export type DataColumn<T> = FieldColumn<T> | ComputedColumn<T>;

/** 기본(start)은 클래스가 없다 — 머리글·본문이 같은 규칙을 쓴다. */
export function alignClass<T>(column: DataColumn<T>): string | undefined {
  return column.align && column.align !== "start" ? `dds-data-table--align_${column.align}` : undefined;
}

export function columnId<T>(column: DataColumn<T>): string {
  if (column.field !== undefined) return column.field;
  if (column.id !== undefined) return column.id;
  throw new Error("DataTable column requires a field or id");
}

/** 목록에서 놓일 자리마다 붙일 속성. `list`를 준 열이 없으면 undefined. */
export function listSlots<T>(columns: readonly DataColumn<T>[]): ((column: DataColumn<T>) => { "data-list"?: string; at?: number }) | undefined {
  if (!columns.some((column) => column.list)) return undefined;
  const counts = { title: 0, meta: 0, end: 0 };
  const slots = new Map(columns.flatMap((column) => (column.list ? [[columnId(column), { "data-list": column.list, at: ++counts[column.list] }] as const] : [])));
  return (column) => slots.get(columnId(column)) ?? {};
}

export function rowKeyOf<T>(row: T, rowKey: RowKey<T>): React.Key {
  const key: unknown = typeof rowKey === "function" ? rowKey(row) : row[rowKey];
  if (typeof key === "string" || (typeof key === "number" && Number.isFinite(key))) {
    return key;
  }
  throw new Error(
    `DataTable rowKey${typeof rowKey === "string" ? ` "${rowKey}"` : ""} must resolve to a string or finite number`,
  );
}

/** 두 데이터의 행 ID가 같은 순서인지. 화면 밖 행의 잘못된 ID로 던지지 않게 rowKeyOf를 거치지 않는다. */
export function sameRowOrder<T>(a: readonly T[], b: readonly T[], rowKey: RowKey<T>): boolean {
  if (a === b) return true;
  const keyOf = (row: T): unknown => (typeof rowKey === "function" ? rowKey(row) : row[rowKey]);
  return a.length === b.length && a.every((row, index) => keyOf(row) === keyOf(b[index]!));
}

/**
 * `processRows` 결과를 정하는 열 속성만 뽑는다. 인라인 columns는 내용이 같아도 렌더마다 새 배열이라
 * 배열 정체성으로 캐시하면 부모가 그릴 때마다 모든 행을 다시 정렬한다.
 */
export function rowDependencies<T>(
  columns: readonly DataColumn<T>[],
  sort: DataTableSort,
  filters: DataTableFilters,
  matchText?: DataTableMatchText,
): readonly unknown[] {
  return columns.flatMap((column) => {
    const id = columnId(column);
    const sortable = sort?.id === id && column.sortable;
    const filter = Boolean(filters[id]) && column.filter && (column.filter === "text" ? "text" : "option");
    return sortable || filter ? [id, column.field, sortable, filter, filter && column.filterValue, filter === "text" && matchText] : [];
  });
}

// NaN·Invalid Date는 뺄셈 결과를 NaN으로 만들어 비교자가 일관성을 잃고 정렬 전체가 깨진다 — 빈 값처럼 맨 뒤로 보낸다.
function isEmpty(value: unknown): boolean {
  return value == null || (typeof value === "number" && Number.isNaN(value)) ||
    (value instanceof Date && Number.isNaN(value.getTime()));
}

/** 빈 값은 방향과 무관하게 맨 뒤다 — 방향은 값끼리 비교할 때만 곱한다. */
function compareValues(a: unknown, b: unknown, direction: number, collator: Intl.Collator): number {
  if (isEmpty(a)) return isEmpty(b) ? 0 : 1;
  if (isEmpty(b)) return -1;
  if (typeof a === "number" && typeof b === "number") return direction * (a - b);
  if (a instanceof Date && b instanceof Date) return direction * (a.getTime() - b.getTime());
  return direction * collator.compare(String(a), String(b));
}

function fieldValue<T>(column: DataColumn<T>, row: T): unknown {
  return column.field === undefined ? column.filterValue?.(row) : row[column.field];
}

/** Filter the loaded rows, then sort them without mutating the input or calling cell renderers. */
export function processRows<T>(
  data: readonly T[],
  columns: readonly DataColumn<T>[],
  sort: DataTableSort,
  filters: DataTableFilters,
  locale?: string,
  matchText?: DataTableMatchText,
): readonly T[] {
  const activeFilters = Object.entries(filters).flatMap(([id, query]) => {
    if (query === "") return [];
    const column = columns.find((item) => columnId(item) === id);
    return column?.filter ? [{ column, query, foldedQuery: query.toLocaleLowerCase(locale) }] : [];
  });

  const filtered = activeFilters.length
    ? data.filter((row) =>
        activeFilters.every(({ column, query, foldedQuery }) => {
          const value = fieldValue(column, row);
          const text = value == null ? "" : String(value);
          if (column.filter !== "text") return text === query;
          return matchText ? matchText(text, query) : text.toLocaleLowerCase(locale).includes(foldedQuery);
        }),
      )
    : data;

  if (!sort) return filtered;
  const sortColumn = columns.find((column) => columnId(column) === sort.id);
  if (!sortColumn?.sortable) return filtered;

  const direction = sort.direction === "asc" ? 1 : -1;
  const custom = sortColumn.sortable;
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: "base" });
  const comparator: Comparator<T> =
    typeof custom === "function"
      ? (a, b) => direction * custom(a, b)
      : (a, b) => compareValues(fieldValue(sortColumn, a), fieldValue(sortColumn, b), direction, collator);

  return filtered
    .map((row, index) => ({ row, index }))
    .sort((a, b) => comparator(a.row, b.row) || a.index - b.index)
    .map(({ row }) => row);
}
