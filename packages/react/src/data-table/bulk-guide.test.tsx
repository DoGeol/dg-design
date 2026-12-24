/// <reference types="vite/client" />

import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as React from "react";
import { beforeEach, expect, it } from "vitest";

// 예제는 rootDir 밖이라 정적 import하면 typecheck가 막는다(skill-examples.test.tsx와 같은 방식).
const { BulkActions } = Object.values(
  import.meta.glob<{ BulkActions: React.ComponentType<Record<string, unknown>> }>(
    "../../skill-src/guides/bulk-actions.tsx",
    { eager: true },
  ),
)[0]!;

const orders = [
  { id: "1", customer: "김하나", shipped: false },
  { id: "2", customer: "이둘", shipped: true },
  { id: "3", customer: "박셋", shipped: false },
];
const calls: { name: string; resolve: (value: unknown) => void; reject: () => void }[] = [];
const request = (name: string) => new Promise((resolve, reject) => calls.push({ name, resolve, reject }));
const settle = (run: (call: (typeof calls)[number]) => void) => act(async () => run(calls.at(-1)!));

const button = (name: string) => screen.getByRole("button", { name });
const pick = (id: string) => screen.getByRole("checkbox", { name: `주문 목록 ${id} 선택` });
const bar = () => screen.getByRole("group", { name: "고른 주문 처리" });

beforeEach(() => {
  calls.length = 0;
  render(
    <BulkActions
      initialOrders={orders}
      loadOrders={() => request("불러오기")}
      shipOrders={(ids: string[]) => request(`발송 ${ids}`)}
    />,
  );
});

it("처리할 수 없는 행은 빼고 보내고, 되지 않은 행만 다시 보내고, 끝나면 막대가 포커스를 받는다", async () => {
  const user = userEvent.setup();
  expect(bar().compareDocumentPosition(screen.getByRole("table"))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  for (const id of ["1", "2", "3"]) await user.click(pick(id));
  expect(bar().textContent).toContain("3건 선택, 발송할 수 있는 주문 2건");

  await user.click(button("발송"));
  expect(screen.getByRole("alertdialog").textContent).toContain("이미 발송된 1건은 뺍니다.");
  await user.click(button("2건 발송"));
  await user.keyboard("{Escape}");
  await settle((call) => call.resolve(["1"]));
  expect(screen.getByRole("alert").textContent).toContain("1건을 발송하지 못했습니다");

  await user.click(button("1건 발송"));
  await settle((call) => call.resolve(["3"]));
  expect(calls.map((call) => call.name)).toEqual(["발송 1,3", "발송 3"]);
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(document.activeElement).toBe(bar());
  expect(screen.getByText("1건을 발송했습니다")).toBeTruthy();
});

it("응답을 잃으면 목록을 다시 불러올 때까지 다시 보내지 않는다", async () => {
  const user = userEvent.setup();
  await user.click(pick("1"));
  await user.click(pick("3"));
  await user.click(button("발송"));
  await user.click(button("2건 발송"));
  await settle((call) => call.reject());
  expect(screen.getByRole("alert").textContent).toContain("발송됐는지 확인하지 못했습니다");

  await user.click(button("취소"));
  await user.click(button("발송"));
  expect(screen.queryByRole("button", { name: "2건 발송" })).toBeNull();
  await user.click(button("다시 불러오기"));
  await settle((call) => call.reject());
  await user.click(button("다시 불러오기"));
  await settle((call) => call.resolve(orders.map((order) => ({ ...order, shipped: order.id !== "3" }))));
  expect(calls.map((call) => call.name)).toEqual(["발송 1,3", "불러오기", "불러오기"]);
  expect(screen.getByText("앞서 요청한 2건 중 1건은 아직 발송 전입니다")).toBeTruthy();

  await user.click(button("발송"));
  expect(button("1건 발송")).toBeTruthy();
});

it("응답을 잃은 뒤 다른 행을 고르면 앞의 결과만 말하고 그 선택은 남긴다", async () => {
  const user = userEvent.setup();
  await user.click(pick("1"));
  await user.click(button("발송"));
  await user.click(button("1건 발송"));
  await settle((call) => call.reject());
  await user.click(button("취소"));
  await user.click(button("선택 해제"));
  await user.click(pick("3"));
  await user.click(button("발송"));
  expect(screen.getByRole("alertdialog", { name: "앞서 요청한 1건을 확인하세요" })).toBeTruthy();

  await user.click(button("다시 불러오기"));
  await settle((call) => call.resolve(orders.map((order) => ({ ...order, shipped: order.id !== "3" }))));
  expect(screen.getByText("앞서 요청한 1건은 발송됐습니다")).toBeTruthy();
  expect(pick("3")).toHaveProperty("checked", true);
  await user.click(button("발송"));
  await user.click(button("1건 발송"));
  expect(calls.map((call) => call.name)).toEqual(["발송 1", "불러오기", "발송 3"]);
});

it("다시 불러온 목록에 없는 행은 발송됐다고 하지 않는다", async () => {
  const user = userEvent.setup();
  await user.click(pick("1"));
  await user.click(button("발송"));
  await user.click(button("1건 발송"));
  await settle((call) => call.reject());
  await user.click(button("다시 불러오기"));
  await settle((call) => call.resolve(orders.slice(1)));
  expect(screen.getByText("앞서 요청한 1건 중 1건은 목록에 없어 확인하지 못했습니다")).toBeTruthy();
  expect(bar().textContent).toContain("2건");
});

it("조건을 바꿔 가려진 행은 선택이 풀리고, 선택을 해제하면 막대가 포커스를 받는다", async () => {
  const user = userEvent.setup();
  await user.click(pick("1"));
  await user.click(pick("2"));
  await user.click(button("발송 전만"));
  await user.click(button("발송 전만"));
  expect(pick("2")).toHaveProperty("checked", false);
  expect(bar().textContent).toContain("1건 선택");

  await user.click(button("선택 해제"));
  expect(document.activeElement).toBe(bar());
  expect(bar().textContent).toContain("3건");
});
