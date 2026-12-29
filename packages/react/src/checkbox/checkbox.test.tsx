import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { Field } from "../field/Field";
import { Checkbox } from "./Checkbox";

describe("Checkbox", () => {
  it("클릭하면 checked가 토글된다", async () => {
    const user = userEvent.setup();
    render(<Checkbox aria-label="약관 동의" />);
    const input = screen.getByRole("checkbox") as HTMLInputElement;

    expect(input.checked).toBe(false);
    await user.click(input);
    expect(input.checked).toBe(true);
    await user.click(input);
    expect(input.checked).toBe(false);
  });

  it("children 라벨 텍스트 클릭으로도 토글된다 (label 래핑 구조)", async () => {
    const user = userEvent.setup();
    render(<Checkbox>약관에 동의합니다</Checkbox>);
    const input = screen.getByRole("checkbox") as HTMLInputElement;

    await user.click(screen.getByText("약관에 동의합니다"));
    expect(input.checked).toBe(true);
  });

  it("indeterminate prop이 DOM 프로퍼티에 반영된다", () => {
    const { rerender } = render(<Checkbox aria-label="일부 선택" indeterminate />);
    const input = screen.getByRole("checkbox") as HTMLInputElement;

    expect(input.indeterminate).toBe(true);

    rerender(<Checkbox aria-label="일부 선택" indeterminate={false} />);
    expect(input.indeterminate).toBe(false);
  });

  it("disabled면 클릭해도 상태가 바뀌지 않는다", async () => {
    const user = userEvent.setup();
    render(<Checkbox aria-label="비활성" disabled />);
    const input = screen.getByRole("checkbox") as HTMLInputElement;

    await user.click(input);
    expect(input.checked).toBe(false);
  });

  it("체크박스 내부의 체크 및 대시 아이콘은 aria-hidden='true'이다", () => {
    render(<Checkbox aria-label="아이콘 접근성" />);
    const checkSvg = document.querySelector("svg.dds-checkbox__check-icon");
    const dashSvg = document.querySelector("svg.dds-checkbox__dash-icon");

    expect(checkSvg).toBeTruthy();
    expect(checkSvg?.getAttribute("aria-hidden")).toBe("true");
    expect(dashSvg).toBeTruthy();
    expect(dashSvg?.getAttribute("aria-hidden")).toBe("true");
  });
});

/** 모션 허용 여부만 본다 — 실제 프레임·opacity는 jsdom이 판정할 수 없어 브라우저 기능 테스트가 맡는다. */
describe("Checkbox 선택 표시 전환", () => {
  const box = () => document.querySelector<HTMLElement>(".dds-checkbox__box")!;
  const motionOn = () => box().hasAttribute("data-motion");

  it("최초 렌더에는 모션이 꺼져 있다", () => {
    render(<Checkbox aria-label="약관" defaultChecked />);
    expect(motionOn()).toBe(false);
  });

  it("포인터 클릭은 input·label 어느 쪽이든 모션을 켠다", async () => {
    const user = userEvent.setup();
    render(<Checkbox>약관에 동의합니다</Checkbox>);
    const input = screen.getByRole("checkbox") as HTMLInputElement;

    await user.click(input);
    expect(input.checked).toBe(true);
    expect(motionOn()).toBe(true);

    // 전환 종료는 사용자 인터랙션이 아니라 브라우저 생명주기 이벤트라 user-event에 대응이 없다.
    fireEvent.transitionEnd(box());
    expect(motionOn()).toBe(false);

    await user.click(screen.getByText("약관에 동의합니다"));
    expect(input.checked).toBe(false);
    expect(motionOn()).toBe(true);
  });

  it("Safari처럼 label이 넘긴 input 클릭의 detail이 0이어도 모션을 켜고, 그 뒤 키보드는 켜지 않는다", async () => {
    const zero = (event: MouseEvent) =>
      event.target instanceof HTMLInputElement && event.detail > 0 && Object.defineProperty(event, "detail", { value: 0 });
    document.addEventListener("click", zero, true);
    const user = userEvent.setup();
    render(<Checkbox>약관에 동의합니다</Checkbox>);

    await user.click(screen.getByText("약관에 동의합니다"));
    expect(motionOn()).toBe(true);
    screen.getByRole("checkbox").focus();
    await user.keyboard(" ");
    expect(motionOn()).toBe(false);
    document.removeEventListener("click", zero, true);
  });

  it("키보드 Space는 모션 없이 바꾸고, 남아 있던 모션도 끈다", async () => {
    const user = userEvent.setup();
    render(<Checkbox aria-label="약관" />);
    const input = screen.getByRole("checkbox") as HTMLInputElement;

    await user.click(input);
    expect(motionOn()).toBe(true);

    // 전환이 끝나기 전에 키보드로 개입 — 값은 바뀌고 모션 허용은 사라진다.
    input.focus();
    await user.keyboard(" ");
    expect(input.checked).toBe(false);
    expect(motionOn()).toBe(false);
  });

  it("폼 reset과 외부 값 변경은 모션을 켜지 않는다", async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [checked, setChecked] = React.useState(false);
      return (
        <form>
          <Checkbox
            aria-label="약관"
            checked={checked}
            onChange={(event) => setChecked(event.target.checked)}
          />
          <button type="button" onClick={() => setChecked(true)}>
            프로그램 체크
          </button>
          <button type="reset">리셋</button>
        </form>
      );
    }
    render(<Controlled />);
    const input = screen.getByRole("checkbox") as HTMLInputElement;

    await user.click(screen.getByText("프로그램 체크"));
    expect(input.checked).toBe(true);
    expect(motionOn()).toBe(false);

    await user.click(screen.getByText("리셋"));
    expect(motionOn()).toBe(false);
  });

  it('motion="none"이면 포인터 클릭에도 모션을 켜지 않는다', async () => {
    const user = userEvent.setup();
    render(<Checkbox aria-label="약관" motion="none" />);
    const input = screen.getByRole("checkbox") as HTMLInputElement;

    await user.click(input);
    expect(input.checked).toBe(true);
    expect(motionOn()).toBe(false);
    expect(input.hasAttribute("motion")).toBe(false);
  });

  it("사용자 onClick을 보존하고, preventDefault면 값도 모션도 그대로다", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn((event: React.MouseEvent) => event.preventDefault());
    render(<Checkbox aria-label="약관" onClick={onClick} />);
    const input = screen.getByRole("checkbox") as HTMLInputElement;

    await user.click(input);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(input.checked).toBe(false);
    expect(motionOn()).toBe(false);
  });

  it("indeterminate에서 클릭해도 ref와 DOM 프로퍼티 배선이 유지된다", async () => {
    const user = userEvent.setup();
    const ref = React.createRef<HTMLInputElement>();
    const { rerender } = render(<Checkbox aria-label="일부" ref={ref} indeterminate />);
    const input = screen.getByRole("checkbox") as HTMLInputElement;

    expect(ref.current).toBe(input);
    expect(input.indeterminate).toBe(true);

    await user.click(input);
    expect(input.checked).toBe(true);
    expect(motionOn()).toBe(true);

    rerender(<Checkbox aria-label="일부" ref={ref} indeterminate={false} />);
    expect(input.indeterminate).toBe(false);
  });
});

describe("Checkbox Field 연동", () => {
  function WithField() {
    return (
      <Field.Root>
        <Field.Label>약관 동의</Field.Label>
        <Checkbox />
        <Field.ErrorMessage>동의가 필요합니다.</Field.ErrorMessage>
      </Field.Root>
    );
  }

  it("Field.Label 클릭으로 토글된다 (htmlFor 자동 연결)", async () => {
    const user = userEvent.setup();
    render(<WithField />);
    const input = screen.getByRole("checkbox") as HTMLInputElement;

    await user.click(screen.getByText("약관 동의"));
    expect(input.checked).toBe(true);
  });

  it("ErrorMessage가 aria-invalid·aria-describedby에 걸린다", () => {
    render(<WithField />);
    const input = screen.getByRole("checkbox");

    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe(
      screen.getByText("동의가 필요합니다.").id,
    );
  });

  it("Field 밖에서는 자체 id를 쓰고 invalid가 false다", () => {
    render(<Checkbox aria-label="단독" />);
    const input = screen.getByRole("checkbox");

    expect(input.id).toBeTruthy();
    expect(input.getAttribute("aria-invalid")).toBe("false");
  });
});

describe("Checkbox 바깥 label과 필수", () => {
  it("className·style·hidden은 보이는 label에 붙는다", () => {
    render(
      <Checkbox className="c" style={{ marginTop: 8 }} hidden>
        알림
      </Checkbox>,
    );
    const input = screen.getByRole("checkbox", { hidden: true });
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
        <Checkbox required={required} />
      </Field.Root>
    );
    const { rerender } = render(view());
    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: "동의" }).required).toBe(true);
    rerender(view(false));
    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: "동의" }).required).toBe(false);
  });

  it("id를 직접 줘도 서버 첫 렌더부터 Field.Label이 그 id를 가리킨다", () => {
    const html = document.createElement("div");
    html.innerHTML = renderToString(
      <Field.Root>
        <Field.Label>동의</Field.Label>
        <Checkbox id="agree" />
      </Field.Root>,
    );
    expect(html.querySelector("input")!.id).toBe("agree");
    expect(html.querySelector<HTMLLabelElement>(".dds-field__label")!.htmlFor).toBe("agree");
  });
});

describe("Checkbox ref", () => {
  it("고정된 ref 콜백은 다시 렌더해도 떼었다 붙이지 않는다", () => {
    const ref = vi.fn();
    const tree = (title: string) => <Checkbox ref={ref} aria-label="동의" title={title} />;
    const { rerender } = render(tree("a"));
    rerender(tree("b"));
    rerender(tree("c"));
    expect(ref).toHaveBeenCalledTimes(1);
  });
});

describe("Checkbox 부분 선택", () => {
  it("앱이 값을 쥐고 있으면 눌러도 앱이 준 표시로 남는다", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Checkbox indeterminate checked={false} onChange={() => {}}>전체</Checkbox>);
    const box = screen.getByRole<HTMLInputElement>("checkbox");
    await user.click(box);
    expect(box.indeterminate).toBe(true);
    rerender(<Checkbox indeterminate={false} checked onChange={() => {}}>전체</Checkbox>);
    expect(box.indeterminate).toBe(false);
  });

  it("앱이 값을 쥐지 않으면 브라우저가 하던 대로 풀린다", async () => {
    const user = userEvent.setup();
    render(<Checkbox indeterminate>전체</Checkbox>);
    const box = screen.getByRole<HTMLInputElement>("checkbox");
    await user.click(box);
    expect([box.indeterminate, box.checked]).toEqual([false, true]);
  });
});
