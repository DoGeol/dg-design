import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ColorField } from "../color-field/ColorField";
import { Field } from "../field/Field";
import { NumberField } from "../number-field/NumberField";

const box = () => screen.getByRole("textbox") as HTMLInputElement;
const alertText = () => screen.queryByRole("alert")?.textContent;
const saved = vi.fn();
const changed = vi.fn();

/** 눌러도 포커스를 가져가지 않는 버튼. 실제 브라우저에서도 mousedown을 막으면 칸에 포커스가 남는다. */
function StayButton(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" onMouseDown={(event) => event.preventDefault()} {...props} />;
}

function Editor() {
  const [value, setValue] = React.useState<number | null>(5);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        saved("submit", value, new FormData(event.currentTarget).get("n"));
      }}
    >
      <Field.Root required>
        <Field.Label>너비</Field.Label>
        <NumberField
          name="n"
          max={1200}
          suffix="px"
          value={value}
          onValueChange={(next) => {
            changed(next);
            setValue(next);
          }}
        />
      </Field.Root>
      <StayButton onClick={() => saved("click", value)}>
        <span>저장</span>
      </StayButton>
      <StayButton type="submit">제출</StayButton>
      <button type="button" onClick={() => saved("click", value)}>
        보통 버튼
      </button>
    </form>
  );
}

beforeEach(() => {
  saved.mockClear();
  changed.mockClear();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("포커스가 칸에 남은 채 밖을 누를 때", () => {
  it("버튼의 onClick과 뒤따르는 submit이 방금 친 값을 읽고, 뒤이은 blur는 다시 알리지 않는다", async () => {
    const errors = vi.spyOn(console, "error");
    const user = userEvent.setup();
    render(<Editor />);
    await user.type(box(), "7");
    await user.click(screen.getByText("저장"));
    expect(document.activeElement).toBe(box());
    expect(saved.mock.calls).toEqual([["click", 57]]);
    await user.type(box(), "0");
    await user.click(screen.getByText("제출"));
    expect(saved).toHaveBeenLastCalledWith("submit", 570, "570");
    await user.type(box(), "00");
    await user.click(screen.getByText("저장"));
    expect(saved).toHaveBeenLastCalledWith("click", 1200);
    expect(box().value).toBe("1,200");
    await user.tab();
    expect(changed.mock.calls).toEqual([[57], [570], [1200]]);
    expect(errors).not.toHaveBeenCalled();
  });

  it("blur가 먼저 오는 보통 버튼은 한 번만 알린다", async () => {
    const user = userEvent.setup();
    render(<Editor />);
    await user.type(box(), "7");
    await user.click(screen.getByText("보통 버튼"));
    expect(document.activeElement).not.toBe(box());
    expect(changed.mock.calls).toEqual([[57]]);
    expect(saved.mock.calls).toEqual([["click", 57]]);
  });

  it("읽지 못한 글자와 비운 필수 칸은 클릭 처리기보다 먼저 오류가 되고 제출을 막는다", async () => {
    const user = userEvent.setup();
    render(<Editor />);
    await user.type(box(), "만");
    await user.click(screen.getByText("제출"));
    expect(alertText()).toBe("숫자로 입력하세요.");
    expect(box().value).toBe("5만");
    await user.clear(box());
    expect(alertText()).toBeUndefined();
    await user.click(screen.getByText("제출"));
    expect(alertText()).toBe("값을 입력하세요.");
    expect(changed).not.toHaveBeenCalled();
    expect(saved).not.toHaveBeenCalled();
  });

  it("터치 직후 :active가 남아 있어도 오류를 바로 보인다", async () => {
    const user = userEvent.setup();
    render(<Editor />);
    await user.type(box(), "만");
    const query = document.querySelector.bind(document);
    vi.spyOn(document, "querySelector").mockImplementation((selector: string) =>
      selector === ":active" ? document.body : query(selector),
    );
    await user.click(screen.getByText("저장"));
    expect(alertText()).toBe("숫자로 입력하세요.");
  });

  it("칸 자신과 라벨, 칸 안의 단위를 누르면 치던 글자를 그대로 둔다", async () => {
    const user = userEvent.setup();
    render(<Editor />);
    await user.type(box(), "007");
    await user.click(box());
    await user.click(screen.getByText("px"));
    // 터치 브라우저처럼 포커스를 옮기지 않고 click만 온다.
    act(() => screen.getByText("너비").click());
    expect(document.activeElement).toBe(box());
    expect(box().value).toBe("5007");
    expect(changed).not.toHaveBeenCalled();
  });

  it("글자를 끌어 고르다 칸 밖에서 손을 떼면 확정하지 않는다", async () => {
    const user = userEvent.setup();
    render(<Editor />);
    await user.type(box(), "000");
    await user.pointer([
      { keys: "[MouseLeft>]", target: box(), offset: 4 },
      { target: box(), offset: 0 },
      { target: screen.getByText("보통 버튼") },
      { keys: "[/MouseLeft]", target: screen.getByText("보통 버튼") },
    ]);
    expect(document.activeElement).toBe(box());
    expect(changed).not.toHaveBeenCalled();
    expect(box().value).toBe("5000");
    expect([box().selectionStart, box().selectionEnd]).toEqual([0, 4]);
  });

  it("칸 안에 둔 버튼은 밖의 버튼과 같다", async () => {
    const user = userEvent.setup();
    render(<NumberField aria-label="n" onValueChange={changed} suffix={<StayButton onClick={() => saved(box().value)}>적용</StayButton>} />);
    await user.type(box(), "1234");
    await user.click(screen.getByText("적용"));
    expect(changed.mock.calls).toEqual([[1234]]);
    expect(saved.mock.calls).toEqual([["1,234"]]);
  });

  it("ColorField: 버튼이 새 색을 읽고, 네모 칸을 누르면 치던 색에서 고르기 시작한다", async () => {
    const user = userEvent.setup();
    const committed = vi.fn();
    function Color() {
      const [value, setValue] = React.useState<string | null>("#112233");
      return (
        <>
          <ColorField aria-label="강조색" value={value} onValueChange={setValue} onValueCommit={committed} />
          <StayButton onClick={() => saved(value)}>저장</StayButton>
        </>
      );
    }
    render(<Color />);
    await user.clear(box());
    await user.type(box(), "ABC");
    await user.click(screen.getByText("저장"));
    expect(saved.mock.calls).toEqual([["#aabbcc"]]);
    await user.clear(box());
    await user.type(box(), "#000");
    const swatch = document.querySelector('input[type="color"]') as HTMLInputElement;
    act(() => swatch.click());
    expect(swatch.value).toBe("#000000");
    expect(committed.mock.calls).toEqual([["#aabbcc"], ["#000000"]]);
  });
});
