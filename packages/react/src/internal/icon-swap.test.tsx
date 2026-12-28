import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { IconSwap } from "./icon-swap";

it("처음에는 움직이지 않고, 이름이 바뀐 때만 새 아이콘을 감싼 상자가 튀어나온다", () => {
  const { container, rerender } = render(<IconSwap name="loading"><i data-testid="spinner" /></IconSwap>);
  const entering = () => container.querySelector("[data-entering]");
  expect(entering()).toBeNull();

  rerender(<IconSwap name="loading"><i data-testid="spinner" title="다시 그림" /></IconSwap>);
  expect(entering()).toBeNull();

  rerender(<IconSwap name="positive"><i data-testid="check" /></IconSwap>);
  // 움직임을 아이콘에 바로 걸면 Spinner의 회전을 덮는다.
  expect(entering()).toBe(screen.getByTestId("check").parentElement);
  // jsdom에는 기다릴 움직임이 없어 앞의 아이콘이 바로 사라진다.
  expect(screen.queryByTestId("spinner")).toBeNull();
});
