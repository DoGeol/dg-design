import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Field } from "../field/Field";
import { Switch } from "./Switch";

describe("Switch", () => {
  it("role=switch로 렌더된다", () => {
    render(<Switch aria-label="알림" />);
    expect(screen.getByRole("switch").tagName).toBe("INPUT");
  });

  it("클릭하면 checked가 토글된다", async () => {
    const user = userEvent.setup();
    render(<Switch aria-label="알림" />);
    const input = screen.getByRole("switch") as HTMLInputElement;

    expect(input.checked).toBe(false);
    await user.click(input);
    expect(input.checked).toBe(true);
  });

  it("disabled면 클릭해도 상태가 바뀌지 않는다", async () => {
    const user = userEvent.setup();
    render(<Switch aria-label="비활성" disabled />);
    const input = screen.getByRole("switch") as HTMLInputElement;

    await user.click(input);
    expect(input.checked).toBe(false);
  });
});

describe("Switch Field 연동", () => {
  function WithField() {
    return (
      <Field.Root>
        <Field.Label>알림 받기</Field.Label>
        <Switch />
        <Field.ErrorMessage>설정을 확인해주세요.</Field.ErrorMessage>
      </Field.Root>
    );
  }

  it("Field.Label 클릭으로 토글된다 (htmlFor 자동 연결)", async () => {
    const user = userEvent.setup();
    render(<WithField />);
    const input = screen.getByRole("switch") as HTMLInputElement;

    await user.click(screen.getByText("알림 받기"));
    expect(input.checked).toBe(true);
  });

  it("ErrorMessage가 aria-invalid·aria-describedby에 걸린다", () => {
    render(<WithField />);
    const input = screen.getByRole("switch");

    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe(
      screen.getByText("설정을 확인해주세요.").id,
    );
  });

  it("Field 밖에서는 자체 id를 쓰고 invalid가 false다", () => {
    render(<Switch aria-label="단독" />);
    const input = screen.getByRole("switch");

    expect(input.id).toBeTruthy();
    expect(input.getAttribute("aria-invalid")).toBe("false");
  });
});

describe("Switch labelPlacement", () => {
  it("기본은 end, start면 클래스만 붙고 DOM 순서와 접근성 이름은 그대로다", () => {
    const { container, rerender } = render(<Switch>알림</Switch>);
    const label = container.firstElementChild as HTMLElement;
    expect(label.classList.contains("dds-switch--label_start")).toBe(false);

    rerender(<Switch labelPlacement="start">알림</Switch>);
    expect(label.classList.contains("dds-switch--label_start")).toBe(true);
    expect(Array.from(label.children).map((c) => c.className.split(" ")[0])).toEqual([
      "dds-switch__input",
      "dds-switch__track",
      "dds-switch__label",
    ]);
    expect(screen.getByRole("switch", { name: "알림" })).toBeTruthy();
  });
});

describe("Switch 바깥 label과 필수", () => {
  it("className·style·hidden은 보이는 label에 붙는다", () => {
    render(
      <Switch className="c" style={{ marginTop: 8 }} hidden>
        알림
      </Switch>,
    );
    const input = screen.getByRole("switch", { hidden: true });
    const label = input.closest("label")!;
    expect(label.classList.contains("c")).toBe(true);
    expect(label.style.marginTop).toBe("8px");
    expect(label.hidden).toBe(true);
    expect(input.getAttribute("style")).toBeNull();
  });

  it("Field.Root의 required를 받고 직접 준 false가 우선한다", () => {
    const view = (required?: boolean) => (
      <Field.Root required>
        <Field.Label>동의</Field.Label>
        <Switch required={required} />
      </Field.Root>
    );
    const { rerender } = render(view());
    expect(screen.getByRole<HTMLInputElement>("switch", { name: "동의" }).required).toBe(true);
    rerender(view(false));
    expect(screen.getByRole<HTMLInputElement>("switch", { name: "동의" }).required).toBe(false);
  });

  it("id를 직접 줘도 서버 첫 렌더부터 Field.Label이 그 id를 가리킨다", () => {
    const html = document.createElement("div");
    html.innerHTML = renderToString(
      <Field.Root>
        <Field.Label>동의</Field.Label>
        <Switch id="agree" />
      </Field.Root>,
    );
    expect(html.querySelector("input")!.id).toBe("agree");
    expect(html.querySelector<HTMLLabelElement>(".dds-field__label")!.htmlFor).toBe("agree");
  });
});
