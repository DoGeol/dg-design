import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { DataColumn, DataTableSelection } from "../model";
import { DataTable, type DataTableProps } from "./DataTable";

type Person = { id: number; name: string };

const page1: Person[] = [{ id: 3, name: "다람" }, { id: 1, name: "가온" }];
const page2: Person[] = [{ id: 4, name: "나래" }, { id: 2, name: "하늘" }];
const columns: DataColumn<Person>[] = [{ field: "name", header: "이름", sortable: true, filter: "text" }];

type Props = Partial<Omit<DataTableProps<Person>, "columns" | "children" | "maxHeight" | "stickyHeader" | "renderExpanded">> & { columns?: readonly DataColumn<Person>[] };
const table = (props: Props = {}) => <DataTable manual data={page1} rowKey="id" caption="사람" columns={columns} {...props} />;

const cells = () => screen.getAllByRole("cell").map((cell) => cell.textContent);
const bar = (container: HTMLElement) => container.querySelector(".dds-data-table__progress");
const checkbox = (name: string) => screen.getByRole<HTMLInputElement>("checkbox", { name });

describe("DataTable manual", () => {
  it("정렬·필터를 걸어도 받은 행을 순서대로 모두 그리고 비교 함수를 부르지 않는다", async () => {
    const user = userEvent.setup();
    const compare = vi.fn(() => 0);
    const filterValue = vi.fn(() => "");
    const onSortChange = vi.fn();
    const onFiltersChange = vi.fn();
    render(table({
      columns: [{ id: "name", header: "이름", cell: (row) => row.name, sortable: compare, filter: "text", filterValue }],
      onSortChange,
      onFiltersChange,
    }));
    await user.click(screen.getByRole("button", { name: "이름 정렬" }));
    expect(onSortChange).toHaveBeenLastCalledWith({ id: "name", direction: "asc" });
    expect(screen.getByRole("columnheader").getAttribute("aria-sort")).toBe("ascending");
    await user.click(screen.getByRole("button", { name: "이름 필터" }));
    await user.keyboard("ㄱ");
    expect(onFiltersChange).toHaveBeenLastCalledWith({ name: "ㄱ" });
    expect(cells()).toEqual(["다람", "가온"]);
    expect(compare).not.toHaveBeenCalled();
    expect(filterValue).not.toHaveBeenCalled();
  });

  it("서버 렌더도 받은 순서 그대로다", () => {
    const html = renderToString(table({ defaultSort: { id: "name", direction: "asc" } }));
    expect(html.indexOf("다람")).toBeLessThan(html.indexOf("가온"));
  });

  it("결과 건수는 totalCount이고, 요청 중이거나 totalCount가 없으면 비운다", async () => {
    const user = userEvent.setup();
    const props: Props = { filters: { name: "가" } };
    const { rerender } = render(table({ ...props, totalCount: 1240 }));
    await user.click(screen.getByRole("button", { name: "이름 필터: 가" }));
    const shown = () => [screen.getByRole("status").textContent, document.querySelector(".dds-data-table__filter-result")?.textContent];
    expect(shown()).toEqual(["필터 결과 1240건", "필터 결과 1240건"]);
    rerender(table({ ...props, totalCount: 1240, loading: true }));
    expect(shown()).toEqual(["", ""]);
    rerender(table({ ...props, totalCount: 0 }));
    expect(shown()).toEqual(["필터 결과 0건", "필터 결과 0건"]);
    rerender(table(props));
    expect(shown()).toEqual(["", ""]);
    // 일반 표는 스스로 센다.
    rerender(table({ ...props, manual: false, totalCount: 1240 }));
    expect(shown()).toEqual(["필터 결과 1건", "필터 결과 1건"]);
  });

  for (const controlled of [true, false]) {
    it(`머리글 체크박스는 받은 행만 켜고 끈다 (${controlled ? "제어" : "비제어"})`, async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      function Parent({ data }: { data: Person[] }) {
        const [selected, setSelected] = React.useState<DataTableSelection>([]);
        return table({
          data,
          selectable: true,
          ...(controlled ? { selectedKeys: selected } : {}),
          onSelectedKeysChange: (keys) => { setSelected(keys); onChange(keys); },
        });
      }
      const { rerender } = render(<Parent data={page1} />);
      await user.click(checkbox("사람 3 선택"));
      await user.click(checkbox("사람 1 선택"));
      rerender(<Parent data={page2} />);
      const all = checkbox("사람 현재 페이지 전체 선택");
      expect([all.checked, all.indeterminate]).toEqual([false, false]);
      await user.click(all);
      expect(onChange).toHaveBeenLastCalledWith([3, 1, 4, 2]);
      await user.click(all);
      expect(onChange).toHaveBeenLastCalledWith([3, 1]);
      rerender(<Parent data={page1} />);
      expect(checkbox("사람 현재 페이지 전체 선택").checked).toBe(true);
    });
  }

  it("labels.selectAll이 기본 이름을 이긴다", () => {
    render(table({ selectable: true, labels: { selectAll: (caption) => `Select all ${caption}` } }));
    expect(checkbox("Select all 사람")).toBeTruthy();
  });
});

describe("DataTable loading", () => {
  it("true는 행을 남기고 막대를 보이며, 행이 없으면 Skeleton을 그린다", () => {
    const { container, rerender } = render(table({ manual: false, loading: true }));
    expect(screen.getByRole("table").getAttribute("aria-busy")).toBe("true");
    expect(cells()).toEqual(["다람", "가온"]);
    expect(bar(container)?.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelector(".dds-skeleton")).toBeNull();

    rerender(table({ manual: false, loading: true, data: [] }));
    expect(bar(container)).toBeNull();
    expect(container.querySelectorAll(".dds-skeleton").length).toBe(5);

    rerender(table({ manual: false }));
    expect(bar(container)).toBeNull();
    expect(screen.getByRole("table").hasAttribute("aria-busy")).toBe(false);
  });

  it('"skeleton"은 행이 있어도 Skeleton으로 바꾸고, 고른 행은 남는다', () => {
    const props: Props = { selectable: true, defaultSelectedKeys: [1] };
    const { container, rerender } = render(table({ ...props, loading: "skeleton" }));
    expect(screen.getByRole("table").getAttribute("aria-busy")).toBe("true");
    expect(container.querySelectorAll(".dds-skeleton").length).toBe(5);
    expect(bar(container)).toBeNull();
    expect(screen.queryByText("가온")).toBeNull();
    rerender(table(props));
    expect(checkbox("사람 1 선택").checked).toBe(true);
  });

  it("보이던 행은 0.2초 동안 두고, 바뀐 Skeleton은 적어도 0.4초 있는다", () => {
    vi.useFakeTimers();
    const pass = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
    const { container, rerender } = render(table());
    const places = () => container.querySelectorAll(".dds-skeleton").length;
    rerender(table({ loading: "skeleton" }));
    expect(cells()).toEqual(["다람", "가온"]);
    expect(bar(container)).toBeNull();
    pass(100);
    rerender(table({ data: page2 }));
    expect([places(), cells().length]).toEqual([0, page2.length]);

    rerender(table({ data: page2, loading: "skeleton" }));
    pass(210);
    expect(places()).toBe(5);
    rerender(table());
    expect(places()).toBe(5);
    expect(screen.getByRole("table").getAttribute("aria-busy")).toBe("true");
    pass(400);
    expect(screen.getByRole("table").hasAttribute("aria-busy")).toBe(false);
    expect(cells()).toEqual(["다람", "가온"]);
    vi.useRealTimers();
  });

  it("필터 창에 입력하는 동안 응답이 오가도 입력칸과 포커스가 남는다", async () => {
    const user = userEvent.setup();
    const { rerender } = render(table());
    await user.click(screen.getByRole("button", { name: "이름 필터" }));
    const input = screen.getByRole<HTMLInputElement>("textbox", { name: "이름 필터" });
    await user.keyboard("나");
    for (const props of [{ loading: true }, { data: page2 }, { data: page2, loading: "skeleton" }, { data: page1 }] as Props[]) {
      rerender(table(props));
      expect(screen.getByRole("textbox", { name: "이름 필터" })).toBe(input);
      expect(document.activeElement).toBe(input);
    }
    await user.keyboard("래");
    expect(input.value).toBe("나래");
  });

  it("가상 스크롤은 같은 행의 재조회에서 위치를 지키고, 다른 페이지가 오면 맨 위로 간다", () => {
    const make = (start: number) => Array.from({ length: 100 }, (_, index) => ({ id: start + index, name: `행 ${start + index}` }));
    const view = (props: Props) => table({ data: make(0), virtual: { height: 440, rowHeight: 44 }, ...props });
    const { rerender } = render(view({}));
    const region = screen.getByRole("region", { name: "사람 스크롤" });
    region.scrollTop = 2200;
    // user-event에는 스크롤 API가 없다.
    React.act(() => { region.dispatchEvent(new Event("scroll")); });
    rerender(view({ loading: true }));
    expect(region.scrollTop).toBe(2200);
    expect(screen.getByText("행 50")).toBeTruthy();
    expect(screen.getByRole("table").getAttribute("aria-rowcount")).toBe("101");
    rerender(view({}));
    expect(region.scrollTop).toBe(2200);
    rerender(view({ data: make(100) }));
    expect(region.scrollTop).toBe(0);
    expect(screen.getByText("행 100")).toBeTruthy();
  });
});
