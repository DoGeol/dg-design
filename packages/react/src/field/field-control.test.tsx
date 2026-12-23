import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { TextField } from "../text-field/TextField";
import { Field } from "./Field";
import { markFieldControl, useFieldControl, type FieldControlProps } from "./field-context";

/** 컨트롤이 따라야 할 배선을 그대로 쓴 최소 입력. */
const Control = React.forwardRef<HTMLInputElement, FieldControlProps>(
  ({ id, required, "aria-describedby": describedBy, "aria-invalid": invalid, ...props }, ref) => {
    const field = useFieldControl({ id, required, "aria-describedby": describedBy, "aria-invalid": invalid });
    return (
      <input
        ref={ref}
        id={field.id}
        required={field.required}
        aria-describedby={field.describedBy}
        aria-invalid={field.invalid}
        {...props}
      />
    );
  },
);
Control.displayName = "Control";
markFieldControl(Control);

/** Field.Root가 children에서 id를 볼 수 없는 소비자 컴포넌트. */
function Wrapped({ id }: { id?: string }) {
  return <Control id={id} />;
}

describe("Field 컨트롤 id", () => {
  it.each([
    ["직접 둔 컨트롤", <Control key="c" id="email" />],
    ["div 안의 컨트롤", <div key="c" id="box"><Control id="email" /></div>],
    ["소비자 컴포넌트가 감싼 컨트롤", <section key="c"><Wrapped id="email" /></section>],
  ])("%s에 id를 줘도 라벨이 이름을 주고 클릭하면 포커스가 간다", async (_name, control) => {
    const user = userEvent.setup();
    render(
      <React.StrictMode>
        <Field.Root>
          <Field.Label>이메일</Field.Label>
          {control}
        </Field.Root>
      </React.StrictMode>,
    );
    const input = screen.getByRole("textbox", { name: "이메일" });
    expect(input.id).toBe("email");
    await user.click(screen.getByText("이메일"));
    expect(document.activeElement).toBe(input);
  });

  it.each([["직접", Control], ["감싼", Wrapped]] as const)("%s 둔 컨트롤의 id가 바뀌거나 빠져도 라벨이 따라간다", (_name, Input) => {
    const view = (id?: string) => (
      <Field.Root>
        <Field.Label>이메일</Field.Label>
        <Input id={id} />
      </Field.Root>
    );
    const { rerender } = render(view("a"));
    for (const id of ["b", undefined, "c"]) {
      rerender(view(id));
      const input = screen.getByRole<HTMLInputElement>("textbox", { name: "이메일" });
      if (id) expect(input.id).toBe(id);
    }
  });

  it("Label에 직접 준 htmlFor가 우선한다", () => {
    render(
      <Field.Root>
        <Field.Label htmlFor="other">이메일</Field.Label>
        <Control id="email" />
      </Field.Root>,
    );
    expect(screen.getByText("이메일").getAttribute("for")).toBe("other");
  });

  it("컨트롤이 아닌 자식의 id와 렌더할 수 없는 객체 children은 건드리지 않는다", () => {
    const Config = (_props: { id: string; children: object }) => null;
    render(
      <Field.Root>
        <Field.Label>이메일</Field.Label>
        <Config id="config">{{ a: 1 }}</Config>
        <TextField />
      </Field.Root>,
    );
    expect(screen.getByRole("textbox", { name: "이메일" })).toBeTruthy();
  });

  it.each([["기본 id", undefined], ["직접 준 id", "email"]])(
    "서버 첫 렌더에서 라벨 for와 컨트롤 id가 맞고 hydrate 경고가 없다 (%s)",
    (_name, id) => {
      const app = (
        <Field.Root required>
          <Field.Label>이메일</Field.Label>
          <div>
            <Control id={id} />
          </div>
        </Field.Root>
      );
      const container = document.createElement("div");
      container.innerHTML = renderToString(app);
      const input = container.querySelector("input")!;
      expect(container.querySelector("label")!.htmlFor).toBe(input.id);
      if (id) expect(input.id).toBe(id);
      expect(input.required).toBe(true);

      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const onRecoverableError = vi.fn();
      const { unmount } = render(app, { container, hydrate: true, onRecoverableError });
      expect(onRecoverableError).not.toHaveBeenCalled();
      expect(error).not.toHaveBeenCalled();
      expect(container.querySelector("label")!.htmlFor).toBe(input.id);
      unmount();
      error.mockRestore();
    },
  );
});

describe("Field required", () => {
  it("표시는 이름에 섞이지 않고 컨트롤이 required가 된다", () => {
    render(
      <Field.Root required>
        <Field.Label>이메일</Field.Label>
        <Control />
      </Field.Root>,
    );
    const input = screen.getByRole<HTMLInputElement>("textbox", { name: "이메일" });
    expect(input.required).toBe(true);
    const mark = screen.getByText("*");
    expect(mark.getAttribute("aria-hidden")).toBe("true");
    // Root의 div에 required 속성이 새지 않는다.
    expect(input.parentElement?.hasAttribute("required")).toBe(false);
  });

  it("컨트롤에 직접 준 required가 우선하고, Field에 없으면 표시도 없다", () => {
    render(
      <>
        <Field.Root required>
          <Field.Label>선택</Field.Label>
          <Control required={false} />
        </Field.Root>
        <Field.Root>
          <Field.Label>필수</Field.Label>
          <Control required />
        </Field.Root>
        <Field.Root>
          <Field.Label dangerouslySetInnerHTML={{ __html: "기본" }} />
          <Control />
        </Field.Root>
      </>,
    );
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "선택" }).required).toBe(false);
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "필수" }).required).toBe(true);
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "기본" }).required).toBe(false);
    expect(screen.getAllByText("*")).toHaveLength(1);
  });
});

describe("useFieldControl", () => {
  it("소비자 aria를 Field 값과 합치고, Field 밖에서는 자체 id를 만든다", () => {
    render(
      <>
        <Field.Root>
          <Control aria-describedby="mine" aria-invalid={false} />
          <Field.Description id="hint">설명</Field.Description>
          <Field.ErrorMessage id="error">오류</Field.ErrorMessage>
        </Field.Root>
        <Control />
      </>,
    );
    const [inside, outside] = screen.getAllByRole("textbox");
    expect(inside!.getAttribute("aria-describedby")).toBe("hint error mine");
    expect(inside!.getAttribute("aria-invalid")).toBe("false");
    expect(outside!.id).toBeTruthy();
    expect(outside!.hasAttribute("aria-describedby")).toBe(false);
    expect(outside!.getAttribute("aria-invalid")).toBe("false");
  });
});
