import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { createPortal } from "react-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { DataColumn } from "../model";
import { DataTable } from "./DataTable";

type Order = { id: string; customer: string };
const orders: Order[] = [{ id: "1003", customer: "박셋" }, { id: "1004", customer: "최넷" }];
const customer: DataColumn<Order> = { field: "customer", header: "주문자" };
const link: DataColumn<Order> = {
  field: "id",
  header: "번호",
  rowAction: true,
  cell: ({ id }) => <a href={`#/orders/${id}`}>{id}</a>,
};

// 두 방법은 하나만 고르고, 머리글을 붙이는 방법도 하나만 고른다. 형만 검사하고 그리지 않는다.
function typecheck() {
  const base = { data: orders, rowKey: "id", caption: "주문", columns: [customer] } as const;
  return [
    // @ts-expect-error virtual은 이미 표 안에서 스크롤한다
    <DataTable key={1} {...base} virtual={{ height: 200, rowHeight: 40 }} maxHeight={200} />,
    // @ts-expect-error 표 안과 페이지에 함께 붙일 수 없다
    <DataTable key={2} {...base} maxHeight={200} stickyHeader />,
    // @ts-expect-error 가상 스크롤 표는 페이지에 붙지 않는다
    <DataTable key={3} {...base} virtual={{ height: 200, rowHeight: 40 }} stickyHeader />,
  ];
}
void typecheck;

afterEach(() => {
  window.getSelection()?.removeAllRanges();
  vi.restoreAllMocks();
});

describe("DataTable 행 열기", () => {
  it("onRowOpen: 빈 곳을 누르거나 행 끝 버튼을 키보드로 누르면 그 행을 넘기고, 포커스는 그 버튼에 있다", async () => {
    const user = userEvent.setup();
    const onRowOpen = vi.fn();
    render(<DataTable data={orders} rowKey="id" caption="주문" columns={[customer]} onRowOpen={onRowOpen} rowLabel={(row) => `${row.customer} 주문`} selectable />);
    await user.click(screen.getByText("최넷"));
    expect(onRowOpen.mock.calls).toEqual([[orders[1]]]);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "최넷 주문 열기" }));

    screen.getByRole("button", { name: "박셋 주문 열기" }).focus();
    await user.keyboard("{Enter}");
    expect(onRowOpen).toHaveBeenLastCalledWith(orders[0]);
    expect(onRowOpen).toHaveBeenCalledTimes(2);

    // 체크박스와 그 칸의 빈 곳은 고르는 자리다.
    const checkbox = screen.getByRole("checkbox", { name: "주문 박셋 주문 선택" });
    await user.click(checkbox);
    await user.click(checkbox.closest("td")!);
    expect(onRowOpen).toHaveBeenCalledTimes(2);
  });

  it("행 안의 버튼, 메뉴처럼 밖에 그린 것, 끌어 고른 글자는 행을 열지 않는다", async () => {
    const user = userEvent.setup();
    const onRowOpen = vi.fn();
    const onOther = vi.fn();
    render(
      <DataTable
        data={orders.slice(0, 1)}
        rowKey="id"
        caption="주문"
        columns={[
          customer,
          { id: "more", header: "더 보기", cell: () => <><button onClick={onOther}><b>환불</b></button>{createPortal(<p>메뉴</p>, document.body)}</> },
        ]}
        onRowOpen={onRowOpen}
      />,
    );
    await user.click(screen.getByText("환불"));
    expect(onOther).toHaveBeenCalledOnce();
    await user.click(screen.getByText("메뉴"));
    await user.pointer([
      { keys: "[MouseLeft>]", target: screen.getByText("박셋"), offset: 0 },
      { target: screen.getByText("박셋"), offset: 2 },
      { keys: "[/MouseLeft]" },
    ]);
    expect(String(window.getSelection())).toBe("박셋");
    expect(onRowOpen).not.toHaveBeenCalled();
  });

  it("rowAction: 행을 누르면 그 칸의 링크를 누르고, ⌘·Ctrl·가운데 버튼은 새 탭으로 연다", async () => {
    const user = userEvent.setup();
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<DataTable data={orders} rowKey="id" caption="주문" columns={[link, customer]} />);
    await user.click(screen.getByText("박셋"));
    expect(window.location.hash).toBe("#/orders/1003");
    expect(open).not.toHaveBeenCalled();

    await user.keyboard("{Meta>}");
    await user.click(screen.getByText("최넷"));
    await user.keyboard("{/Meta}");
    await user.pointer({ keys: "[MouseMiddle]", target: screen.getByText("최넷") });
    const url = new URL("#/orders/1004", window.location.href).href;
    expect(open.mock.calls).toEqual([[url, "_blank", "noopener"], [url, "_blank", "noopener"]]);
    expect(window.location.hash).toBe("#/orders/1003");
  });

  it("함께 쓸 수 없는 조합은 개발 콘솔에 한 번 알린다", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const props = { data: orders, rowKey: "id" as const, caption: "주문" };
    const { rerender } = render(<DataTable {...props} columns={[link, { ...customer, rowAction: true }]} />);
    rerender(<DataTable {...props} columns={[link, { ...customer, rowAction: true }]} />);
    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenLastCalledWith(expect.stringContaining("하나만 둘 수 있습니다"));
    rerender(<DataTable {...props} columns={[link, customer]} onRowOpen={() => {}} />);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenLastCalledWith(expect.stringContaining("onRowOpen"));
  });
});
