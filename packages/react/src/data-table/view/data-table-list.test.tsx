import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, expect, it, vi } from "vitest";

import { DataTable, type DataColumn } from "../DataTable";

type Order = { id: string; name: string; amount: number; status: string };
const orders: Order[] = [
  { id: "A-1", name: "김하나", amount: 300, status: "배송 중" },
  { id: "A-2", name: "이둘", amount: 100, status: "환불" },
];
const columns: DataColumn<Order>[] = [
  { field: "id", header: "번호", list: "meta" },
  { field: "name", header: "주문자", list: "title" },
  { field: "amount", header: "금액", sortable: true, list: "end" },
  { field: "status", header: "상태", filter: { options: [{ label: "환불", value: "환불" }] }, list: "end" },
];

afterEach(() => vi.restoreAllMocks());

// 폭에 따라 바뀌는 모양은 jsdom이 재지 못한다. apps/visual-regression/tests/data-table-list.spec.ts가 본다.
it("list를 준 표만 목록이 될 준비를 하고, 칸마다 자리와 순서를 적는다", () => {
  const { container, rerender } = render(<DataTable data={orders} rowKey="id" caption="주문" columns={columns} />);
  expect(container.querySelector(".dds-data-table__wrapper--list")).toBeTruthy();
  const cells = within(screen.getByRole("row", { name: /김하나/ })).getAllByRole("cell");
  expect(cells.map((cell) => [cell.dataset.list, cell.style.getPropertyValue("--dds-list-at")])).toEqual([
    ["meta", "1"],
    ["title", "1"],
    ["end", "1"],
    ["end", "2"],
  ]);
  rerender(<DataTable data={orders} rowKey="id" caption="주문" columns={columns.map(({ list: _, ...column }) => column as DataColumn<Order>)} />);
  expect(container.querySelector("[role], [data-list], .dds-data-table__list-tools")?.outerHTML ?? null).toBe(container.querySelector('[role="status"]')?.outerHTML ?? null);
});

it("정렬 창에서 고르면 표가 정렬되고, 기본 순서로 되돌린다", async () => {
  const user = userEvent.setup();
  const onSortChange = vi.fn();
  render(<DataTable data={orders} rowKey="id" caption="주문" columns={columns} onSortChange={onSortChange} />);
  const names = () => screen.getAllByRole("row").flatMap((row) => row.querySelector('[data-list="title"]')?.textContent ?? []);
  await user.click(screen.getByRole("button", { name: "정렬" }));
  await user.click(screen.getByRole("radio", { name: "금액 오름차순" }));
  expect(onSortChange).toHaveBeenLastCalledWith({ id: "amount", direction: "asc" });
  expect(names()).toEqual(["이둘", "김하나"]);
  await user.keyboard("{Escape}");
  await user.click(screen.getByRole("button", { name: "금액 오름차순" }));
  expect(screen.getByRole<HTMLInputElement>("radio", { name: "금액 오름차순" }).checked).toBe(true);
  await user.click(screen.getByRole("radio", { name: "기본 순서" }));
  expect(onSortChange).toHaveBeenLastCalledWith(null);
  expect(names()).toEqual(["김하나", "이둘"]);
});

it("고른 건수를 전체 선택 옆에 보인다", async () => {
  const user = userEvent.setup();
  render(<DataTable data={orders} rowKey="id" caption="주문" columns={columns} selectable labels={{ selected: (count) => `${count} selected` }} />);
  expect(screen.queryByText(/selected/)).toBeNull();
  await user.click(screen.getByRole("checkbox", { name: "주문 A-1 선택" }));
  expect(screen.getByText("1 selected")).toBeTruthy();
});

it("가상 스크롤 표는 목록이 되지 않고, title이 없으면 개발 중에 알린다", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const { container } = render(<DataTable data={orders} rowKey="id" caption="주문" columns={columns} virtual={{ height: 200, rowHeight: 44 }} />);
  expect(container.querySelector(".dds-data-table__wrapper--list")).toBeNull();
  expect(warn).toHaveBeenCalledWith(expect.stringContaining("virtual"));
  render(<DataTable data={orders} rowKey="id" caption="주문" columns={columns.slice(0, 1)} />);
  expect(warn).toHaveBeenCalledWith(expect.stringContaining("title"));
});
