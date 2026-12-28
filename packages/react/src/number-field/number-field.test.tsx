import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { flushSync } from "react-dom";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Dialog } from "../dialog/Dialog";
import { Field } from "../field/Field";
import { NumberField, type NumberFieldProps } from "./NumberField";

const box = () => screen.getByRole("textbox") as HTMLInputElement;
const alertText = () => screen.queryByRole("alert")?.textContent;
const notice = () => screen.getByRole("status").textContent;
const tick = () => act(() => new Promise((resolve) => setTimeout(resolve, 5)));

function Controlled({ initial = 5, onValueChange, ...props }: NumberFieldProps & { initial?: number | null }) {
  const [value, setValue] = React.useState<number | null>(initial);
  return (
    <Field.Root>
      <Field.Label>너비</Field.Label>
      <NumberField
        {...props}
        value={value}
        onValueChange={(next) => {
          onValueChange?.(next);
          setValue(next);
        }}
      />
      <Field.Description>1~12</Field.Description>
      <button onClick={() => setValue(9)}>밖에서 9</button>
    </Field.Root>
  );
}

/** 칸을 비우고 친 뒤 Enter. */
async function enter(text: string) {
  const user = userEvent.setup();
  await user.clear(box());
  if (text) await user.type(box(), text);
  await user.keyboard("{Enter}");
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("확정", () => {
  it("치는 동안 알리지 않고 blur·Enter에서 한 번 알린다", async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(<Controlled onValueChange={spy} />);
    await user.clear(box());
    await user.type(box(), "12");
    expect(spy).not.toHaveBeenCalled();
    await user.tab();
    expect(spy.mock.calls).toEqual([[12]]);
    await enter("7");
    await user.tab();
    expect(spy.mock.calls).toEqual([[12], [7]]);
    await user.clear(box());
    await user.tab();
    expect(spy).toHaveBeenLastCalledWith(null);
    expect(alertText()).toBeUndefined();
  });

  it("앱이 Enter나 onValueChange 안에서 blur()를 불러도 한 번만 알린다", async () => {
    const spy = vi.fn();
    const { unmount } = render(
      <Controlled onValueChange={spy} onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()} />,
    );
    await enter("7");
    expect(spy.mock.calls).toEqual([[7]]);
    expect(box().value).toBe("7");
    unmount();
    spy.mockClear();
    render(
      <Controlled
        onValueChange={(next) => {
          spy(next);
          box().blur();
        }}
      />,
    );
    await enter("8");
    expect(spy.mock.calls).toEqual([[8]]);
  });

  it("blur()로 확정한 처리기가 값을 바꾸고 포커스를 옮겨도 앱의 값이 남는다", async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    function Editor() {
      const [value, setValue] = React.useState<number | null>(5);
      return (
        <div
          onKeyDown={(event) => {
            if (event.key !== "Delete") return;
            box().blur();
            box().focus();
            setValue(0);
            box().blur();
          }}
        >
          <NumberField
            aria-label="n"
            value={value}
            onValueChange={(next) => {
              spy(next);
              setValue(next);
            }}
          />
        </div>
      );
    }
    render(<Editor />);
    await user.clear(box());
    await user.type(box(), "42{Delete}");
    expect(spy.mock.calls).toEqual([[42]]);
    expect(box().value).toBe("0");
  });

  it("비제어: defaultValue에서 시작해 스스로 값을 갖는다", async () => {
    const spy = vi.fn();
    render(<NumberField aria-label="n" defaultValue={5} max={12} onValueChange={spy} />);
    await enter("99");
    expect(box().value).toBe("12");
    expect(spy.mock.calls).toEqual([[12]]);
  });

  it.each([
    ["max보다 큰 수", "500000", "50,000", 50000],
    ["min보다 작은 수", "-3", "1", 1],
    ["소수 자릿수를 넘긴 수", "12.5", "13", 13],
    ["안전한 정수를 넘는 수", "99999999999999999999", "50,000", 50000],
  ])("%s는 가까운 값으로 고쳐 알리고 낭독한다", async (_, text, shown, value) => {
    const spy = vi.fn();
    render(<Controlled onValueChange={spy} min={1} max={50000} />);
    await enter(text);
    expect(spy.mock.calls).toEqual([[value]]);
    expect(box().value).toBe(shown);
    expect(notice()).toBe(`고친 값 ${shown}`);
    expect(alertText()).toBeUndefined();
    expect(box().validity.valid).toBe(true);
  });

  it("고친 값이 이전 값과 같으면 글자만 돌아가고, 다시 쳐도 다시 낭독한다", async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(<Controlled onValueChange={spy} initial={50000} max={50000} />);
    for (let i = 0; i < 2; i++) {
      await user.type(box(), "0");
      expect(notice()).toBe("");
      await user.keyboard("{Enter}");
      expect(box().value).toBe("50,000");
      expect(notice()).toBe("고친 값 50,000");
    }
    expect(spy).not.toHaveBeenCalled();
  });

  it("그대로 확정한 수는 낭독하지 않는다", async () => {
    render(<Controlled max={50} />);
    await enter("7");
    expect(notice()).toBe("");
  });

  it("step보다 잘게 준 max에서도 고친 값과 화면이 같고 max를 넘지 않는다", async () => {
    const spy = vi.fn();
    render(<Controlled onValueChange={spy} max={10.7} />);
    await enter("500");
    expect(spy.mock.calls).toEqual([[10]]);
    expect(box().value).toBe("10");
  });

  it("손대지 않은 값은 범위를 벗어나도 고치지 않는다", async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    const { rerender } = render(<NumberField aria-label="n" value={99} max={100} onValueChange={spy} />);
    rerender(<NumberField aria-label="n" value={99} max={12} onValueChange={spy} />);
    await user.click(box());
    await user.keyboard("{Enter}");
    await user.tab();
    expect(box().value).toBe("99");
    expect(spy).not.toHaveBeenCalled();
    // 치는 사이 바뀐 범위는 확정할 때 쓴다.
    await user.type(box(), "0");
    rerender(<NumberField aria-label="n" value={99} max={500} onValueChange={spy} />);
    await user.tab();
    expect(spy.mock.calls).toEqual([[500]]);
  });

  it("표시보다 정밀한 값은 보이는 대로 다시 쳐도 그대로고, 범위를 넘겨 고친 값은 알린다", async () => {
    const spy = vi.fn();
    render(<NumberField aria-label="n" value={12.4} max={12} onValueChange={spy} />);
    expect(box().value).toBe("12");
    await enter("12");
    await enter("12.0");
    expect(spy).not.toHaveBeenCalled();
    await enter("500");
    expect(spy.mock.calls).toEqual([[12]]);
  });

  it("부모가 거절하면 부모의 값을 보이고 고친 값을 낭독하지 않는다", async () => {
    const spy = vi.fn();
    render(<NumberField aria-label="n" value={5} max={50} onValueChange={spy} />);
    await enter("99");
    expect(spy.mock.calls).toEqual([[50]]);
    expect(box().value).toBe("5");
    expect(notice()).toBe("");
  });

  it("부모가 늦게 바꾸면 그때 고친 값을 보이고 낭독한다", async () => {
    let apply = () => {};
    function Late() {
      const [value, setValue] = React.useState<number | null>(5);
      return <NumberField aria-label="n" value={value} max={50} onValueChange={(next) => (apply = () => setValue(next))} />;
    }
    render(<Late />);
    await enter("99");
    expect(box().value).toBe("5");
    act(() => apply());
    expect(box().value).toBe("50");
    expect(notice()).toBe("고친 값 50");
  });

  it("다른 창으로 가면 확정하지 않는다", async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(<Controlled onValueChange={spy} />);
    await user.type(box(), "1");
    // 창이 바뀔 때는 activeElement가 그대로인 채 blur만 온다. user-event로는 만들 수 없다.
    fireEvent.blur(box());
    expect(spy).not.toHaveBeenCalled();
    expect(box().value).toBe("51");
  });
});

describe("쉼표", () => {
  it("치는 도중과 포커스할 때 글자를 바꾸지 않고, 확정하면 쉼표를 넣는다", async () => {
    const user = userEvent.setup();
    render(<Controlled initial={1234} />);
    expect(box().value).toBe("1,234");
    await user.click(box());
    expect(box().value).toBe("1,234");
    await user.keyboard("567");
    expect(box().value).toBe("1,234567");
    await user.tab();
    expect(box().value).toBe("1,234,567");
  });

  it("grouping={false}면 쉼표 없이 보이고, 쉼표가 든 글자는 그대로 읽는다", async () => {
    const spy = vi.fn();
    render(<Controlled initial={2026} grouping={false} onValueChange={spy} />);
    expect(box().value).toBe("2026");
    await enter("2,027");
    expect(spy.mock.calls).toEqual([[2027]]);
    expect(box().value).toBe("2027");
  });

  it("커서를 가운데 두고 고쳐도 커서가 튀지 않는다", async () => {
    const user = userEvent.setup();
    render(<Controlled initial={1234567} />);
    await user.type(box(), "0", { initialSelectionStart: 3, initialSelectionEnd: 3 });
    expect(box().value).toBe("1,2034,567");
    expect(box().selectionStart).toBe(4);
  });
});

describe("오류", () => {
  it("읽을 수 없는 글자는 남기고 설명과 함께 이으며, 고치기 시작하면 지운다", async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(<Controlled onValueChange={spy} />);
    for (const text of ["3만", "1e1", "-", "12,000원"]) {
      await enter(text);
      expect(alertText()).toBe("숫자로 입력하세요.");
      expect(box().value).toBe(text);
    }
    expect(spy).not.toHaveBeenCalled();
    expect(box().getAttribute("aria-invalid")).toBe("true");
    const ids = box().getAttribute("aria-describedby")!.split(" ");
    expect(ids.map((id) => document.getElementById(id)!.textContent)).toEqual(["1~12", "숫자로 입력하세요."]);
    expect(box().validity.customError).toBe(true);
    await user.type(box(), "{Backspace}");
    expect(alertText()).toBeUndefined();
    expect(box().validity.valid).toBe(true);
    expect(box().getAttribute("aria-invalid")).toBe("false");
  });

  it("messages로 준 문구만 바뀐다", async () => {
    const { rerender } = render(<NumberField aria-label="금액" required max={10} messages={{ invalid: "숫자로 입력하십시오.", corrected: (value) => `${value}로 고쳤습니다.` }} />);
    await enter("3만");
    expect(alertText()).toBe("숫자로 입력하십시오.");
    await enter("99");
    expect(screen.getByRole("status").textContent).toBe("10로 고쳤습니다.");
    await enter("");
    expect(alertText()).toBe("값을 입력하세요.");
    rerender(<NumberField aria-label="금액" required max={10} messages={{ required: "금액을 입력하십시오.", invalid: undefined }} />);
    await enter("3만");
    expect(alertText()).toBe("숫자로 입력하세요.");
    await enter("");
    expect(alertText()).toBe("금액을 입력하십시오.");
  });

  it("Field.Root required를 따라 비우면 오류다", async () => {
    const spy = vi.fn();
    render(
      <Field.Root required>
        <Field.Label>금액</Field.Label>
        <NumberField value={5} onValueChange={spy} />
      </Field.Root>,
    );
    await enter("");
    expect(alertText()).toBe("값을 입력하세요.");
    expect(box().value).toBe("");
    expect(spy).not.toHaveBeenCalled();
  });

  it("자기 오류가 있는 동안 같은 Field.Root의 앱 오류는 보이지도 읽히지도 않고, 풀리면 돌아온다", async () => {
    const user = userEvent.setup();
    render(
      <Field.Root>
        <Field.Label>환불 금액</Field.Label>
        <NumberField defaultValue={500000} />
        <Field.Description>최대 39,000원</Field.Description>
        <Field.ErrorMessage>금액을 줄여 주세요.</Field.ErrorMessage>
      </Field.Root>,
    );
    const seen = () => screen.queryAllByRole("alert").map((alert) => alert.textContent);
    const described = () =>
      box().getAttribute("aria-describedby")!.split(" ").map((id) => document.getElementById(id)?.textContent);
    expect(described()).toEqual(["최대 39,000원", "금액을 줄여 주세요."]);
    await enter("3만");
    expect(seen()).toEqual(["숫자로 입력하세요."]);
    expect(described()).toEqual(["최대 39,000원", "숫자로 입력하세요."]);
    await user.keyboard("{Escape}");
    expect(seen()).toEqual(["금액을 줄여 주세요."]);
    expect(described()).toEqual(["최대 39,000원", "금액을 줄여 주세요."]);
    expect(box().getAttribute("aria-invalid")).toBe("true");
  });

  it("한 Field.Root에 두 칸이면 둘 다 풀려야 앱 오류가 돌아오고, Field.Set의 오류는 가리지 않는다", async () => {
    const user = userEvent.setup();
    const fields = (
      <>
        <NumberField aria-label="너비" defaultValue={1} />
        <NumberField aria-label="높이" defaultValue={2} />
        <Field.ErrorMessage>너비가 높이보다 커야 합니다.</Field.ErrorMessage>
      </>
    );
    const seen = () => screen.queryAllByRole("alert").map((alert) => alert.textContent);
    const [own, app] = ["숫자로 입력하세요.", "너비가 높이보다 커야 합니다."];
    const { unmount } = render(<Field.Root>{fields}</Field.Root>);
    const [width, height] = screen.getAllByRole("textbox");
    await user.type(width!, "x{Tab}");
    await user.type(height!, "x{Enter}");
    expect(seen()).toEqual([own, own]);
    await user.keyboard("{Escape}");
    expect(seen()).toEqual([own]);
    expect(height!.getAttribute("aria-invalid")).toBe("true");
    await user.type(width!, "{Escape}");
    expect(seen()).toEqual([app]);
    unmount();

    render(<Field.Set>{fields}</Field.Set>);
    await user.type(screen.getAllByRole("textbox")[0]!, "x{Enter}");
    expect(seen()).toEqual([own, app]);
  });

  it("처음부터 빈 필수 칸은 문구도 customError도 없고 validity.valid로 찾는다", async () => {
    const user = userEvent.setup();
    render(<NumberField aria-label="n" required />);
    await user.type(box(), "5{Backspace}{Tab}");
    expect(alertText()).toBeUndefined();
    expect(box().validity.customError).toBe(false);
    expect(box().validity.valid).toBe(false);
  });

  it("밖에서 값이 바뀌거나 key가 바뀌면 초안과 오류를 버린다", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Controlled />);
    await user.type(box(), "x");
    await user.click(screen.getByText("밖에서 9"));
    expect(box().value).toBe("9");
    expect(alertText()).toBeUndefined();
    expect(box().validity.valid).toBe(true);
    unmount();

    const { rerender } = render(<NumberField key="a" aria-label="n" value={3} />);
    await user.type(box(), "9");
    rerender(<NumberField key="b" aria-label="n" value={3} />);
    expect(box().value).toBe("3");
  });

  it("누른 버튼이 값을 비워도 브라우저의 required 문구가 오류로 뜨지 않는다", async () => {
    const user = userEvent.setup();
    function Clearable() {
      const [value, setValue] = React.useState<number | null>(5);
      return (
        <>
          <NumberField aria-label="n" required value={value} onValueChange={setValue} />
          <button onClick={() => setValue(null)}>지우기</button>
        </>
      );
    }
    render(<Clearable />);
    await user.type(box(), "z");
    const button = screen.getByText("지우기");
    // jsdom은 :active를 만들지 않는다.
    const real = document.querySelector.bind(document);
    vi.spyOn(document, "querySelector").mockImplementation((selector: string) =>
      selector === ":active" ? button : real(selector),
    );
    await user.click(button);
    await tick();
    expect(box().value).toBe("");
    expect(alertText()).toBeUndefined();
  });
});

describe("키보드", () => {
  it("화살표는 초안만 바꾸고 한계에서 멈추며 소수 오차가 없다", async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(<Controlled onValueChange={spy} step={0.1} min={-1} max={0.4} initial={0.1} />);
    await user.click(box());
    await user.keyboard("{ArrowUp}{ArrowUp}");
    expect(box().value).toBe("0.3");
    expect(notice()).toBe("0.3");
    await user.keyboard("{ArrowUp}{ArrowUp}{ArrowUp}");
    expect(box().value).toBe("0.4");
    expect(spy).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    expect(spy.mock.calls).toEqual([[0.4]]);
    await user.keyboard("{ArrowDown}{Escape}");
    expect(box().value).toBe("0.4");
    expect(notice()).toBe("");
  });

  it("빈 칸은 0에서 시작하고, 읽을 수 없는 글자·readOnly·수식키에서는 아무 일도 없다", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Controlled initial={null} />);
    await user.click(box());
    await user.keyboard("{ArrowUp}");
    expect(box().value).toBe("1");
    await user.keyboard("x{ArrowUp}");
    expect(box().value).toBe("1x");
    await user.keyboard("{Escape}{Shift>}{ArrowUp}{/Shift}");
    expect(box().value).toBe("");
    unmount();
    render(<Controlled readOnly />);
    await user.click(box());
    await user.keyboard("{ArrowUp}");
    expect(box().value).toBe("5");
  });

  it("조합 중 Enter·Escape·화살표는 무시한다", async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(<Controlled onValueChange={spy} />);
    await user.type(box(), "1");
    // user-event는 조합 이벤트를 만들지 못한다.
    fireEvent.keyDown(box(), { key: "Enter", isComposing: true });
    for (const key of ["Enter", "Escape", "ArrowUp"]) fireEvent.keyDown(box(), { key, keyCode: 229 });
    expect(spy).not.toHaveBeenCalled();
    expect(box().value).toBe("51");
  });

  it("Dialog: 초안이 있으면 첫 Escape는 되돌리고 다음 Escape가 닫는다", async () => {
    const user = userEvent.setup();
    render(
      <Dialog.Root defaultOpen>
        <Dialog.Overlay />
        <Dialog.Content>
          <Dialog.Title>환불</Dialog.Title>
          <Controlled />
        </Dialog.Content>
      </Dialog.Root>,
    );
    await user.type(box(), "x{Enter}");
    expect(alertText()).toBe("숫자로 입력하세요.");
    // 올렸다 내려 값으로 돌아온 것은 초안이 아니다.
    await user.keyboard("{Escape}{ArrowDown}{ArrowUp}");
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(box().value).toBe("5");
    expect(alertText()).toBeUndefined();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("폼", () => {
  function Form({ onSubmit, noValidate = true }: { onSubmit: (seen: unknown[]) => void; noValidate?: boolean }) {
    const [value, setValue] = React.useState<number | null>(1000);
    return (
      <form
        id="refund"
        data-testid="form"
        noValidate={noValidate}
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit([value, new FormData(event.currentTarget).get("amount")]);
        }}
      >
        <NumberField aria-label="금액" required name="amount" min={1} max={50000} value={value} onValueChange={setValue} />
        <NumberField aria-label="수량" name="count" defaultValue={3} />
        <button>저장</button>
        <button type="reset">되돌리기</button>
      </form>
    );
  }

  it("Enter와 저장 버튼 모두 고친 값을 쉼표 없이 싣는다", async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(<Form onSubmit={spy} />);
    const amount = screen.getByLabelText("금액");
    await user.type(amount, "5{Enter}");
    expect(spy).toHaveBeenLastCalledWith([10005, "10005"]);
    await user.type(amount, "00{Enter}");
    expect(spy).toHaveBeenLastCalledWith([50000, "50000"]);
    await user.clear(amount);
    await user.type(amount, "-1");
    await user.click(screen.getByText("저장"));
    expect(spy).toHaveBeenLastCalledWith([1, "1"]);
    expect(spy).toHaveBeenCalledTimes(3);
  });

  it("읽지 못한 글자가 있으면 noValidate 폼도 Enter로, 검증하는 폼은 버튼으로도 제출하지 않는다", async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    const { rerender } = render(<Form onSubmit={spy} />);
    await user.type(screen.getByLabelText("금액"), "만{Enter}");
    rerender(
      <>
        <Form onSubmit={spy} noValidate={false} />
        <button form="refund">밖의 저장</button>
      </>,
    );
    await user.click(screen.getByText("저장"));
    await user.click(screen.getByText("밖의 저장"));
    act(() => (screen.getByTestId("form") as HTMLFormElement).requestSubmit());
    expect(spy).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText("금액"), "{Backspace}");
    await user.click(screen.getByText("밖의 저장"));
    expect(spy.mock.calls).toEqual([[[1000, "1000"]]]);
  });

  it("reset은 초안과 오류를 버리고 비제어 값은 defaultValue로 돌린다", async () => {
    const user = userEvent.setup();
    render(<Form onSubmit={vi.fn()} />);
    const amount = screen.getByLabelText("금액") as HTMLInputElement;
    const count = screen.getByLabelText("수량") as HTMLInputElement;
    await user.type(count, "8{Tab}");
    expect(count.value).toBe("38");
    await user.type(amount, "x{Enter}");
    await user.click(screen.getByText("되돌리기"));
    await tick();
    expect(amount.value).toBe("1,000");
    expect(alertText()).toBeUndefined();
    expect(count.value).toBe("3");
    expect(new FormData(screen.getByTestId("form") as HTMLFormElement).get("count")).toBe("3");
  });

  it("비었으면 빈 글자, disabled면 싣지 않는다", () => {
    render(
      <form data-testid="form">
        <NumberField aria-label="a" name="a" />
        <NumberField aria-label="b" name="b" defaultValue={1} disabled />
      </form>,
    );
    expect([...new FormData(screen.getByTestId("form") as HTMLFormElement)]).toEqual([["a", ""]]);
  });
});

describe("확정 전에 단축키를 누를 때", () => {
  it.each(["화면", "Dialog"])("%s: blur()하면 새 값이 확정되고, 읽지 못한 칸은 바로 customError로 찾는다", async (place) => {
    const user = userEvent.setup();
    const saved: unknown[] = [];
    function Editor() {
      const [value, setValue] = React.useState<number | null>(5);
      const root = React.useRef<HTMLDivElement>(null);
      const latest = React.useRef(value);
      React.useEffect(() => {
        latest.current = value;
      });
      React.useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
          if (event.key !== "s" || !event.ctrlKey) return;
          const el = document.activeElement as HTMLInputElement;
          flushSync(() => el.blur());
          el.focus({ preventScroll: true });
          const unread = [...root.current!.querySelectorAll("input")].some((input) => input.validity.customError);
          saved.push(unread ? "막힘" : latest.current);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
      }, []);
      return (
        <div ref={root}>
          <NumberField aria-label="n" max={100} value={value} onValueChange={setValue} />
        </div>
      );
    }
    render(
      place === "화면" ? (
        <Editor />
      ) : (
        <Dialog.Root defaultOpen>
          <Dialog.Overlay />
          <Dialog.Content>
            <Dialog.Title>편집</Dialog.Title>
            <Editor />
          </Dialog.Content>
        </Dialog.Root>
      ),
    );
    await user.clear(box());
    await user.type(box(), "42{Control>}s{/Control}");
    await user.type(box(), "9{Control>}s{/Control}");
    await user.type(box(), "x{Control>}s{/Control}");
    expect(saved).toEqual([42, 100, "막힘"]);
    expect(document.activeElement).toBe(box());
  });
});

describe("prop·SSR", () => {
  it("소비자의 ref·처리기·aria·style을 잃지 않고 TextField에 넘긴다", async () => {
    const user = userEvent.setup();
    const ref = React.createRef<HTMLInputElement>();
    const onChange = vi.fn();
    const onBlur = vi.fn();
    const spy = vi.fn();
    render(
      <NumberField
        ref={ref}
        aria-label="n"
        aria-describedby="mine"
        className="wide"
        suffix="원"
        size="xsmall"
        min={0}
        onChange={onChange}
        onBlur={onBlur}
        onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
        onValueChange={spy}
      />,
    );
    expect(ref.current).toBe(box());
    expect(box().inputMode).toBe("numeric");
    expect(box().closest(".dds-text-field--size_xsmall.wide")).toBeTruthy();
    await user.type(box(), "1x{Enter}");
    // 앱이 막은 Enter는 확정하지 않는다.
    expect(alertText()).toBeUndefined();
    expect(onChange).toHaveBeenCalledTimes(2);
    await user.tab();
    expect(onBlur).toHaveBeenCalledTimes(1);
    expect(box().getAttribute("aria-describedby")).toMatch(/^mine .+/);
    expect(spy).not.toHaveBeenCalled();
  });

  it("음수가 될 수 있으면 화면 키보드를 정하지 않고, 소수면 decimal이다", () => {
    const { rerender } = render(<NumberField aria-label="n" />);
    expect(box().getAttribute("inputmode")).toBeNull();
    rerender(<NumberField aria-label="n" min={0} step={0.1} />);
    expect(box().inputMode).toBe("decimal");
  });

  it("서버 렌더와 hydration에 경고가 없고, 직접 준 id를 라벨이 가리킨다", async () => {
    const App = () => (
      <Field.Root>
        <Field.Label>금액</Field.Label>
        <NumberField id="amount" defaultValue={1234.5} step={0.1} suffix="원" />
      </Field.Root>
    );
    const html = renderToString(<App />);
    expect(html).toContain('for="amount"');
    expect(html).toContain('value="1,234.5"');
    const errors = vi.spyOn(console, "error");
    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.append(container);
    const root = await act(async () =>
      hydrateRoot(
        container,
        <React.StrictMode>
          <App />
        </React.StrictMode>,
      ),
    );
    expect(errors).not.toHaveBeenCalled();
    act(() => root.unmount());
    container.remove();
  });
});
