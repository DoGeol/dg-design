import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

it("화면 시험은 jsdom에서 돈다", () => {
  render(<button type="button">확인</button>);
  expect(screen.getByRole("button", { name: "확인" }).ownerDocument).toBe(document);
});
