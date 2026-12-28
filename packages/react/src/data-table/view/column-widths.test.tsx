import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";

import type { DataColumn } from "../model";
import { DataTable, type DataTableProps } from "./DataTable";

type Person = { id: number; name: string; age: number };
const data: Person[] = [{ id: 1, name: "가온", age: 3 }, { id: 2, name: "나래", age: 5 }];
const columns: DataColumn<Person>[] = [
  { field: "name", header: "이름", width: 100 },
  { field: "age", header: "나이", width: 80 },
];

type Props = Pick<DataTableProps<Person>, "columnWidths" | "defaultColumnWidths" | "onColumnWidthsChange" | "resizable" | "selectable"> & { columns?: readonly DataColumn<Person>[] };
const table = (props: Props = {}) => <DataTable data={data} rowKey="id" caption="사람" columns={columns} resizable {...props} />;
const handle = (name: string) => screen.getByRole("separator", { name: `${name} 열 폭` });
const widths = () => [...document.querySelectorAll("col")].map((col) => col.style.width);
const to = (clientX: number) => ({ coords: { clientX } });
const press = (name: string) => ({ keys: "[MouseLeft>]", target: handle(name), coords: { clientX: 100 } });
const release = { keys: "[/MouseLeft]" };

describe("DataTable resizable", () => {
  it("끄는 동안 폭이 바뀌고 콜백은 놓을 때 한 번 온다. 다른 열의 폭은 넘기지 않는다", async () => {
    const onColumnWidthsChange = vi.fn();
    const user = userEvent.setup();
    render(table({ onColumnWidthsChange }));
    // 끝의 빈 칸이 남는 폭을 받는다.
    expect(widths()).toEqual(["100px", "80px", ""]);
    await user.pointer([press("이름"), to(130), to(150)]);
    expect(widths()).toEqual(["150px", "80px", ""]);
    expect(onColumnWidthsChange).not.toHaveBeenCalled();
    await user.pointer(release);
    expect(onColumnWidthsChange.mock.calls).toEqual([[{ name: 150 }]]);
    expect(widths()).toEqual(["150px", "80px", ""]);
    expect(handle("이름").getAttribute("aria-valuenow")).toBe("150");
    expect(handle("이름").getAttribute("aria-valuetext")).toBe("150px");
  });

  it("화살표는 8px, 60px보다 좁아지지 않고, 두 번 누르기와 Enter는 그 열만 처음 폭으로 돌린다", async () => {
    const onColumnWidthsChange = vi.fn();
    const user = userEvent.setup();
    render(table({ onColumnWidthsChange, defaultColumnWidths: { age: 64, gone: 300 } }));
    expect(widths()).toEqual(["100px", "64px", ""]);
    act(() => handle("나이").focus());
    await user.keyboard("{ArrowLeft}{ArrowLeft}{End}");
    expect(widths()).toEqual(["100px", "60px", ""]);
    expect(onColumnWidthsChange).toHaveBeenCalledTimes(1);
    act(() => handle("이름").focus());
    await user.keyboard("{ArrowRight}");
    // 지금 없는 열(가린 열)의 폭도 지킨다.
    expect(onColumnWidthsChange).toHaveBeenLastCalledWith({ name: 108, age: 60, gone: 300 });
    await user.keyboard("{Enter}");
    expect(onColumnWidthsChange).toHaveBeenLastCalledWith({ age: 60, gone: 300 });
    await user.dblClick(handle("나이"));
    expect(onColumnWidthsChange).toHaveBeenLastCalledWith({ gone: 300 });
    expect(widths()).toEqual(["100px", "80px", ""]);
    onColumnWidthsChange.mockClear();
    await user.dblClick(handle("나이"));
    expect(onColumnWidthsChange).not.toHaveBeenCalled();
  });

  it("Escape로 취소하면 되돌아오고, 부모가 받아들이지 않은 폭은 남지 않는다", async () => {
    const onColumnWidthsChange = vi.fn();
    const user = userEvent.setup();
    render(table({ columnWidths: { name: 120, age: Number.NaN }, onColumnWidthsChange }));
    expect(widths()).toEqual(["120px", "80px", ""]);
    await user.pointer([press("이름"), to(150)]);
    await user.keyboard("{Escape}");
    await user.pointer(release);
    expect(widths()).toEqual(["120px", "80px", ""]);
    expect(onColumnWidthsChange).not.toHaveBeenCalled();
    await user.pointer([press("이름"), to(150), release]);
    expect(onColumnWidthsChange).toHaveBeenCalledTimes(1);
    expect(widths()).toEqual(["120px", "80px", ""]);
  });

  it("폭이 없던 열은 처음 바꿀 때 모두 지금 폭으로 굳는다", async () => {
    const size = vi.spyOn(HTMLTableCellElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLTableCellElement) {
      return { width: this.cellIndex === 0 ? 44 : 100 * this.cellIndex } as DOMRect;
    });
    const onColumnWidthsChange = vi.fn();
    const user = userEvent.setup();
    render(table({ selectable: true, onColumnWidthsChange, columns: [{ field: "name", header: "이름" }, { field: "age", header: "나이" }] }));
    expect(widths()).toEqual(["44px", "", ""]);
    await user.pointer([press("이름"), to(120), release]);
    expect(onColumnWidthsChange.mock.calls).toEqual([[{ name: 120, age: 200 }]]);
    expect(widths()).toEqual(["44px", "120px", "200px", ""]);
    size.mockRestore();
  });

  it("오른쪽에 고정한 열은 앞쪽 경계를 왼쪽으로 끌면 넓어지고, 빈 칸은 그 앞에 선다", async () => {
    const user = userEvent.setup();
    render(table({ columns: [{ field: "name", header: "이름", width: 100 }, { field: "age", header: "나이", width: 80, pin: "right" }] }));
    expect(widths()).toEqual(["100px", "", "80px"]);
    await user.pointer([press("나이"), to(70), release]);
    expect(widths()).toEqual(["100px", "", "110px"]);
    act(() => handle("나이").focus());
    await user.keyboard("{ArrowLeft}");
    expect(widths()).toEqual(["100px", "", "118px"]);
  });

  it("끄는 동안 본문을 다시 그리지 않고, 머리글 이름에 경계 이름이 섞이지 않는다", async () => {
    const cell = vi.fn((row: Person) => row.name);
    const user = userEvent.setup();
    render(table({ columns: [{ id: "name", header: "이름", width: 100, cell }] }));
    cell.mockClear();
    await user.pointer([press("이름"), to(130), to(150)]);
    expect(cell).not.toHaveBeenCalled();
    expect(screen.getByRole("columnheader", { name: "이름" })).toBeTruthy();
  });
});

type Expand = Pick<DataTableProps<Person>, "expandedKeys" | "defaultExpandedKeys" | "onExpandedKeysChange" | "onRowOpen" | "selectable">;
const expandTable = (props: Expand = {}, rows = data) => (
  <DataTable data={rows} rowKey="id" caption="사람" columns={[{ field: "name", header: "이름", sortable: true }]} rowLabel={(row) => row.name} renderExpanded={(row) => (row.age > 3 ? <p>{row.age}살</p> : null)} {...props} />
);
const more = (name: string) => screen.getByRole("button", { name: `${name} 펼치기` });

describe("DataTable renderExpanded", () => {
  it("펼친 행의 내용만 그리고, 내용이 없는 행에는 버튼이 없다", async () => {
    const onExpandedKeysChange = vi.fn();
    const user = userEvent.setup();
    render(expandTable({ onExpandedKeysChange }));
    expect(screen.queryByRole("button", { name: "가온 펼치기" })).toBeNull();
    expect(screen.queryByText("5살")).toBeNull();
    await user.click(more("나래"));
    expect(more("나래").getAttribute("aria-expanded")).toBe("true");
    expect(document.getElementById(more("나래").getAttribute("aria-controls")!)?.textContent).toBe("5살");
    expect(onExpandedKeysChange).toHaveBeenLastCalledWith([2]);
    await user.click(more("나래"));
    expect(more("나래").getAttribute("aria-expanded")).toBe("false");
    await act(async () => {});
    expect(screen.queryByText("5살")).toBeNull();
    expect(onExpandedKeysChange).toHaveBeenLastCalledWith([]);
  });

  it("정렬하고 행이 사라졌다 와도 같은 행이 펼쳐져 있다", async () => {
    const user = userEvent.setup();
    const view = render(expandTable({ defaultExpandedKeys: [2] }));
    await user.click(screen.getByRole("button", { name: "이름 정렬" }));
    await user.click(screen.getByRole("button", { name: "이름 정렬" }));
    const rows = () => screen.getAllByRole("row").slice(1).map((row) => row.textContent);
    expect(rows()).toEqual(["나래", "5살", "가온"]);
    view.rerender(expandTable({ defaultExpandedKeys: [2] }, data.slice(0, 1)));
    expect(rows()).toEqual(["가온"]);
    view.rerender(expandTable({ defaultExpandedKeys: [2] }));
    expect(rows()).toEqual(["나래", "5살", "가온"]);
  });

  it("행 열기와 함께 쓰면 화살표 칸은 펼치기만 하고, 펼친 내용을 눌러도 열리지 않는다", async () => {
    const onRowOpen = vi.fn();
    const user = userEvent.setup();
    render(expandTable({ onRowOpen, selectable: true }));
    await user.click(more("나래"));
    await user.click(more("나래").closest("td")!);
    await user.click(screen.getByText("5살"));
    expect(onRowOpen).not.toHaveBeenCalled();
    await user.click(within(screen.getAllByRole("row")[2]!).getByText("나래"));
    expect(onRowOpen).toHaveBeenCalledWith(data[1]);
  });

  it("타입: 가상 스크롤과 함께 쓸 수 없다", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    // @ts-expect-error 가상 스크롤은 행 높이가 모두 같아야 한다.
    render(<DataTable data={data} rowKey="id" caption="사람" columns={columns} virtual={{ height: 100, rowHeight: 20 }} renderExpanded={() => "내용"} />);
    expect(screen.queryByRole("button", { name: /펼치기/ })).toBeNull();
    warn.mockRestore();
  });
});
