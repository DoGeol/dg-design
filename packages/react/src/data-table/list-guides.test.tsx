/// <reference types="vite/client" />

import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as React from "react";
import { expect, it, vi } from "vitest";

// 예제는 rootDir 밖이라 정적 import하면 typecheck가 막는다(skill-examples.test.tsx와 같은 방식).
const guides = Object.assign(
  {},
  ...Object.values(
    import.meta.glob("../../skill-src/{guides/open-detail,guides/filter-list,dropdown-menu}.tsx", { eager: true }),
  ),
) as {
  OpenDetail: React.ComponentType<{
    loadOrder: (id: string) => Promise<unknown>;
    refundOrder: (id: string) => Promise<unknown>;
  }>;
  FilterList: React.ComponentType;
  MemberRole: React.ComponentType<{ saveRole: (role: string) => Promise<unknown> }>;
};
const { OpenDetail, FilterList, MemberRole } = guides;

const button = (name: string) => screen.getByRole("button", { name });

it("목록에서 상세 열기 가이드: 실패를 다시 시도하고, 확인 창은 하나씩 닫히고, 포커스가 남는다", async () => {
  const user = userEvent.setup();
  let settle!: { resolve: (order: unknown) => void; reject: () => void };
  const request = () => new Promise((resolve, reject) => (settle = { resolve, reject }));
  const order = { id: "1003", customer: "박셋", total: 31000, status: "결제 완료" };
  render(<OpenDetail loadOrder={request} refundOrder={request} />);

  await user.click(button("1003 상세 보기"));
  const panel = screen.getByRole("dialog", { name: "주문 1003" });
  await act(async () => settle.reject());
  await user.click(button("다시 시도"));
  expect(document.activeElement).toBe(panel);
  await act(async () => settle.resolve(order));
  expect(within(panel).getByRole("status").textContent).toBe("상태: 결제 완료");

  await user.click(button("환불"));
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(document.activeElement).toBe(button("환불"));

  await user.click(button("환불"));
  await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "환불" }));
  await user.keyboard("{Escape}");
  expect(screen.getByRole("alertdialog")).toBeTruthy();
  await act(async () => settle.resolve({ ...order, status: "환불됨" }));
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(document.activeElement).toBe(panel);

  await user.keyboard("{Escape}");
  expect(document.activeElement).toBe(button("1003 상세 보기"));
  expect(screen.getByRole("row", { name: /1003/ }).textContent).toContain("환불됨");
});

it("목록에서 상세 열기 가이드: 응답을 잃은 환불은 상세를 다시 열 때 표에도 보인다", async () => {
  const user = userEvent.setup();
  let status = "결제 완료";
  let loads = 0;
  const loadOrder = async () => {
    loads += 1;
    return { id: "1003", customer: "박셋", total: 31000, status };
  };
  const refundOrder = async () => {
    status = "환불됨";
    throw new Error("응답 없음");
  };
  render(<OpenDetail loadOrder={loadOrder} refundOrder={refundOrder} />);

  await user.click(button("1003 상세 보기"));
  await user.click(await screen.findByRole("button", { name: "환불" }));
  await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "환불" }));
  await user.click(button("취소"));
  await user.keyboard("{Escape}");
  await user.click(button("1003 상세 보기"));
  await screen.findByText("상태: 환불됨");
  await user.keyboard("{Escape}");
  expect(screen.getByRole("row", { name: /1003/ }).textContent).toContain("환불됨");
  expect(loads).toBe(2);
});

it("여러 조건으로 거르기 가이드: 읽지 못한 금액은 앞 조건으로 거르고, 초기화는 남은 글자까지 지운다", async () => {
  const user = userEvent.setup();
  render(<FilterList />);
  const min = () => screen.getByRole<HTMLInputElement>("textbox", { name: "최소 금액" });

  await user.type(min(), "50000{Enter}");
  expect(screen.getByText("2건")).toBeTruthy();
  await user.clear(min());
  await user.type(min(), "3만{Enter}");
  expect(screen.getByText("걸린 조건: 50,000원 이상")).toBeTruthy();
  expect(screen.getByText("2건")).toBeTruthy();

  await user.type(screen.getByRole("textbox", { name: "최대 금액" }), "40000{Enter}");
  expect(screen.getByText("최소 금액이 최대 금액보다 큽니다. 금액을 고치세요.")).toBeTruthy();

  await user.click(button("초기화"));
  expect(document.activeElement).toBe(button("초기화"));
  expect(screen.queryByText(/걸린 조건/)).toBeNull();
  expect(screen.getByText("4건")).toBeTruthy();
  await user.type(min(), "3만{Enter}");
  await user.click(button("초기화"));
  expect(min().value).toBe("");
});

it("여러 조건으로 거르기 가이드: 모바일 Sheet는 읽지 못한 금액이 있으면 닫히지 않는다", async () => {
  document.documentElement.dataset.ddsDensity = "mobile";
  try {
    const user = userEvent.setup();
    render(<FilterList />);
    await user.click(button("필터"));
    const min = screen.getByRole<HTMLInputElement>("textbox", { name: "최소 금액" });
    await user.type(min, "3만");
    await user.click(button("4건 보기"));
    expect(min.isConnected && min.value).toBe("3만");
    expect(document.activeElement).toBe(min);

    await user.clear(min);
    await user.type(min, "30000");
    await user.click(button("4건 보기"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("3건")).toBeTruthy();
  } finally {
    delete document.documentElement.dataset.ddsDensity;
  }
});

it("여러 조건으로 거르기 가이드: Sheet를 연 채 화면을 돌려도 치던 글자와 포커스가 남는다", async () => {
  const root = document.documentElement;
  const turn = (density: "mobile" | "desktop") => act(async () => void (root.dataset.ddsDensity = density));
  root.dataset.ddsDensity = "mobile";
  try {
    const user = userEvent.setup();
    render(<FilterList />);
    await user.click(button("필터"));
    const min = screen.getByRole<HTMLInputElement>("textbox", { name: "최소 금액" });
    await user.type(min, "30000");
    await turn("desktop");
    expect(min.isConnected && min.value).toBe("30000");
    expect(document.activeElement).toBe(min);

    // 돌린 채 닫으면 "필터" 버튼이 없다. 첫 칸으로 간다.
    await user.click(button("4건 보기"));
    expect(document.activeElement).toBe(screen.getByRole("combobox", { name: "상태" }));
    expect(screen.getByText("걸린 조건: 30,000원 이상")).toBeTruthy();
    await turn("mobile");
    expect(screen.queryByRole("dialog")).toBeNull();
  } finally {
    delete root.dataset.ddsDensity;
  }
});

it("여러 조건으로 거르기 가이드: 펼친 칸을 쓰는 중에 화면을 돌려도 칸을 옮기지 않는다", async () => {
  const root = document.documentElement;
  const turn = (density: "mobile" | "desktop") => act(async () => void (root.dataset.ddsDensity = density));
  try {
    const user = userEvent.setup();
    render(<FilterList />);
    const min = screen.getByRole<HTMLInputElement>("textbox", { name: "최소 금액" });
    await user.type(min, "3만");
    await turn("mobile");
    expect(document.activeElement).toBe(min);
    // 칸을 떠나도 접지 않는다. 읽지 못한 글자도 남는다.
    await user.tab();
    await turn("desktop");
    await turn("mobile");
    expect(min.isConnected && min.value).toBe("3만");

    await user.clear(min);
    await user.type(min, "30000{Enter}");
    await user.click(button("초기화"));
    await turn("desktop");
    await turn("mobile");
    expect(screen.queryByRole("textbox", { name: "최소 금액" })).toBeNull();
    expect(button("필터")).toBeTruthy();
  } finally {
    delete root.dataset.ddsDensity;
  }
});

it("행에서 역할 바꾸기 예제: 사라지는 메뉴를 다시 눌러도 저장은 한 번만 간다", async () => {
  const user = userEvent.setup();
  const saveRole = vi.fn(() => new Promise(() => {}));
  render(<MemberRole saveRole={saveRole} />);
  await user.click(button("김하나 역할: 편집자"));
  // jsdom에는 메뉴 CSS가 없어 퇴장이 0ms다. 실제처럼 잠시 남게 한다.
  screen.getByRole("menu").style.animationDuration = "150ms";
  const [admin, , viewer] = screen.getAllByRole("menuitemradio");
  await user.dblClick(admin!);
  await user.click(viewer!);
  expect(saveRole.mock.calls).toEqual([["admin"]]);
});

it("행에서 역할 바꾸기 예제: 고르면 메뉴가 닫히고, 실패하면 앞의 역할이 남고, 포커스는 버튼에 있다", async () => {
  const user = userEvent.setup();
  let settle!: { resolve: (value?: unknown) => void; reject: () => void };
  render(<MemberRole saveRole={() => new Promise((resolve, reject) => (settle = { resolve, reject }))} />);
  const change = async () => {
    await user.click(button("김하나 역할: 편집자"));
    await user.click(screen.getByRole("menuitemradio", { name: "관리자" }));
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(button("김하나 역할: 편집자"));
  };

  await change();
  await act(async () => settle.reject());
  expect(screen.getByRole("alert").textContent).toContain("김하나의 역할을 바꾸지 못했습니다");
  await change();
  await act(async () => settle.resolve());
  expect(document.activeElement).toBe(button("김하나 역할: 관리자"));
});
