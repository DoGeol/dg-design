import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import { TextArea } from "./TextArea";

// 지원 여부는 모듈을 읽을 때 한 번 정해진다 — import보다 먼저 막는다.
vi.hoisted(() => {
  CSS.supports = () => false;
});

it("field-sizing 미지원 폴백은 form reset 뒤 돌아온 값에 높이를 맞춘다", async () => {
  const user = userEvent.setup();
  render(
    <form>
      <TextArea aria-label="메모" autoResize defaultValue="가나다라마" />
      <button type="reset">초기화</button>
    </form>,
  );
  const textarea = screen.getByRole<HTMLTextAreaElement>("textbox");
  // jsdom에는 레이아웃이 없어 글자 수를 내용 높이로 삼는다.
  Object.defineProperty(textarea, "scrollHeight", { get: () => textarea.value.length * 10 });

  await user.type(textarea, "바");
  expect(textarea.style.height).toBe("60px");
  await user.click(screen.getByRole("button", { name: "초기화" }));
  await waitFor(() => expect(textarea.style.height).toBe("50px"));
});
