import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { DataColumn, DataTableFilters, DataTableSelection, DataTableSort } from "../model";
import { DataTable } from "./DataTable";

type Person = { id: number; name: string; status: string };

const people: Person[] = [
  { id: 2, name: "Beta", status: "active" },
  { id: 1, name: "Alpha", status: "inactive" },
];

const columns: DataColumn<Person>[] = [
  { field: "name", header: "이름", sortable: true, filter: "text" },
  { field: "status", header: "상태", filter: { options: [{ label: "활성", value: "active" }] } },
];

// This function is typechecked but never rendered: both public declaration forms reject typos.
function typecheckColumnTags() {
  return (
    <DataTable data={people} rowKey="id" caption="사람">
      {({ Column }) => (
        <>
          <Column field="name" header="이름" cell={(person) => person.name} />
          <Column field="name" header="타입 확인" cell={(person) => {
            // @ts-expect-error cell receives Person, not any
            return person.naem;
          }} />
          {/* @ts-expect-error unknown fields must fail in the tag form too */}
          <Column field="naem" header="오타" />
        </>
      )}
    </DataTable>
  );
}
void typecheckColumnTags;

/** 머리글의 이름 필터를 열고 입력칸을 돌려준다. */
async function openNameFilter(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /^이름 필터/ }));
  return screen.getByRole<HTMLInputElement>("textbox", { name: "이름 필터" });
}

describe("DataTable", () => {
  it("빈 열과 중복 열 ID를 사용 전에 알린다", () => {
    expect(() => render(<DataTable data={people} rowKey="id" caption="사람" columns={[]} />)).toThrow(/at least one column/);
    expect(() => render(<DataTable data={people} rowKey="id" caption="사람" columns={[columns[0]!, columns[0]!]} />)).toThrow(/ids must be unique/);
  });

  it("width를 준 열이 있으면 표 폭은 선택 칸 44 + 합계이고 width 없는 열은 120으로 센다", () => {
    render(
      <DataTable
        data={people}
        rowKey="id"
        caption="사람"
        selectable
        columns={[{ field: "name", header: "이름", width: 160, pin: "left" }, { field: "status", header: "상태" }]}
      />,
    );
    expect(screen.getByRole("table").style.width).toBe("324px");
  });

  it("width를 준 열이 없으면 표 폭을 고정하지 않아 열이 내용을 따른다", () => {
    render(<DataTable data={people} rowKey="id" caption="사람" selectable columns={[{ field: "name", header: "이름" }]} />);
    expect(screen.getByRole("table").style.width).toBe("");
  });

  it("열 배열과 render prop 태그가 동일한 표와 셀을 만든다", () => {
    const array = render(<DataTable data={people} rowKey="id" caption="사람" columns={columns} />);
    const arrayTable = array.getByRole("table").outerHTML;
    array.unmount();

    render(
      <DataTable data={people} rowKey="id" caption="사람">
        {({ Column }) => [
          <React.Fragment key="columns">
            <Column field="name" header="이름" sortable filter="text" />
            {null}
          </React.Fragment>,
          <Column key="status" field="status" header="상태" filter={{ options: [{ label: "활성", value: "active" }] }} />,
        ]}
      </DataTable>,
    );

    // useId는 렌더마다 다르다.
    const withoutIds = (html: string) => html.replace(/ id="[^"]*"/g, "");
    expect(withoutIds(screen.getByRole("table").outerHTML)).toBe(withoutIds(arrayTable));
    expect(screen.getAllByRole("row")).toHaveLength(3);
  });

  it("정렬·필터·행 선택은 현재 결과의 안정적인 ID를 사용한다", async () => {
    const user = userEvent.setup();
    render(<DataTable data={people} rowKey="id" caption="사람" columns={columns} selectable />);

    await user.click(screen.getByRole("button", { name: "이름 정렬" }));
    expect(screen.getAllByRole("row")[1]?.textContent).toContain("Alpha");
    expect(screen.getByRole("columnheader", { name: /이름/ }).getAttribute("aria-sort")).toBe("ascending");

    await user.click(screen.getByRole("checkbox", { name: "사람 1 선택" }));
    await user.type(await openNameFilter(user), "beta");
    expect(screen.getAllByRole("row")).toHaveLength(2);
    await user.click(screen.getByRole("checkbox", { name: "사람 필터 결과 전체 선택" }));
    expect((screen.getByRole("checkbox", { name: "사람 2 선택" }) as HTMLInputElement).checked).toBe(true);

    await user.clear(await openNameFilter(user));
    expect((screen.getByRole("checkbox", { name: "사람 1 선택" }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole("checkbox", { name: "사람 2 선택" }) as HTMLInputElement).checked).toBe(true);
    expect(people.map((person) => person.id)).toEqual([2, 1]);
  });

  it("hideCaption은 이름을 남기고 화면 스타일만 바꾸고, flush는 표에 붙는다", () => {
    render(<DataTable data={people} rowKey="id" caption="사람" columns={columns} selectable hideCaption flush />);
    const table = screen.getByRole("table", { name: "사람" });
    expect(table.querySelector("caption")!.className).toBe("dds-data-table__sr-only");
    expect(table.classList.contains("dds-table--flush")).toBe(true);
    expect(screen.getByRole("checkbox", { name: "사람 1 선택" })).toBeTruthy();
  });

  it("controlled 정렬은 부모가 값을 갱신할 때만 화면을 바꾼다", async () => {
    const user = userEvent.setup();
    const onSortChange = vi.fn();
    render(<DataTable data={people} rowKey="id" caption="사람" columns={columns} sort={null} onSortChange={onSortChange} />);

    await user.click(screen.getByRole("button", { name: "이름 정렬" }));
    expect(onSortChange).toHaveBeenCalledWith({ id: "name", direction: "asc" });
    expect(screen.getAllByRole("row")[1]?.textContent).toContain("Beta");
  });

  it("undefined를 넘긴 정렬·필터·선택은 표가 스스로 상태를 든다", async () => {
    const user = userEvent.setup();
    const onFiltersChange = vi.fn();
    const onSelectedKeysChange = vi.fn();
    render(
      <DataTable
        data={people}
        rowKey="id"
        caption="사람"
        columns={columns}
        selectable
        sort={undefined}
        filters={undefined}
        selectedKeys={undefined}
        onFiltersChange={onFiltersChange}
        onSelectedKeysChange={onSelectedKeysChange}
      />,
    );
    await user.type(await openNameFilter(user), "a");
    await user.click(screen.getByRole("checkbox", { name: "사람 1 선택" }));
    await user.click(screen.getByRole("button", { name: "이름 정렬" }));
    expect(screen.getByRole("button", { name: "이름 필터: a" })).toBeTruthy();
    expect((screen.getByRole("checkbox", { name: "사람 1 선택" }) as HTMLInputElement).checked).toBe(true);
    expect(screen.getByRole("columnheader", { name: /이름/ }).getAttribute("aria-sort")).toBe("ascending");
    expect(onFiltersChange).toHaveBeenCalled();
    expect(onSelectedKeysChange).toHaveBeenCalledWith([1]);
  });

  it("값을 넘기다 undefined로 바꾸면 처음 조작한 값이 되살아나지 않고 비워진다", async () => {
    const user = userEvent.setup();
    const onSelectedKeysChange = vi.fn();
    function Parent() {
      const [sort, setSort] = React.useState<DataTableSort>();
      const [filters, setFilters] = React.useState<DataTableFilters>();
      const [selected, setSelected] = React.useState<DataTableSelection>();
      return (
        <>
          <button onClick={() => { setSort(undefined); setFilters(undefined); setSelected(undefined); }}>초기화</button>
          <DataTable
            data={people}
            rowKey="id"
            caption="사람"
            columns={columns}
            selectable
            sort={sort}
            onSortChange={setSort}
            filters={filters}
            onFiltersChange={setFilters}
            selectedKeys={selected}
            onSelectedKeysChange={(keys) => { onSelectedKeysChange(keys); setSelected(keys); }}
          />
        </>
      );
    }
    render(<Parent />);
    await user.click(screen.getByRole("button", { name: "이름 정렬" }));
    await user.click(screen.getByRole("checkbox", { name: "사람 2 선택" }));
    await user.click(screen.getByRole("checkbox", { name: "사람 1 선택" }));
    await user.type(await openNameFilter(user), "al");
    expect(screen.getAllByRole("row")).toHaveLength(2);

    await user.click(screen.getByRole("button", { name: "초기화" }));
    expect(screen.getByRole("columnheader", { name: /이름/ }).getAttribute("aria-sort")).toBe("none");
    expect((await openNameFilter(user)).value).toBe("");
    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: "사람 2 선택" }).checked).toBe(false);
    await user.click(screen.getByRole("checkbox", { name: "사람 1 선택" }));
    expect(onSelectedKeysChange).toHaveBeenLastCalledWith([1]);
  });

  it("가상 모드는 1만 행에서 보이는 셀만 호출하고 실제 인덱스를 노출한다", () => {
    const cell = vi.fn((row: { id: number }) => row.id);
    const data = Array.from({ length: 10_000 }, (_, id) => ({ id }));
    render(<DataTable data={data} rowKey="id" caption="대량 데이터" columns={[{ id: "value", header: "값", cell }]} virtual={{ height: 480, rowHeight: 44 }} />);

    const table = screen.getByRole("table", { name: "대량 데이터" });
    expect(table.getAttribute("aria-rowcount")).toBe("10001");
    expect(within(table).getAllByRole("row").filter((row) => row.hasAttribute("data-row-index")).length).toBeLessThanOrEqual(30);
    expect(cell.mock.calls.length).toBeLessThanOrEqual(30);
    expect(table.querySelector("tr[data-row-index='0']")?.getAttribute("aria-rowindex")).toBe("2");
    expect(screen.getByRole("region", { name: "대량 데이터 스크롤" }).getAttribute("tabindex")).toBe("0");
  });

  it("가상 스크롤 위치는 인라인 columns로 부모가 다시 그려도 유지된다", () => {
    const data = Array.from({ length: 1000 }, (_, id) => ({ id, name: `row ${id}` }));
    let bump = () => {};
    function Parent() {
      const [, setCount] = React.useState(0);
      bump = () => setCount((count) => count + 1);
      return <DataTable data={data} rowKey="id" caption="재렌더" virtual={{ height: 440, rowHeight: 44 }}
        defaultSort={{ id: "id", direction: "asc" }}
        columns={[{ field: "id", header: "id", sortable: true }, { field: "name", header: "이름" }]} />;
    }
    render(<Parent />);
    const region = screen.getByRole("region", { name: "재렌더 스크롤" });
    region.scrollTop = 22_000;
    // user-event에는 스크롤 API가 없다.
    act(() => { region.dispatchEvent(new Event("scroll")); });
    expect(screen.getByText("row 500")).toBeTruthy();
    act(() => bump());
    expect(region.scrollTop).toBe(22_000);
    expect(screen.getByText("row 500")).toBeTruthy();
  });

  describe("가상 스크롤 위치", () => {
    const data = Array.from({ length: 1000 }, (_, id) => ({ id, name: `row ${id}` }));
    const itemColumns: DataColumn<{ id: number; name: string }>[] = [{ field: "name", header: "이름" }];
    const region = () => screen.getByRole("region", { name: "목록 스크롤" });
    function scrollTo(top: number) {
      region().scrollTop = top;
      // user-event에는 스크롤 API가 없다.
      act(() => { region().dispatchEvent(new Event("scroll")); });
    }

    it("부모가 렌더마다 새 data 배열을 넘겨도 누른 행과 포커스가 남는다", async () => {
      const user = userEvent.setup();
      function Parent() {
        const [selected, setSelected] = React.useState<readonly React.Key[]>([]);
        return <DataTable data={data.filter(() => true)} rowKey={(row) => row.id} caption="목록" columns={itemColumns}
          virtual={{ height: 440, rowHeight: 44 }} selectable selectedKeys={selected} onSelectedKeysChange={setSelected} />;
      }
      render(<Parent />);
      scrollTo(22_000);
      await user.click(screen.getByRole("checkbox", { name: "목록 500 선택" }));
      const checkbox = screen.getByRole("checkbox", { name: "목록 500 선택" }) as HTMLInputElement;
      expect(checkbox.checked).toBe(true);
      expect(document.activeElement).toBe(checkbox);
      expect(region().scrollTop).toBe(22_000);
    });

    it("한 행 수정·높이 변경은 위치를 지키고, 행 순서가 바뀌면 맨 위로 간다", () => {
      const table = (rows: typeof data, height = 440) => (
        <DataTable data={rows} rowKey="id" caption="목록" columns={itemColumns} virtual={{ height, rowHeight: 44 }} />
      );
      const { rerender } = render(table(data));
      scrollTo(22_000);
      rerender(table(data.map((row) => (row.id === 500 ? { ...row, name: "고친 행" } : row))));
      expect(screen.getByText("고친 행")).toBeTruthy();
      rerender(table(data, 441));
      expect(region().scrollTop).toBe(22_000);
      expect(screen.getByText("row 500")).toBeTruthy();

      rerender(table([...data].reverse()));
      expect(region().scrollTop).toBe(0);
      expect(screen.getByText("row 999")).toBeTruthy();
    });

    it("맨 끝에서 높이가 커져도 마지막 화면을 채운다", () => {
      const table = (height: number) => (
        <DataTable data={data} rowKey="id" caption="목록" columns={itemColumns} virtual={{ height, rowHeight: 44, overscan: 0 }} />
      );
      const { rerender } = render(table(440));
      scrollTo(990 * 44);
      rerender(table(880));
      expect(screen.getByText("row 980")).toBeTruthy();
      expect(screen.getByText("row 999")).toBeTruthy();
    });
  });

  it("인라인 columns로 다시 그려도 정렬을 다시 계산하지 않고, 정렬 함수가 바뀌면 다시 계산한다", () => {
    const read = vi.fn((name: string) => name);
    const data = ["b", "a", "c"].map((name) => ({ id: name, get name() { return read(name); } }));
    const table = (sortable: DataColumn<(typeof data)[number]>["sortable"]) => (
      <DataTable data={data} rowKey="id" caption="사람" defaultSort={{ id: "name", direction: "asc" }}>
        {({ Column }) => <Column field="name" header="이름" sortable={sortable as true} cell={(row) => row.id} />}
      </DataTable>
    );
    const { rerender } = render(table(true));
    const order = () => screen.getAllByRole("cell").map((cell) => cell.textContent);
    expect(order()).toEqual(["a", "b", "c"]);
    read.mockClear();
    rerender(table(true));
    expect(read).not.toHaveBeenCalled();
    rerender(table((a, b) => b.id.localeCompare(a.id)));
    expect(order()).toEqual(["c", "b", "a"]);
  });

  it("행 없이 loading이면 빈 문구 대신 Skeleton 행을 그리고 aria-busy를 단다", () => {
    const table = (props: { loading?: boolean; virtual?: { height: number; rowHeight: number } }) => (
      <DataTable data={props.loading ? [] : people} rowKey="id" caption="사람" columns={columns} selectable {...props} />
    );
    const { container, rerender } = render(table({ loading: true }));
    expect(screen.getByRole("table").getAttribute("aria-busy")).toBe("true");
    expect(container.querySelectorAll("tbody tr").length).toBe(5);
    expect(container.querySelectorAll("tbody .dds-skeleton").length).toBe(10);
    // 자리만 채우는 행이라 스크린리더에는 머리글 행만 있다.
    expect(screen.getAllByRole("row")).toHaveLength(1);
    expect((screen.getByRole("checkbox", { name: "사람 필터 결과 전체 선택" }) as HTMLInputElement).disabled).toBe(true);

    rerender(table({ loading: true, virtual: { height: 440, rowHeight: 44 } }));
    expect(container.querySelectorAll("tbody tr").length).toBe(10);
    expect(screen.getByRole("table").getAttribute("aria-rowcount")).toBe("-1");

    rerender(table({}));
    expect(screen.getByRole("table").hasAttribute("aria-busy")).toBe(false);
    expect(screen.getAllByRole("row")).toHaveLength(3);
  });

  it("emptyText로 빈 문구를 바꾼다", () => {
    render(<DataTable data={[]} rowKey="id" caption="사람" columns={columns} emptyText={<strong>No people</strong>} />);
    expect(within(screen.getByRole("table")).getByText("No people")).toBeTruthy();
    expect(screen.queryByText("표시할 데이터가 없습니다.")).toBeNull();
  });

  it("labels는 준 이름만 바꾼다", async () => {
    const user = userEvent.setup();
    render(
      <DataTable
        data={people}
        rowKey="id"
        caption="People"
        columns={columns}
        selectable
        virtual={{ height: 440, rowHeight: 44 }}
        labels={{
          sort: (header) => `Sort by ${header}`,
          filterAll: "All",
          filterResult: (count) => `${count} results`,
          filterClear: "Clear",
          selectAll: (caption) => `Select all ${caption}`,
          selectRow: (caption, key) => `Select ${caption} ${String(key)}`,
          scroll: (caption) => `${caption} scroll area`,
          filter: undefined,
        }}
      />,
    );
    expect(screen.getByRole("button", { name: "Sort by 이름" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "상태 필터" }));
    expect(screen.getByRole("radio", { name: "All" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Clear" })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "Select all People" })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "Select People 1" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "People scroll area" })).toBeTruthy();
    await user.type(await openNameFilter(user), "beta");
    expect(screen.getByRole("status").textContent).toBe("1 results");
  });

  it("필터가 걸린 동안 결과 건수를 알리고, 필터 열이 없으면 알림 영역을 만들지 않는다", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<DataTable data={people} rowKey="id" caption="사람" columns={columns} />);
    expect(screen.getByRole("status").textContent).toBe("");
    const input = await openNameFilter(user);
    await user.type(input, "nobody");
    expect(screen.getByRole("status").textContent).toBe("필터 결과 0건");
    await user.clear(input);
    expect(screen.getByRole("status").textContent).toBe("");
    rerender(<DataTable data={people} rowKey="id" caption="사람" columns={[{ field: "name", header: "이름" }]} />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("locale을 주면 서버 렌더의 행 순서가 실행 환경 언어를 따르지 않는다", () => {
    const html = (locale: string) =>
      renderToString(
        <DataTable data={[{ id: "apple" }, { id: "가지" }]} rowKey="id" caption="채소" locale={locale}
          defaultSort={{ id: "id", direction: "asc" }} columns={[{ field: "id", header: "이름", sortable: true }]} />,
      );
    expect(html("ko").indexOf("가지")).toBeLessThan(html("ko").indexOf("apple"));
    expect(html("en").indexOf("apple")).toBeLessThan(html("en").indexOf("가지"));
  });

  it("필터 결과가 없으면 표 안에 안내한다", async () => {
    const user = userEvent.setup();
    render(<DataTable data={people} rowKey="id" caption="사람" columns={columns} />);
    await user.type(await openNameFilter(user), "nobody");
    expect(within(screen.getByRole("table")).getByText("표시할 데이터가 없습니다.")).toBeTruthy();
  });
});

describe("DataTable 열 정렬", () => {
  type Line = { id: number; item: string; amount: number };
  const lines: Line[] = [{ id: 1, item: "연필", amount: 1200 }];

  it("align이 end인 열은 머리글·본문 칸이 끝 정렬 클래스를 갖고, 기본 열은 갖지 않는다", () => {
    render(
      <DataTable
        data={lines}
        rowKey="id"
        caption="주문"
        columns={[
          { field: "item", header: "품목" },
          { field: "amount", header: "금액", align: "end", sortable: true },
        ]}
      />,
    );
    const amountHead = screen.getByRole("columnheader", { name: /금액/ });
    expect(amountHead.classList.contains("dds-data-table--align_end")).toBe(true);
    expect(screen.getByRole("cell", { name: "1200" }).classList.contains("dds-data-table--align_end")).toBe(true);
    expect(screen.getByRole("columnheader", { name: "품목" }).className).not.toContain("--align_");
    expect(screen.getByRole("cell", { name: "연필" }).className).not.toContain("--align_");
  });
});
