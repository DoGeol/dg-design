import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { Heading } from "./Heading";

it("크기마다 제목 단계가 정해지고 as가 이긴다", () => {
  render(
    <>
      <Heading size="page" title="주문" />
      <Heading title="상품" />
      <Heading size="card" title="받는 사람" />
      <Heading size="card" as="h4" title="연락처" />
    </>,
  );
  expect(screen.getAllByRole("heading").map((node) => node.tagName)).toEqual(["H1", "H2", "H3", "H4"]);
});

it("건수는 제목의 이름에 들어가고 설명과 행동은 들어가지 않는다", () => {
  render(<Heading titleId="t" title="상품" count={0} description="이번 주" action={<button type="button">추가</button>} data-testid="row" />);
  const heading = screen.getByRole("heading", { name: "상품 0" });
  expect(heading.id).toBe("t");
  expect(heading.contains(screen.getByRole("button", { name: "추가" }))).toBe(false);
  expect(screen.getByTestId("row").className).toBe("dds-heading dds-heading--size_section");
});
