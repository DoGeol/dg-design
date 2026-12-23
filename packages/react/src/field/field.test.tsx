import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it } from "vitest";

import { TextField } from "../text-field/TextField";
import { Field } from "./Field";

describe("Field", () => {
  it("Label 클릭 시 TextField로 포커스가 이동한다 (htmlFor 자동 연결)", async () => {
    const user = userEvent.setup();
    render(
      <Field.Root>
        <Field.Label>이메일</Field.Label>
        <TextField />
      </Field.Root>,
    );

    await user.click(screen.getByText("이메일"));
    expect(document.activeElement).toBe(screen.getByRole("textbox"));
  });

  it("Description만 렌더되면 aria-describedby에 description id만 들어간다", () => {
    render(
      <Field.Root>
        <Field.Label>이메일</Field.Label>
        <TextField />
        <Field.Description>회사 이메일만 허용됩니다.</Field.Description>
      </Field.Root>,
    );

    const input = screen.getByRole("textbox");
    const description = screen.getByText("회사 이메일만 허용됩니다.");
    expect(input.getAttribute("aria-describedby")).toBe(description.id);
  });

  it("ErrorMessage가 렌더되면 aria-describedby에 포함되고 input이 invalid로 표시된다", () => {
    render(
      <Field.Root>
        <Field.Label>이메일</Field.Label>
        <TextField />
        <Field.ErrorMessage>올바른 이메일이 아닙니다.</Field.ErrorMessage>
      </Field.Root>,
    );

    const input = screen.getByRole("textbox");
    const error = screen.getByText("올바른 이메일이 아닙니다.");
    expect(input.getAttribute("aria-describedby")).toBe(error.id);
    expect(input.getAttribute("aria-invalid")).toBe("true");
  });

  it("Description·ErrorMessage가 둘 다 렌더되면 aria-describedby에 둘 다 들어간다", () => {
    render(
      <Field.Root>
        <Field.Label>이메일</Field.Label>
        <TextField />
        <Field.Description>회사 이메일만 허용됩니다.</Field.Description>
        <Field.ErrorMessage>올바른 이메일이 아닙니다.</Field.ErrorMessage>
      </Field.Root>,
    );

    const input = screen.getByRole("textbox");
    const description = screen.getByText("회사 이메일만 허용됩니다.");
    const error = screen.getByText("올바른 이메일이 아닙니다.");
    const describedBy = input.getAttribute("aria-describedby");
    expect(describedBy).toContain(description.id);
    expect(describedBy).toContain(error.id);
  });

  it("ErrorMessage가 없으면 aria-invalid가 false다", () => {
    render(
      <Field.Root>
        <Field.Label>이메일</Field.Label>
        <TextField />
      </Field.Root>,
    );

    expect(screen.getByRole("textbox").getAttribute("aria-invalid")).toBe("false");
  });

  it("ErrorMessage가 언마운트되면 aria-describedby·aria-invalid에서 빠진다", () => {
    function Wrapper({ showError }: { showError: boolean }) {
      return (
        <Field.Root>
          <Field.Label>이메일</Field.Label>
          <TextField />
          {showError ? <Field.ErrorMessage>에러</Field.ErrorMessage> : null}
        </Field.Root>
      );
    }
    const { rerender } = render(<Wrapper showError />);
    expect(screen.getByRole("textbox").getAttribute("aria-invalid")).toBe("true");

    rerender(<Wrapper showError={false} />);
    const input = screen.getByRole("textbox");
    expect(input.getAttribute("aria-invalid")).toBe("false");
    expect(input.getAttribute("aria-describedby")).toBeFalsy();
  });

  it("커스텀 오류 id 여러 개가 등록·해제되어도 설명과 invalid 상태가 유지된다", () => {
    function Wrapper({ first, second }: { first: boolean; second: boolean }) {
      return (
        <React.StrictMode>
          <Field.Root>
            <Field.Label>이메일</Field.Label>
            <TextField />
            <Field.Description id="hint">설명</Field.Description>
            {first ? <Field.ErrorMessage id="error-a">오류 A</Field.ErrorMessage> : null}
            {second ? <Field.ErrorMessage id="error-b">오류 B</Field.ErrorMessage> : null}
          </Field.Root>
        </React.StrictMode>
      );
    }
    const { rerender } = render(<Wrapper first second />);
    const input = screen.getByRole("textbox");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")?.split(" ")).toEqual(
      expect.arrayContaining(["hint", "error-a", "error-b"]),
    );
    rerender(<Wrapper first={false} second />);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")?.split(" ")).toEqual(["hint", "error-b"]);
    rerender(<Wrapper first={false} second={false} />);
    expect(input.getAttribute("aria-invalid")).toBe("false");
    expect(input.getAttribute("aria-describedby")).toBe("hint");
  });

  it("기본 id 오류 문구 두 개 중 하나가 사라져도 남은 오류가 입력에 걸려 있다", () => {
    const view = (short: boolean, digit: boolean) => (
      <Field.Root>
        <Field.Label>비밀번호</Field.Label>
        <TextField />
        {short ? <Field.ErrorMessage>8자 이상</Field.ErrorMessage> : null}
        {digit ? <Field.ErrorMessage>숫자 포함</Field.ErrorMessage> : null}
      </Field.Root>
    );
    const { rerender } = render(view(true, true));
    const input = screen.getByRole("textbox");
    const ids = screen.getAllByRole("alert").map((error) => error.id);
    expect(new Set(ids).size).toBe(2);
    expect(input.getAttribute("aria-describedby")).toBe(ids.join(" "));

    rerender(view(false, true));
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe(screen.getByText("숫자 포함").id);

    rerender(view(false, false));
    expect(input.getAttribute("aria-invalid")).toBe("false");
    expect(input.hasAttribute("aria-describedby")).toBe(false);
  });

  it.each([
    ["빈 문자열", ""],
    ["undefined", undefined],
    ["false", false],
    ["비어 있는 조건 묶음", [false, null, ""]],
  ])("내용이 빈 ErrorMessage(%s)는 렌더되지 않고, 내용이 생기면 오류가 된다", (_name, empty) => {
    const view = (message: React.ReactNode) => (
      <Field.Root>
        <Field.Label>이름</Field.Label>
        <TextField />
        <Field.ErrorMessage>{message}</Field.ErrorMessage>
      </Field.Root>
    );
    const { rerender } = render(view(empty));
    const input = screen.getByRole("textbox");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(input.getAttribute("aria-invalid")).toBe("false");
    expect(input.hasAttribute("aria-describedby")).toBe(false);

    rerender(view("이름을 입력해 주세요."));
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe(screen.getByRole("alert").id);

    rerender(view(empty));
    expect(input.getAttribute("aria-invalid")).toBe("false");
  });

  it("dangerouslySetInnerHTML로 준 오류 문구는 내용이 있는 것으로 본다", () => {
    render(
      <Field.Root>
        <TextField />
        <Field.ErrorMessage dangerouslySetInnerHTML={{ __html: "오류" }} />
      </Field.Root>,
    );
    expect(screen.getByRole("textbox").getAttribute("aria-invalid")).toBe("true");
  });
});
