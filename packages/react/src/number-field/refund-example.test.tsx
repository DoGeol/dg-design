import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as React from "react";
import { expect, it, vi } from "vitest";

// 예제는 rootDir 밖이라 정적 import하면 typecheck가 막는다(skill-examples.test.tsx와 같은 방식).
const { RefundAmount } = Object.values(
  import.meta.glob<{ RefundAmount: React.ComponentType<{ left?: number; onRefund?: (amount: number) => void }> }>(
    "../../skill-src/number-field.tsx",
    { eager: true },
  ),
)[0]!;

it("한도를 넘거나 0원이면 금액을 고치지 않고 알리며, 확인한 금액만 환불한다", async () => {
  const user = userEvent.setup();
  const onRefund = vi.fn();
  render(<RefundAmount onRefund={onRefund} />);
  const box = screen.getByRole("textbox") as HTMLInputElement;
  const submit = screen.getByRole("button", { name: "환불하기" });
  for (const [typed, shown] of [["500000", "500,000"], ["0", "0"]] as const) {
    await user.clear(box);
    await user.type(box, typed);
    await user.click(submit);
    expect(box.value).toBe(shown);
    expect(document.activeElement).toBe(box);
    expect(screen.getByRole("alert").textContent).toBe("1원부터 50,000원까지 환불할 수 있습니다.");
    expect(screen.queryByRole("alertdialog")).toBeNull();
  }
  await user.clear(box);
  await user.type(box, "30000");
  await user.click(submit);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByRole("alertdialog", { name: "30,000원을 환불할까요?" })).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "환불" }));
  expect(onRefund.mock.calls).toEqual([[30000]]);
});
