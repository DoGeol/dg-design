import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { Stat } from "./Stat";

it("방향은 화살표 대신 말로 읽히고, 색은 방향이 아니라 intent가 정한다", () => {
  const { container, rerender } = render(<Stat label="환불" value="28건" change="5건" trend="up" intent="critical" description="앞 30일보다" />);
  expect(screen.getByRole("term").textContent).toBe("환불");
  const note = container.querySelector(".dds-stat__note")!;
  expect(note.querySelector("[aria-hidden]")!.textContent).toBe("↑ ");
  expect(note.querySelector(".dds-stat__change")!.textContent).toBe("↑ 5건 증가");
  expect(note.querySelector(".dds-stat__change--intent_critical")).toBeTruthy();

  rerender(<Stat label="환불" value="28건" change="5건" trend="down" messages={{ down: "fewer" }} />);
  expect(container.querySelector(".dds-stat__change")!.className).toContain("intent_neutral");
  expect(container.querySelector(".dds-stat__change")!.textContent).toBe("↓ 5건 fewer");
});

it("차이가 없으면 값까지만 그린다", () => {
  const { container } = render(<Stat label="주문" value={0} />);
  expect(screen.getByRole("definition").textContent).toBe("0");
  expect(container.querySelector(".dds-stat__note")).toBeNull();
});
