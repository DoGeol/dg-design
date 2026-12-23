import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { Field } from "../field/Field";
import { TextField } from "./TextField";

describe("TextField", () => {
  it("단독 사용 시 context 없이도 자체 id를 생성한다", () => {
    render(<TextField aria-label="이름" />);
    const input = screen.getByRole("textbox") as HTMLInputElement;

    expect(input.id).toBeTruthy();
    expect(input.getAttribute("aria-invalid")).toBe("false");
    expect(input.getAttribute("aria-describedby")).toBeFalsy();
  });

  it("명시적 id를 넘기면 그대로 쓴다", () => {
    render(<TextField aria-label="이름" id="custom-id" />);
    expect(screen.getByRole("textbox").id).toBe("custom-id");
  });

  it("타이핑하면 값이 반영된다", async () => {
    const user = userEvent.setup();
    render(<TextField aria-label="이름" />);
    const input = screen.getByRole("textbox") as HTMLInputElement;

    await user.type(input, "도결");
    expect(input.value).toBe("도결");
  });

  it("disabled면 타이핑해도 값이 바뀌지 않는다", async () => {
    const user = userEvent.setup();
    render(<TextField aria-label="이름" disabled />);
    const input = screen.getByRole("textbox") as HTMLInputElement;

    await user.type(input, "도결");
    expect(input.value).toBe("");
  });

  it("readOnly면 타이핑해도 값이 바뀌지 않는다", async () => {
    const user = userEvent.setup();
    render(<TextField aria-label="이름" readOnly defaultValue="고정값" />);
    const input = screen.getByRole("textbox") as HTMLInputElement;

    await user.type(input, "도결");
    expect(input.value).toBe("고정값");
  });
});

describe("TextField Field 연결", () => {
  it.each([["단독", {}], ["장식", { suffix: "원" }]])("%s: Field.Root의 required를 받고 직접 준 값이 이긴다", (_name, affix) => {
    const view = (required?: boolean) => (
      <Field.Root required>
        <Field.Label>이메일</Field.Label>
        <TextField required={required} {...affix} />
      </Field.Root>
    );
    const { rerender } = render(view());
    const input = screen.getByRole<HTMLInputElement>("textbox", { name: "이메일" });
    expect(input.required).toBe(true);
    rerender(view(false));
    expect(input.required).toBe(false);
  });

  it("직접 준 id를 서버 렌더에서도 라벨이 가리킨다", () => {
    const container = document.createElement("div");
    container.innerHTML = renderToString(
      <Field.Root>
        <Field.Label>이메일</Field.Label>
        <TextField id="email" suffix="@" />
      </Field.Root>,
    );
    expect(container.querySelector("input")?.id).toBe("email");
    expect(container.querySelector("label")?.htmlFor).toBe("email");
  });
});

describe("TextField prefix/suffix", () => {
  it("둘 다 넘기지 않으면 input 하나만 렌더한다 (wrapper 없음)", () => {
    const { container } = render(<TextField aria-label="이름" className="x" />);
    const input = container.firstElementChild as HTMLElement;

    expect(input.tagName).toBe("INPUT");
    expect(input.classList.contains("dds-text-field")).toBe(true);
    expect(input.classList.contains("x")).toBe(true);
  });

  it("있으면 wrapper로 감싸고 className은 wrapper, ref·props는 input으로 간다", () => {
    const ref = React.createRef<HTMLInputElement>();
    const { container } = render(
      <TextField ref={ref} aria-label="금액" className="x" prefix="₩" suffix="원" disabled />,
    );
    const wrapper = container.firstElementChild as HTMLElement;
    const input = screen.getByRole("textbox") as HTMLInputElement;

    expect(wrapper.classList.contains("dds-text-field__wrapper")).toBe(true);
    expect(wrapper.classList.contains("x")).toBe(true);
    expect(input.classList.contains("x")).toBe(false);
    expect(ref.current).toBe(input);
    expect(input.disabled).toBe(true);
    expect(wrapper.textContent).toBe("₩원");
    // HTML prefix 속성으로 새지 않는다
    expect(input.getAttribute("prefix")).toBeNull();
  });

  it("값에 따라 suffix가 생기고 사라져도 input·포커스·값이 유지된다", async () => {
    const user = userEvent.setup();
    function Clearable() {
      const [value, setValue] = React.useState("");
      return (
        <TextField
          aria-label="검색어"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          suffix={value ? <button onClick={() => setValue("")}>지우기</button> : null}
        />
      );
    }
    render(<Clearable />);
    const input = screen.getByRole("textbox") as HTMLInputElement;

    await user.type(input, "hello");
    expect(input.isConnected).toBe(true);
    expect(input.value).toBe("hello");
    expect(document.activeElement).toBe(input);

    await user.click(screen.getByRole("button", { name: "지우기" }));
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("textbox")).toBe(input);
  });

  it("uncontrolled 입력도 prefix가 나중에 채워질 때 친 값을 지킨다", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<TextField aria-label="금액" prefix={undefined} />);
    await user.type(screen.getByRole("textbox"), "123");

    rerender(<TextField aria-label="금액" prefix="₩" />);
    expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe("123");
  });

  it("suffix={undefined}를 넘기는 래퍼도 wrapper를 쓴다 — className·style은 wrapper, ref는 input", () => {
    const ref = React.createRef<HTMLInputElement>();
    const { container } = render(
      <TextField ref={ref} aria-label="이름" className="x" style={{ width: 120 }} suffix={undefined} />,
    );
    const wrapper = container.firstElementChild as HTMLElement;
    const input = screen.getByRole("textbox") as HTMLInputElement;

    expect(wrapper.className).toBe("dds-text-field__wrapper dds-text-field--size_medium x");
    expect(wrapper.children).toHaveLength(1);
    expect(input.className).toBe("dds-text-field__input");
    expect(wrapper.style.width).toBe("120px");
    expect(input.getAttribute("style")).toBeNull();
    expect(ref.current).toBe(input);
  });

  it("장식 영역을 누르면 input에 포커스가 간다", async () => {
    const user = userEvent.setup();
    render(<TextField aria-label="금액" suffix={<span data-testid="s">원</span>} />);

    await user.click(screen.getByTestId("s").parentElement as HTMLElement);
    expect(document.activeElement).toBe(screen.getByRole("textbox"));
  });

  it("variant 기본(outline)은 클래스가 없고 box·line 클래스는 input 또는 affix wrapper에 붙는다", () => {
    render(
      <>
        <TextField aria-label="기본" />
        <TextField aria-label="box" variant="box" />
        <TextField aria-label="line" variant="line" suffix="원" />
      </>,
    );
    expect(screen.getByRole("textbox", { name: "기본" }).className).not.toContain("variant");
    expect(screen.getByRole("textbox", { name: "box" }).className).toContain("dds-text-field--variant_box");
    const line = screen.getByRole("textbox", { name: "line" });
    expect(line.className).not.toContain("variant");
    expect(line.parentElement?.className).toContain("dds-text-field--variant_line");
  });
});

describe("TextField ref", () => {
  it("고정된 ref 콜백은 다시 렌더해도 떼었다 붙이지 않는다", () => {
    const ref = vi.fn();
    const tree = (title: string) => <TextField ref={ref} aria-label="금액" prefix="₩" title={title} />;
    const { rerender } = render(tree("a"));
    rerender(tree("b"));
    rerender(tree("c"));
    expect(ref).toHaveBeenCalledTimes(1);
  });
});
