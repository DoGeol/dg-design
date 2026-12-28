import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";

import { Field } from "../field/Field";
import { RadioGroup } from "./RadioGroup";

function Basic(props: React.ComponentProps<typeof RadioGroup.Root>) {
  return (
    <RadioGroup.Root aria-label="배송 방법" {...props}>
      <RadioGroup.Item value="standard">일반배송</RadioGroup.Item>
      <RadioGroup.Item value="express">빠른배송</RadioGroup.Item>
      <RadioGroup.Item value="pickup">방문수령</RadioGroup.Item>
    </RadioGroup.Root>
  );
}

describe("RadioGroup", () => {
  it("클릭하면 해당 항목만 선택된다 (uncontrolled)", async () => {
    const user = userEvent.setup();
    render(<Basic defaultValue="standard" />);

    const standard = screen.getByRole("radio", { name: "일반배송" }) as HTMLInputElement;
    const express = screen.getByRole("radio", { name: "빠른배송" }) as HTMLInputElement;
    expect(standard.checked).toBe(true);

    await user.click(express);
    expect(express.checked).toBe(true);
    expect(standard.checked).toBe(false);
  });

  it("label 텍스트 클릭으로도 선택된다 (label 래핑 구조)", async () => {
    const user = userEvent.setup();
    render(<Basic />);

    await user.click(screen.getByText("방문수령"));
    expect((screen.getByRole("radio", { name: "방문수령" }) as HTMLInputElement).checked).toBe(
      true,
    );
  });

  it("세로 orientation: 위/아래 화살표로 이동+선택, 좌/우는 무시", async () => {
    const user = userEvent.setup();
    render(<Basic defaultValue="standard" orientation="vertical" />);

    const standard = screen.getByRole("radio", { name: "일반배송" }) as HTMLInputElement;
    const express = screen.getByRole("radio", { name: "빠른배송" }) as HTMLInputElement;

    standard.focus();
    await user.keyboard("{ArrowRight}");
    expect(standard.checked).toBe(true);

    await user.keyboard("{ArrowDown}");
    expect(express.checked).toBe(true);

    await user.keyboard("{ArrowUp}");
    expect(standard.checked).toBe(true);
  });

  it("가로 orientation: 좌/우 화살표로 이동+선택, 위/아래는 무시", async () => {
    const user = userEvent.setup();
    render(<Basic defaultValue="standard" orientation="horizontal" />);

    const standard = screen.getByRole("radio", { name: "일반배송" }) as HTMLInputElement;
    const express = screen.getByRole("radio", { name: "빠른배송" }) as HTMLInputElement;

    standard.focus();
    await user.keyboard("{ArrowDown}");
    expect(standard.checked).toBe(true);

    await user.keyboard("{ArrowRight}");
    expect(express.checked).toBe(true);

    await user.keyboard("{ArrowLeft}");
    expect(standard.checked).toBe(true);
  });

  it("disabled 항목은 화살표 이동에서 건너뛴다", async () => {
    const user = userEvent.setup();
    render(
      <RadioGroup.Root aria-label="플랜" defaultValue="a">
        <RadioGroup.Item value="a">A</RadioGroup.Item>
        <RadioGroup.Item value="b" disabled>
          B
        </RadioGroup.Item>
        <RadioGroup.Item value="c">C</RadioGroup.Item>
      </RadioGroup.Root>,
    );

    const a = screen.getByRole("radio", { name: "A" }) as HTMLInputElement;
    const c = screen.getByRole("radio", { name: "C" }) as HTMLInputElement;

    a.focus();
    await user.keyboard("{ArrowDown}");
    expect(c.checked).toBe(true);
  });

  it("disabled 항목은 클릭해도 선택되지 않는다", async () => {
    const user = userEvent.setup();
    render(
      <RadioGroup.Root aria-label="플랜">
        <RadioGroup.Item value="a">A</RadioGroup.Item>
        <RadioGroup.Item value="b" disabled>
          B
        </RadioGroup.Item>
      </RadioGroup.Root>,
    );

    const b = screen.getByRole("radio", { name: "B" }) as HTMLInputElement;
    await user.click(b);
    expect(b.checked).toBe(false);
  });

  it("Root disabled면 모든 항목이 비활성화된다", () => {
    render(<Basic disabled />);
    for (const radio of screen.getAllByRole("radio")) {
      expect((radio as HTMLInputElement).disabled).toBe(true);
    }
  });

  it("모든 항목이 같은 name을 공유한다 (자동 생성 name)", () => {
    render(<Basic />);
    const names = screen.getAllByRole("radio").map((el) => (el as HTMLInputElement).name);
    expect(new Set(names).size).toBe(1);
    expect(names[0]).toBeTruthy();
  });

  it("controlled: value·onValueChange로 상태를 소유할 수 있다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    function Controlled() {
      const [value, setValue] = React.useState("standard");
      return (
        <Basic
          value={value}
          onValueChange={(next) => {
            onValueChange(next);
            setValue(next);
          }}
        />
      );
    }

    render(<Controlled />);
    const express = screen.getByRole("radio", { name: "빠른배송" }) as HTMLInputElement;

    await user.click(express);
    expect(onValueChange).toHaveBeenCalledWith("express");
    expect(express.checked).toBe(true);
  });

  it("controlled: 값을 undefined로 되돌리면 선택이 해제된다", async () => {
    const user = userEvent.setup();

    function Controlled() {
      const [value, setValue] = React.useState<string | undefined>(undefined);
      return (
        <>
          <Basic value={value} onValueChange={setValue} />
          <button type="button" onClick={() => setValue(undefined)}>
            지우기
          </button>
        </>
      );
    }

    render(<Controlled />);
    const standard = screen.getByRole("radio", { name: "일반배송" }) as HTMLInputElement;

    await user.click(standard);
    expect(standard.checked).toBe(true);

    await user.click(screen.getByRole("button", { name: "지우기" }));
    expect(standard.checked).toBe(false);
  });
});

/** 모션 허용 여부만 본다 — 실제 프레임·좌표는 jsdom이 판정할 수 없어 브라우저 기능 테스트가 맡는다. */
describe("RadioGroup 선택 전환", () => {
  const group = () => screen.getByRole("radiogroup");
  const motionOn = () => group().hasAttribute("data-motion");

  it("최초 렌더에는 모션이 꺼져 있다", () => {
    render(<Basic defaultValue="standard" />);
    expect(motionOn()).toBe(false);
  });

  it("포인터 선택은 모션을 켜고 전환이 끝나면 꺼진다", async () => {
    const user = userEvent.setup();
    render(<Basic defaultValue="standard" />);

    await user.click(screen.getByText("빠른배송"));
    expect((screen.getByRole("radio", { name: "빠른배송" }) as HTMLInputElement).checked).toBe(
      true,
    );
    expect(motionOn()).toBe(true);

    // 전환 종료는 사용자 인터랙션이 아니라 브라우저 생명주기 이벤트라 user-event에 대응이 없다.
    fireEvent.transitionEnd(group());
    expect(motionOn()).toBe(false);
  });

  it("Safari처럼 label이 넘긴 input 클릭의 detail이 0이어도 모션을 켠다", async () => {
    const zero = (event: MouseEvent) =>
      event.target instanceof HTMLInputElement && event.detail > 0 && Object.defineProperty(event, "detail", { value: 0 });
    document.addEventListener("click", zero, true);
    const user = userEvent.setup();
    render(<Basic defaultValue="standard" />);

    await user.click(screen.getByText("빠른배송"));
    expect(motionOn()).toBe(true);
    document.removeEventListener("click", zero, true);
  });

  it("키보드 화살표 선택은 모션을 켜지 않고 남아 있던 모션도 끈다", async () => {
    const user = userEvent.setup();
    render(<Basic defaultValue="standard" />);

    await user.click(screen.getByText("빠른배송"));
    expect(motionOn()).toBe(true);

    // 전환이 끝나기 전에 키보드로 개입 — 선택은 바뀌고 모션 허용은 사라진다.
    (screen.getByRole("radio", { name: "빠른배송" }) as HTMLInputElement).focus();
    await user.keyboard("{ArrowDown}");
    expect((screen.getByRole("radio", { name: "방문수령" }) as HTMLInputElement).checked).toBe(
      true,
    );
    expect(motionOn()).toBe(false);
  });

  it("외부 값 변경은 모션을 켜지 않는다", async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [value, setValue] = React.useState("standard");
      return (
        <>
          <Basic value={value} onValueChange={setValue} />
          <button type="button" onClick={() => setValue("pickup")}>
            프로그램 선택
          </button>
        </>
      );
    }
    render(<Controlled />);

    await user.click(screen.getByRole("button", { name: "프로그램 선택" }));
    expect((screen.getByRole("radio", { name: "방문수령" }) as HTMLInputElement).checked).toBe(
      true,
    );
    expect(motionOn()).toBe(false);
  });

  it('motion="none"이면 포인터 선택에도 모션을 켜지 않고 DOM에 새지 않는다', async () => {
    const user = userEvent.setup();
    render(<Basic defaultValue="standard" motion="none" />);

    await user.click(screen.getByText("빠른배송"));
    expect((screen.getByRole("radio", { name: "빠른배송" }) as HTMLInputElement).checked).toBe(
      true,
    );
    expect(motionOn()).toBe(false);
    expect(group().hasAttribute("motion")).toBe(false);
  });

  it("사용자 onClick·onTransitionEnd 핸들러를 보존한다", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const onTransitionEnd = vi.fn();
    render(<Basic defaultValue="standard" onClick={onClick} onTransitionEnd={onTransitionEnd} />);

    await user.click(screen.getByText("빠른배송"));
    expect(onClick).toHaveBeenCalled();

    fireEvent.transitionEnd(group());
    expect(onTransitionEnd).toHaveBeenCalledTimes(1);
  });

  it("항목이 사라져도 등록 해제만 하고 터지지 않는다", () => {
    function Dynamic({ extra }: { extra: boolean }) {
      return (
        <RadioGroup.Root variant="segmented" aria-label="필터" defaultValue="all">
          <RadioGroup.Item value="all">전체</RadioGroup.Item>
          {extra ? <RadioGroup.Item value="mine">내 것</RadioGroup.Item> : null}
        </RadioGroup.Root>
      );
    }
    const { rerender } = render(<Dynamic extra />);
    expect(screen.getAllByRole("radio")).toHaveLength(2);

    rerender(<Dynamic extra={false} />);
    expect(screen.getAllByRole("radio")).toHaveLength(1);
  });
});

describe("RadioGroup Field 연동", () => {
  // Field.Label의 htmlFor·aria는 개별 radio가 아니라 그룹이 받는다 (RadioGroup.tsx 주석 참고).
  function WithField() {
    return (
      <Field.Root>
        <Field.Label>배송 방법</Field.Label>
        <RadioGroup.Root>
          <RadioGroup.Item value="standard">일반배송</RadioGroup.Item>
          <RadioGroup.Item value="express">빠른배송</RadioGroup.Item>
        </RadioGroup.Root>
        <Field.ErrorMessage>하나를 골라주세요.</Field.ErrorMessage>
      </Field.Root>
    );
  }

  it("그룹 id가 Field.Label의 htmlFor와 맞는다", () => {
    render(<WithField />);
    expect(screen.getByText("배송 방법").getAttribute("for")).toBe(
      screen.getByRole("radiogroup").id,
    );
  });

  it("ErrorMessage가 그룹의 aria-invalid·aria-describedby에 걸린다", () => {
    render(<WithField />);
    const group = screen.getByRole("radiogroup");

    expect(group.getAttribute("aria-invalid")).toBe("true");
    expect(group.getAttribute("aria-describedby")).toBe(
      screen.getByText("하나를 골라주세요.").id,
    );
  });

  it("Field.Label이 그룹의 접근 이름이 된다", () => {
    // `<label for>`는 labelable 요소만 연결하므로 div인 그룹에는 안 걸린다 —
    // aria-labelledby로 참조해야 스크린리더가 이름을 읽는다.
    render(<WithField />);
    expect(screen.getByRole("radiogroup", { name: "배송 방법" })).toBeTruthy();
  });

  it("직접 준 aria-labelledby가 Field.Label보다 우선한다", () => {
    render(
      <Field.Root>
        <Field.Label>배송 방법</Field.Label>
        <span id="custom-label">직접 지정</span>
        <RadioGroup.Root aria-labelledby="custom-label">
          <RadioGroup.Item value="standard">일반배송</RadioGroup.Item>
        </RadioGroup.Root>
      </Field.Root>,
    );
    expect(screen.getByRole("radiogroup", { name: "직접 지정" })).toBeTruthy();
  });

  it("Field 밖에서는 자체 id를 쓰고 invalid가 false다", () => {
    render(<Basic />);
    const group = screen.getByRole("radiogroup");

    expect(group.id).toBeTruthy();
    expect(group.getAttribute("aria-invalid")).toBe("false");
  });
});

describe("RadioGroup 필수", () => {
  const view = (rootProps?: Partial<React.ComponentProps<typeof RadioGroup.Root>>) => (
    <Field.Root required>
      <Field.Label>배송 방법</Field.Label>
      <Basic aria-label={undefined} {...rootProps} />
    </Field.Root>
  );

  it("Field.Root의 required가 그룹과 각 radio에 걸린다", () => {
    render(view());
    const group = screen.getByRole("radiogroup", { name: "배송 방법" });
    expect(group.getAttribute("aria-required")).toBe("true");
    for (const radio of screen.getAllByRole<HTMLInputElement>("radio")) expect(radio.required).toBe(true);
  });

  it("Field 밖에서는 필수가 아니고 직접 준 aria-required는 그대로 남는다", () => {
    const { rerender } = render(<Basic />);
    expect(screen.getByRole("radiogroup").getAttribute("aria-required")).toBeNull();
    expect(screen.getAllByRole<HTMLInputElement>("radio")[0]!.required).toBe(false);
    rerender(<Basic aria-required />);
    expect(screen.getByRole("radiogroup").getAttribute("aria-required")).toBe("true");
  });

  it("id를 직접 줘도 Field.Label이 그 id를 가리킨다", () => {
    render(view({ id: "shipping" }));
    expect(screen.getByRole("radiogroup", { name: "배송 방법" }).id).toBe("shipping");
    expect(screen.getByText("배송 방법").getAttribute("for")).toBe("shipping");
  });
});

describe("RadioGroup.Item", () => {
  it("className·style·hidden은 보이는 label에 붙는다", () => {
    render(
      <RadioGroup.Root aria-label="배송 방법">
        <RadioGroup.Item value="a" className="c" style={{ marginTop: 8 }} hidden>
          A
        </RadioGroup.Item>
      </RadioGroup.Root>,
    );
    const input = screen.getByRole("radio", { hidden: true });
    const label = input.closest("label")!;
    expect(label.classList.contains("c")).toBe(true);
    expect(label.style.marginTop).toBe("8px");
    expect(label.hidden).toBe(true);
    expect(input.getAttribute("style")).toBeNull();
  });

  it("그룹 안 텍스트 입력에서는 방향키로 커서를 옮길 수 있다", async () => {
    const user = userEvent.setup();
    render(
      <RadioGroup.Root aria-label="사유">
        <RadioGroup.Item value="etc">기타</RadioGroup.Item>
        <input aria-label="직접 입력" />
      </RadioGroup.Root>,
    );
    const input = screen.getByRole<HTMLInputElement>("textbox", { name: "직접 입력" });
    await user.type(input, "abc{ArrowLeft}{ArrowLeft}X");
    expect(input.value).toBe("aXbc");
  });
});

describe("RadioGroup segmented variant", () => {
  function Segmented(props: Partial<React.ComponentProps<typeof RadioGroup.Root>>) {
    return (
      <RadioGroup.Root variant="segmented" aria-label="테마 선택" defaultValue="light" {...props}>
        <RadioGroup.Item value="light">라이트</RadioGroup.Item>
        <RadioGroup.Item value="dark">다크</RadioGroup.Item>
        <RadioGroup.Item value="system">시스템</RadioGroup.Item>
      </RadioGroup.Root>
    );
  }

  it("variant='segmented'면 세그먼트 클래스와 size_medium 기본 클래스를 갖는다", () => {
    render(<Segmented />);
    const group = screen.getByRole("radiogroup");

    expect(group.classList.contains("dds-radio-group--variant_segmented")).toBe(true);
    expect(group.classList.contains("dds-radio-group--size_medium")).toBe(true);
  });

  it("size xsmall·small·large에 대응하는 클래스를 갖는다", () => {
    const { rerender } = render(<Segmented size="small" />);
    const group = screen.getByRole("radiogroup");
    expect(group.classList.contains("dds-radio-group--size_small")).toBe(true);

    rerender(<Segmented size="large" />);
    expect(group.classList.contains("dds-radio-group--size_large")).toBe(true);

    rerender(<Segmented size="xsmall" />);
    expect(group.classList.contains("dds-radio-group--size_xsmall")).toBe(true);
  });

  it("default variant는 size prop을 무시하여 size 클래스가 붙지 않는다", () => {
    render(<RadioGroup.Root aria-label="테마" size="small" />);
    const group = screen.getByRole("radiogroup");
    expect(group.classList.contains("dds-radio-group--size_small")).toBe(false);
    expect(group.classList.contains("dds-radio-group--size_medium")).toBe(false);
  });

  it("segmented는 orientation='vertical'을 전달해도 horizontal로 강제된다", async () => {
    const user = userEvent.setup();
    render(<Segmented orientation="vertical" defaultValue="light" />);
    const group = screen.getByRole("radiogroup");

    expect(group.getAttribute("aria-orientation")).toBe("horizontal");
    expect(group.classList.contains("dds-radio-group--orientation_horizontal")).toBe(true);

    const light = screen.getByRole("radio", { name: "라이트" }) as HTMLInputElement;
    const dark = screen.getByRole("radio", { name: "다크" }) as HTMLInputElement;

    light.focus();
    // vertical 키(ArrowDown)는 무시됨
    await user.keyboard("{ArrowDown}");
    expect(light.checked).toBe(true);

    // horizontal 키(ArrowRight)로 이동+선택
    await user.keyboard("{ArrowRight}");
    expect(dark.checked).toBe(true);
  });

  it("선택 배경 요소를 렌더하고, 측정 전에는 항목 배경 fallback을 유지한다", () => {
    render(<Segmented />);
    const group = screen.getByRole("radiogroup");

    const indicator = group.querySelector(".dds-radio-group__indicator");
    expect(indicator).not.toBeNull();
    expect(indicator?.getAttribute("aria-hidden")).toBe("true");
    // jsdom은 레이아웃이 없어 rect가 0이다 — 자리를 못 잡았으니 fallback 표시가 남아야 한다.
    expect(group.hasAttribute("data-indicator")).toBe(false);
  });

  it("선택된 항목이 hidden이면 선택 배경을 감추고, 다시 보이면 되살린다", () => {
    // jsdom은 레이아웃이 없어 모든 rect가 0이다 — 배경이 자리를 잡도록 크기만 대신 준다.
    const rect = vi
      .spyOn(Element.prototype, "getBoundingClientRect")
      .mockReturnValue({ left: 0, top: 0, width: 60, height: 32 } as DOMRect);
    const tree = (value: string, hidden: boolean) => (
      <RadioGroup.Root variant="segmented" aria-label="테마 선택" value={value}>
        <RadioGroup.Item value="light">라이트</RadioGroup.Item>
        <RadioGroup.Item value="dark" hidden={hidden}>
          다크
        </RadioGroup.Item>
      </RadioGroup.Root>
    );
    const { container, rerender } = render(tree("dark", false));
    const indicator = container.querySelector<HTMLElement>(".dds-radio-group__indicator")!;
    const steps = [
      ["dark", true, "0"],
      ["dark", false, "1"],
      ["light", true, "1"],
      ["dark", true, "0"],
    ] as const;
    expect(indicator.style.opacity).toBe("1");
    for (const [value, hidden, opacity] of steps) {
      rerender(tree(value, hidden));
      expect(indicator.style.opacity).toBe(opacity);
    }
    rect.mockRestore();
  });

  it("default variant에는 선택 배경 요소가 없다", () => {
    render(<Basic defaultValue="standard" />);
    expect(
      screen.getByRole("radiogroup").querySelector(".dds-radio-group__indicator"),
    ).toBeNull();
  });

  it("클릭으로 선택을 이동하고 data-state를 갱신한다", async () => {
    const user = userEvent.setup();
    render(<Segmented defaultValue="light" />);

    const dark = screen.getByRole("radio", { name: "다크" }) as HTMLInputElement;
    const darkLabel = dark.closest("label");
    const light = screen.getByRole("radio", { name: "라이트" }) as HTMLInputElement;
    const lightLabel = light.closest("label");

    expect(lightLabel?.getAttribute("data-state")).toBe("checked");
    expect(darkLabel?.getAttribute("data-state")).toBe("unchecked");

    await user.click(dark);
    expect(dark.checked).toBe(true);
    expect(darkLabel?.getAttribute("data-state")).toBe("checked");
    expect(lightLabel?.getAttribute("data-state")).toBe("unchecked");
  });

  it("form reset 후 uncontrolled 선택이 defaultValue로 돌아가고 다시 렌더해도 유지된다", async () => {
    const user = userEvent.setup();
    const tree = (n: number) => (
      <form data-n={n}>
        <Basic defaultValue="standard" />
        <button type="reset">초기화</button>
      </form>
    );
    const { rerender } = render(tree(1));
    const standard = screen.getByRole("radio", { name: "일반배송" }) as HTMLInputElement;
    const express = screen.getByRole("radio", { name: "빠른배송" }) as HTMLInputElement;

    await user.click(express);
    await user.click(screen.getByRole("button", { name: "초기화" }));
    expect(standard.checked).toBe(true);
    expect(standard.closest("label")?.getAttribute("data-state")).toBe("checked");
    expect(express.closest("label")?.getAttribute("data-state")).toBe("unchecked");

    rerender(tree(2));
    expect(standard.checked).toBe(true);
    expect(express.checked).toBe(false);
  });

  it("reset과 함께 defaultValue가 바뀌면 새 값으로 돌아간다 — React 19 form action이 저장한 값을 잃지 않는다", async () => {
    const tree = (saved: string) => (
      <form data-testid="form">
        <Basic defaultValue={saved} />
      </form>
    );
    const { rerender } = render(tree("standard"));
    screen.getByTestId<HTMLFormElement>("form").reset();
    rerender(tree("express"));
    await waitFor(() => expect(screen.getByRole<HTMLInputElement>("radio", { name: "빠른배송" }).checked).toBe(true));
  });
});
