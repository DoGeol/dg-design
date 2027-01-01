/// <reference types="vite/client" />

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as React from "react";
import { expect, it } from "vitest";

const { ChoseongFilter } = Object.values(
  import.meta.glob<{ ChoseongFilter: React.ComponentType }>("../../skill-src/data-table.tsx", { eager: true }),
)[0]!;
const { ChoseongSearch } = Object.values(
  import.meta.glob<{ ChoseongSearch: React.ComponentType }>("../../skill-src/select.tsx", { eager: true }),
)[0]!;

it("표의 글자 필터에 초성을 치면 그 이름의 행만 남는다", async () => {
  const user = userEvent.setup();
  render(<ChoseongFilter />);
  await user.click(screen.getByRole("button", { name: "이름 필터" }));
  await user.keyboard("ㅈㄱㅅ");
  const names = () => screen.getAllByRole("row", { hidden: true }).slice(1).map((row) => row.querySelector("td")!.textContent);
  expect(names()).toEqual(["접근성 점검"]);
});

it("Select 검색에 초성을 치면 그 이름만 남는다", async () => {
  const user = userEvent.setup();
  render(<ChoseongSearch />);
  await user.click(screen.getByRole("combobox", { name: "담당자" }));
  await user.keyboard("ㄱㅎㄴ");
  expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["김하나"]);
});
