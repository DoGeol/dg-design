import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Dialog } from "../../dialog/Dialog";
import { Field } from "../../field/Field";
import type { DataColumn, DataTableFilters } from "../model";
import { DataTable, type DataTableProps } from "./DataTable";

type Person = { id: number; name: string; status: string };

const people: Person[] = [
  { id: 1, name: "김하나", status: "active" },
  { id: 2, name: "이둘", status: "idle" },
  { id: 3, name: "김셋", status: "idle" },
];
const columns: DataColumn<Person>[] = [
  { field: "name", header: "이름", sortable: true, filter: "text" },
  { field: "status", header: "상태", filter: { options: [{ label: "활성", value: "active" }, { label: "대기", value: "idle" }] } },
];

const table = (props: Partial<DataTableProps<Person>> = {}) => (
  <DataTable {...({ data: people, rowKey: "id", caption: "사람", columns, ...props } as DataTableProps<Person>)} />
);
const funnel = (name: string | RegExp) => screen.getByRole("button", { name });
const names = () => screen.getAllByRole("cell").filter((_, index) => index % 2 === 0).map((cell) => cell.textContent);
const input = () => screen.getByRole<HTMLInputElement>("textbox", { name: "이름 필터" });

afterEach(() => {
  delete document.documentElement.dataset.ddsDensity;
});

describe("DataTable 머리글 필터", () => {
  it("글자 필터는 열면 입력칸에 커서가 가고, 입력하는 동안 표가 바뀌며 창이 남는다", async () => {
    const user = userEvent.setup();
    render(table());
    await user.click(funnel("이름 필터"));
    expect(document.activeElement).toBe(input());
    await user.keyboard("김");
    expect(names()).toEqual(["김하나", "김셋"]);
    expect(document.activeElement).toBe(input());
    expect(within(screen.getByRole("group", { name: "이름 필터" })).getByText("필터 결과 2건")).toBeTruthy();
    expect(funnel("이름 필터: 김").getAttribute("aria-expanded")).toBe("true");

    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
    expect(document.activeElement).toBe(funnel("이름 필터: 김"));
    expect(names()).toEqual(["김하나", "김셋"]);
  });

  it("선택 필터는 전체를 포함한 라디오이고, 고른 이름이 버튼에 붙고, 지우면 전체로 돌아간다", async () => {
    const user = userEvent.setup();
    render(table());
    await user.click(funnel("상태 필터"));
    expect(screen.getAllByRole<HTMLInputElement>("radio").map((radio) => radio.checked)).toEqual([true, false, false]);
    const clear = screen.getByRole<HTMLButtonElement>("button", { name: "지우기" });
    expect(clear.disabled).toBe(true);

    await user.click(screen.getByRole("radio", { name: "대기" }));
    expect(names()).toEqual(["이둘", "김셋"]);
    expect(funnel("상태 필터: 대기").hasAttribute("data-filtered")).toBe(true);

    await user.click(clear);
    expect(names()).toHaveLength(3);
    const all = screen.getByRole<HTMLInputElement>("radio", { name: "전체" });
    expect(all.checked).toBe(true);
    expect(document.activeElement).toBe(all);
    expect(funnel("상태 필터").hasAttribute("data-filtered")).toBe(false);
  });

  it("0건·loading·새 데이터에도 창과 포커스가 남는다", async () => {
    const user = userEvent.setup();
    const { rerender } = render(table());
    await user.click(funnel("이름 필터"));
    await user.keyboard("없는 이름");
    const field = input();
    const stays = () => {
      expect(input()).toBe(field);
      expect(document.activeElement).toBe(field);
      expect(field.value).toBe("없는 이름");
    };
    stays();
    rerender(table({ loading: true, columns: [...columns] }));
    stays();
    expect(within(screen.getByRole("group", { name: "이름 필터" })).queryByText(/필터 결과/)).toBeNull();
    rerender(table({ data: [{ id: 9, name: "없는 이름", status: "idle" }] }));
    stays();
    expect(names()).toEqual(["없는 이름"]);
  });

  it("창 안의 클릭과 Enter는 정렬·행 선택·폼 제출로 번지지 않는다", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    const onSortChange = vi.fn();
    const onSelectedKeysChange = vi.fn();
    render(
      <form onSubmit={onSubmit}>
        {table({ selectable: true, onSortChange, onSelectedKeysChange })}
        <button type="submit">저장</button>
      </form>,
    );
    await user.click(funnel("이름 필터"));
    await user.click(input());
    await user.keyboard("김{Enter}");
    await user.click(screen.getByRole("button", { name: "지우기" }));
    await user.click(funnel("상태 필터"));
    await user.click(screen.getByRole("radio", { name: "활성" }));
    await user.keyboard("{Enter}");
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onSortChange).not.toHaveBeenCalled();
    expect(onSelectedKeysChange).not.toHaveBeenCalled();
  });

  it("부모가 filters를 받아들이지 않으면 입력도 표도 그대로다", async () => {
    const user = userEvent.setup();
    const onFiltersChange = vi.fn<(filters: DataTableFilters) => void>();
    render(table({ filters: { status: "active" }, onFiltersChange }));
    await user.click(funnel("이름 필터"));
    await user.keyboard("이");
    expect(onFiltersChange).toHaveBeenLastCalledWith({ status: "active", name: "이" });
    expect(input().value).toBe("");
    await user.click(funnel("상태 필터: 활성"));
    await user.click(screen.getByRole("radio", { name: "대기" }));
    expect(screen.getByRole<HTMLInputElement>("radio", { name: "활성" }).checked).toBe(true);
    expect(names()).toEqual(["김하나"]);
  });

  it("모바일 밀도에서는 Sheet로 열고, 표가 가려진 동안 창 안에서 결과를 알리고, 완료로 닫는다", async () => {
    document.documentElement.dataset.ddsDensity = "mobile";
    const user = userEvent.setup();
    render(table());
    const trigger = funnel("이름 필터");
    await user.click(trigger);
    const sheet = screen.getByRole("dialog", { name: "이름 필터" });
    expect(document.activeElement).toBe(input());
    await user.keyboard("김");
    expect(within(sheet).getByRole("status").textContent).toBe("필터 결과 2건");
    expect(screen.getByRole("table", { hidden: true }).closest("[inert]")).toBeTruthy();

    await user.click(within(sheet).getByRole("button", { name: "완료" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(trigger);
    expect(names()).toEqual(["김하나", "김셋"]);
  });

  it("열어 둔 채 밀도가 바뀌어도 창과 입력칸의 포커스가 남고, 닫으면 필터 버튼으로 돌아간다", async () => {
    const user = userEvent.setup();
    render(table());
    await user.click(funnel("이름 필터"));
    await user.keyboard("김");
    document.documentElement.dataset.ddsDensity = "mobile";
    const sheet = await screen.findByRole("dialog", { name: "이름 필터" });
    expect(document.activeElement).toBe(input());
    await user.click(within(sheet).getByRole("button", { name: "완료" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(funnel("이름 필터: 김"));

    await user.click(funnel("이름 필터: 김"));
    delete document.documentElement.dataset.ddsDensity;
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(input()));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
    expect(document.activeElement).toBe(funnel("이름 필터: 김"));
  });

  it("Popover로 열린 동안 결과를 알리는 영역은 표의 것 하나뿐이다", async () => {
    const user = userEvent.setup();
    render(table());
    await user.click(funnel("이름 필터"));
    await user.keyboard("김");
    expect(screen.getAllByRole("status").map((status) => status.textContent)).toEqual(["필터 결과 2건"]);
  });

  it("한글 조합 중의 Escape는 창을 닫지 않는다", async () => {
    const user = userEvent.setup();
    render(table());
    await user.click(funnel("이름 필터"));
    // user-event는 조합 상태의 키를 만들지 못한다.
    act(() => { input().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, isComposing: true })); });
    expect(funnel("이름 필터").getAttribute("aria-expanded")).toBe("true");
  });

  it("Dialog 안에서 Escape는 필터만 닫고, 바깥 Field의 라벨을 물려받지 않는다", async () => {
    const user = userEvent.setup();
    render(
      <Dialog.Root defaultOpen>
        <Dialog.Content>
          <Dialog.Title>사람 고르기</Dialog.Title>
          <Field.Root required>
            <Field.Label>사람</Field.Label>
            {table()}
          </Field.Root>
        </Dialog.Content>
      </Dialog.Root>,
    );
    await user.click(funnel("이름 필터"));
    expect(input().required).toBe(false);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
    expect(screen.getByRole("dialog", { name: "사람 고르기" })).toBeTruthy();
  });

  it("서버에서도 걸린 필터의 이름까지 그리고 창은 그리지 않는다", () => {
    const html = renderToString(table({ defaultFilters: { status: "idle" } }));
    expect(html).toContain('aria-label="상태 필터: 대기"');
    expect(html).not.toContain("radiogroup");
  });
});
