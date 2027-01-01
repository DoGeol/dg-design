import { describe, expect, it, vi } from "vitest";

import {
  columnId,
  processRows,
  rowDependencies,
  rowKeyOf,
  sameRowOrder,
  type DataColumn,
  type DataTableSelection,
} from "./data-table-model";

type Row = { id: number; name: string; status: string; score: number };

const rows: readonly Row[] = Object.freeze([
  { id: 1, name: "Ana", status: "open", score: 2 },
  { id: 2, name: "bob", status: "closed", score: 1 },
  { id: 3, name: "ann", status: "open", score: 2 },
]);

const columns: readonly DataColumn<Row>[] = [
  { field: "name", header: "Name", filter: "text", sortable: true },
  {
    field: "status",
    header: "Status",
    filter: { options: [{ label: "Open", value: "open" }] },
  },
  { field: "score", header: "Score", sortable: true, pin: "right", width: 80 },
];

describe("DataTable model", () => {
  it("keeps source order stable and untouched while filtering then sorting", () => {
    const result = processRows(rows, columns, { id: "score", direction: "desc" }, {
      status: "open",
    });

    expect(result.map((row) => row.id)).toEqual([1, 3]);
    expect(rows.map((row) => row.id)).toEqual([1, 2, 3]);
    expect(result).not.toBe(rows);
  });

  it("filters text case insensitively and options by exact value", () => {
    expect(processRows(rows, columns, null, { name: "AN" }).map((row) => row.id)).toEqual([
      1, 3,
    ]);
    expect(processRows(rows, columns, null, { status: "op" })).toEqual([]);
    expect(processRows(rows, columns, null, { unknown: "x" })).toBe(rows);
  });

  it("sorts numerically and resolves row identity independently of position", () => {
    const sorted = processRows(rows, columns, { id: "score", direction: "asc" }, {});
    const selected: DataTableSelection = [3];

    expect(sorted.map((row) => row.id)).toEqual([2, 1, 3]);
    expect(sorted.filter((row) => selected.includes(rowKeyOf(row, "id"))).map((row) => row.id)).toEqual([3]);
    expect(rowKeyOf(rows[0]!, (row) => `row-${row.id}`)).toBe("row-1");
    expect(columnId(columns[0]!)).toBe("name");
  });

  it("sorts NaN and invalid dates last like empty values", () => {
    const sortable: readonly DataColumn<{ v: unknown }>[] = [{ field: "v", header: "V", sortable: true }];
    const sortV = (values: unknown[]) =>
      processRows(values.map((v) => ({ v })), sortable, { id: "v", direction: "asc" }, {}).map((row) => row.v);

    expect(sortV([3, NaN, 1, 2, NaN, 0])).toEqual([0, 1, 2, 3, NaN, NaN]);
    const invalid = new Date("x");
    const [a, b, c] = [new Date("2025-01-01"), new Date("2026-01-01"), new Date("2026-01-02")];
    expect(sortV([c, invalid, b, a])).toEqual([a, b, c, invalid]);
  });

  it("빈 값은 오름차순·내림차순 모두 맨 뒤로 보내고, 직접 준 비교 함수는 방향만 뒤집는다", () => {
    const data = [3, null, 10, NaN, 1].map((v) => ({ v }));
    const sorted = (direction: "asc" | "desc", column: DataColumn<{ v: number | null }>) =>
      processRows(data, [column], { id: "v", direction }, {}).map((row) => row.v);
    const field: DataColumn<{ v: number | null }> = { field: "v", header: "V", sortable: true };

    expect(sorted("asc", field)).toEqual([1, 3, 10, null, NaN]);
    expect(sorted("desc", field)).toEqual([10, 3, 1, null, NaN]);
    const custom = { ...field, sortable: (a: { v: number | null }, b: { v: number | null }) => (a.v || 0) - (b.v || 0) };
    expect(sorted("asc", custom)).toEqual([null, NaN, 1, 3, 10]);
    expect(sorted("desc", custom)).toEqual([10, 3, 1, null, NaN]);
  });

  it("locale이 정렬과 필터의 비교 언어를 정한다", () => {
    const column: DataColumn<{ v: string }> = { field: "v", header: "V", sortable: true, filter: "text" };
    const sorted = (values: string[], locale: string) =>
      processRows(values.map((v) => ({ v })), [column], { id: "v", direction: "asc" }, {}, locale).map((row) => row.v);

    expect(sorted(["apple", "가지"], "ko")).toEqual(["가지", "apple"]);
    expect(sorted(["가지", "apple"], "en")).toEqual(["apple", "가지"]);
    const turkish = [{ v: "ISPARTA" }];
    expect(processRows(turkish, [column], null, { v: "ı" }, "tr")).toHaveLength(1);
    expect(processRows(turkish, [column], null, { v: "ı" }, "en")).toHaveLength(0);
  });

  it("글자 필터가 맞는지 보는 방법을 바꿔도 고르는 필터는 그대로다", () => {
    const matchText = vi.fn((text: string, query: string) => text.startsWith(query));
    const filtered = (filters: Record<string, string>) => processRows(rows, columns, null, filters, undefined, matchText).map((row) => row.name);
    const initial = rows[0]!.name[0]!;
    expect(filtered({ name: initial })).toEqual(rows.filter((row) => row.name.startsWith(initial)).map((row) => row.name));
    // 대소문자를 바꾸지 않고 친 그대로 준다.
    expect(matchText).toHaveBeenCalledWith(rows[0]!.name, initial);

    // 렌더마다 새 함수를 줘도 글자 필터가 걸려 있지 않으면 다시 거르지 않는다.
    expect(rowDependencies(columns, null, {}, matchText)).toEqual([]);
    expect(rowDependencies(columns, null, { name: "a" }, matchText)).not.toEqual(rowDependencies(columns, null, { name: "a" }));
  });

  it("결과를 바꾸는 열 속성만 의존성으로 뽑는다", () => {
    const make = (extra?: Partial<DataColumn<Row>>) =>
      [{ field: "name", header: "Name", sortable: true, filter: "text", cell: () => null, ...extra }, columns[1]!] as DataColumn<Row>[];
    const sort = { id: "name", direction: "asc" } as const;

    expect(rowDependencies(make(), sort, { name: "a" })).toEqual(rowDependencies(make({ header: "이름" }), sort, { name: "a" }));
    expect(rowDependencies(make(), sort, {})).not.toEqual(rowDependencies(make({ sortable: () => 0 }), sort, {}));
    expect(rowDependencies(make({ sortable: () => 0 }), null, {})).toEqual([]);
  });

  it("행 순서는 참조가 아니라 행 ID로 비교한다", () => {
    expect(sameRowOrder(rows, rows.map((row) => ({ ...row, score: 9 })), "id")).toBe(true);
    expect(sameRowOrder(rows, [...rows].reverse(), "id")).toBe(false);
    expect(sameRowOrder(rows, rows.slice(1), (row) => row.id)).toBe(false);
  });

  it("rejects invalid row identities before React keys or selection can collide", () => {
    expect(() => rowKeyOf({ id: null }, "id")).toThrow(/rowKey "id"/);
    expect(() => rowKeyOf(rows[0]!, () => Number.NaN)).toThrow(/finite number/);
    expect(() => rowKeyOf({ id: 1n }, "id")).toThrow(/string or finite number/);
  });

  it("uses computed accessors and comparators without evaluating cells", () => {
    const cell = vi.fn((row: Row) => row.name);
    const computed: readonly DataColumn<Row>[] = [
      {
        id: "display",
        header: "Display",
        cell,
        sortable: (a, b) => a.name.localeCompare(b.name),
        filter: "text",
        filterValue: (row) => row.name,
      },
    ];

    expect(
      processRows(rows, computed, { id: "display", direction: "asc" }, { display: "an" }).map(
        (row) => row.id,
      ),
    ).toEqual([1, 3]);
    expect(cell).not.toHaveBeenCalled();
  });
});

// Compile-time contract for both column forms.
const typedColumn: DataColumn<Row> = { field: "name", header: "Name", cell: (row) => row.name };
void typedColumn;
// @ts-expect-error unknown data field
const unknownField: DataColumn<Row> = { field: "missing", header: "Missing" };
void unknownField;
// @ts-expect-error pinned columns need a width
const unmeasuredPin: DataColumn<Row> = { field: "name", header: "Name", pin: "left" };
void unmeasuredPin;
// @ts-expect-error computed sorting needs a row comparator
const computedSortWithoutComparator: DataColumn<Row> = { id: "computed", header: "Computed", cell: (row) => row.name, sortable: true };
void computedSortWithoutComparator;
// @ts-expect-error computed filters need a value accessor
const computedFilterWithoutValue: DataColumn<Row> = { id: "computed", header: "Computed", cell: (row) => row.name, filter: "text" };
void computedFilterWithoutValue;
