import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Dialog } from "../dialog/Dialog";
import { Field } from "../field/Field";
import { ColorField, type ColorFieldProps } from "./ColorField";
import { parseHex } from "./hex";

const box = () => screen.getByRole("textbox") as HTMLInputElement;
const swatch = () => document.querySelector('input[type="color"]') as HTMLInputElement;
const alertText = () => screen.queryByRole("alert")?.textContent;
const tick = () => act(() => new Promise((resolve) => setTimeout(resolve, 5)));

// user-event는 네이티브 색 고르기 창을 다루지 못한다. Chromium이 보내는 이벤트를 흉내 낸다.
const pick = (color: string) => fireEvent.input(swatch(), { target: { value: color } });
const openPicker = () => fireEvent.click(swatch());
const closePicker = () => act(() => void swatch().dispatchEvent(new Event("change", { bubbles: true })));

function Controlled({ initial = "#112233", onValueChange, ...props }: ColorFieldProps & { initial?: string | null }) {
  const [value, setValue] = React.useState<string | null>(initial);
  return (
    <Field.Root>
      <Field.Label>강조색</Field.Label>
      <ColorField
        {...props}
        value={value}
        onValueChange={(next) => {
          onValueChange?.(next);
          setValue(next);
        }}
      />
      <Field.Description>문서의 제목 색</Field.Description>
      <button onClick={() => setValue("#999999")}>밖에서 회색</button>
      <button onClick={() => setValue(null)}>기본색으로</button>
    </Field.Root>
  );
}

async function enter(text: string) {
  const user = userEvent.setup();
  await user.clear(box());
  if (text) await user.type(box(), text);
  await user.keyboard("{Enter}");
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("parseHex", () => {
  it.each([
    ["#2b7fff", "#2b7fff"],
    [" 2B7FFF ", "#2b7fff"],
    ["#AbC", "#aabbcc"],
    ["", null],
    ["  ", null],
    ["#", undefined],
    ["#2b7f", undefined],
    ["#2b7fff80", undefined],
    ["red", undefined],
    ["##2b7fff", undefined],
    ["#²²²", undefined],
  ])("%j → %j", (text, value) => expect(parseHex(text)).toBe(value));
});

describe("글자 칸", () => {
  it("치는 동안 알리지도 오류를 내지도 않고, blur·Enter에서 두 콜백을 한 번씩 부른다", async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    const commit = vi.fn();
    render(<Controlled onValueChange={change} onValueCommit={commit} />);
    await user.clear(box());
    for (const key of "#2B7fff") {
      await user.type(box(), key);
      expect(alertText()).toBeUndefined();
    }
    expect(change).not.toHaveBeenCalled();
    expect(swatch().value).toBe("#112233");
    await user.tab();
    expect(change.mock.calls).toEqual([["#2b7fff"]]);
    expect(commit.mock.calls).toEqual([["#2b7fff"]]);
    expect(box().value).toBe("#2b7fff");
    expect(swatch().value).toBe("#2b7fff");
    await enter("ABC");
    expect(change).toHaveBeenLastCalledWith("#aabbcc");
    // 같은 색을 다르게 쳐도 부르지 않고 글자만 고친다.
    await enter("AABBCC");
    expect(box().value).toBe("#aabbcc");
    expect(change).toHaveBeenCalledTimes(2);
    expect(commit).toHaveBeenCalledTimes(2);
  });

  it("커서를 가운데 두고 대문자로 고쳐도 커서가 튀지 않는다", async () => {
    const user = userEvent.setup();
    render(<Controlled />);
    await user.type(box(), "F", { initialSelectionStart: 1, initialSelectionEnd: 2 });
    expect(box().value).toBe("#F12233");
    expect(box().selectionStart).toBe(2);
  });

  it("읽을 수 없는 글자는 남기고 오류로 알리며, 네모 칸은 확정된 색을 지킨다", async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    render(<Controlled onValueChange={change} />);
    for (const text of ["#12", "파랑", "#2b7fff80", "#"]) {
      await enter(text);
      expect(alertText()).toBe("#2b7fff처럼 입력하세요.");
      expect(box().value).toBe(text);
    }
    expect(change).not.toHaveBeenCalled();
    expect(swatch().value).toBe("#112233");
    expect(box().validity.customError).toBe(true);
    const ids = box().getAttribute("aria-describedby")!.split(" ");
    expect(ids.map((id) => document.getElementById(id)!.textContent)).toEqual([
      "문서의 제목 색",
      "#2b7fff처럼 입력하세요.",
    ]);
    await user.type(box(), "{Backspace}");
    expect(alertText()).toBeUndefined();
    expect(box().validity.valid).toBe(true);
  });

  it("자기 오류가 있는 동안 같은 Field.Root의 앱 오류를 가린다", async () => {
    render(
      <Field.Root>
        <Field.Label>강조색</Field.Label>
        <ColorField defaultValue="#112233" />
        <Field.ErrorMessage>배경과 구분되는 색을 고르세요.</Field.ErrorMessage>
      </Field.Root>,
    );
    await enter("파랑");
    expect(alertText()).toBe("#2b7fff처럼 입력하세요.");
    await userEvent.keyboard("{Escape}");
    expect(alertText()).toBe("배경과 구분되는 색을 고르세요.");
  });

  it("비우면 null이고, required면 오류다", async () => {
    const change = vi.fn();
    const { unmount } = render(<Controlled onValueChange={change} />);
    await enter("");
    expect(change.mock.calls).toEqual([[null]]);
    expect(alertText()).toBeUndefined();
    unmount();
    render(<Controlled required onValueChange={change} />);
    await enter("");
    expect(alertText()).toBe("값을 입력하세요.");
    expect(change).toHaveBeenCalledTimes(1);
  });

  it("조합 중 Enter·Escape는 무시한다", async () => {
    const user = userEvent.setup();
    render(<Controlled />);
    await user.type(box(), "ㅁ");
    for (const key of ["Enter", "Escape"]) fireEvent.keyDown(box(), { key, keyCode: 229 });
    expect(alertText()).toBeUndefined();
    expect(box().value).toBe("#112233ㅁ");
  });

  it("Dialog: 첫 Escape는 되돌리고 다음 Escape가 닫는다", async () => {
    const user = userEvent.setup();
    render(
      <Dialog.Root defaultOpen>
        <Dialog.Overlay />
        <Dialog.Content>
          <Dialog.Title>색</Dialog.Title>
          <Controlled />
        </Dialog.Content>
      </Dialog.Root>,
    );
    await user.type(box(), "x{Enter}{Escape}");
    expect(box().value).toBe("#112233");
    expect(alertText()).toBeUndefined();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("네모 칸", () => {
  it("고르는 동안 onValueChange만, 창을 닫을 때 onValueCommit을 한 번 부른다", () => {
    const change = vi.fn();
    const commit = vi.fn();
    render(<Controlled onValueChange={change} onValueCommit={commit} />);
    for (const color of ["#440000", "#550000", "#660000"]) pick(color);
    expect(change.mock.calls).toEqual([["#440000"], ["#550000"], ["#660000"]]);
    expect(box().value).toBe("#660000");
    expect(commit).not.toHaveBeenCalled();
    closePicker();
    expect(commit.mock.calls).toEqual([["#660000"]]);
    expect(change).toHaveBeenCalledTimes(3);
  });

  it("창에서 Escape를 누르면(연 때의 색이 다시 온다) 빈 칸은 빈 칸으로, 앱이 준 표기는 그대로 돌아간다", () => {
    const change = vi.fn();
    const commit = vi.fn();
    for (const [initial, placeholder, color] of [
      [null, "#2b7fff", "#2b7fff"],
      [null, undefined, "#000000"],
      ["#ABC", undefined, "#aabbcc"],
      ["tomato", undefined, "#000000"],
    ] as const) {
      const { unmount } = render(
        <Controlled initial={initial} placeholder={placeholder} onValueChange={change} onValueCommit={commit} />,
      );
      openPicker();
      pick("#445566");
      pick(color);
      expect(change).toHaveBeenLastCalledWith(initial);
      closePicker();
      expect(commit).toHaveBeenLastCalledWith(initial);
      unmount();
    }
    // 다시 열면 그때의 값이 기준이다.
    render(<Controlled initial={null} placeholder="#2b7fff" onValueChange={change} />);
    openPicker();
    pick("#445566");
    openPicker();
    pick("#2b7fff");
    expect(change).toHaveBeenLastCalledWith("#2b7fff");
  });

  it("고르면 잘못 친 글자와 오류를 버린다. 앱이 색을 거절해도 버린다", async () => {
    const { unmount } = render(<Controlled />);
    await enter("zzz");
    pick("#445566");
    expect(box().value).toBe("#445566");
    expect(alertText()).toBeUndefined();
    expect(box().validity.valid).toBe(true);
    unmount();
    render(<ColorField aria-label="색" value="#112233" />);
    await enter("zzz");
    pick("#445566");
    expect(box().value).toBe("#112233");
    expect(swatch().value).toBe("#112233");
  });

  it("빈 칸은 placeholder의 색을 보이고, 그 색도 없으면 빈 칸으로 표시한다", () => {
    const { rerender } = render(<ColorField aria-label="색" value={null} placeholder="#2B7FFF" />);
    expect(swatch().value).toBe("#2b7fff");
    expect(swatch().hasAttribute("data-empty")).toBe(false);
    expect(box().value).toBe("");
    for (const placeholder of [undefined, "없음"]) {
      rerender(<ColorField aria-label="색" value={null} placeholder={placeholder} />);
      expect(swatch().hasAttribute("data-empty")).toBe(true);
    }
  });

  it("이름에 라벨을 앞세우고, 라벨은 글자 칸을 가리킨다", () => {
    const { rerender } = render(<Controlled />);
    const ids = swatch().getAttribute("aria-labelledby")!.split(" ");
    expect(ids.map((id) => document.getElementById(id)!)).toEqual([screen.getByText("강조색"), swatch()]);
    expect(swatch().getAttribute("aria-label")).toBe("색 고르기");
    expect(screen.getByRole("textbox", { name: "강조색" })).toBe(box());
    expect((screen.getByText("강조색") as HTMLLabelElement).htmlFor).toBe(box().id);
    rerender(<ColorField aria-label="글자" defaultValue="#112233" />);
    expect(screen.getByLabelText("글자 색 고르기")).toBe(swatch());
    rerender(<ColorField aria-label="글자" value={null} />);
    expect(screen.getByLabelText("글자 색 고르기, 비어 있음")).toBe(swatch());
  });

  it("disabled·readOnly면 고를 수 없다", () => {
    const { rerender } = render(<ColorField aria-label="색" disabled />);
    expect(swatch().disabled).toBe(true);
    rerender(<ColorField aria-label="색" readOnly />);
    expect(swatch().disabled).toBe(true);
    expect(box().disabled).toBe(false);
  });
});

describe("값·폼·SSR", () => {
  it("밖에서 바뀌면 초안과 오류를 버리고 콜백을 부르지 않는다", async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    render(<Controlled onValueChange={change} />);
    await user.type(box(), "z");
    await user.click(screen.getByText("밖에서 회색"));
    expect([box().value, swatch().value, alertText()]).toEqual(["#999999", "#999999", undefined]);
    await user.click(screen.getByText("기본색으로"));
    expect(box().value).toBe("");
    expect(change).not.toHaveBeenCalled();
  });

  it("앱이 준 대문자·3자리·읽지 못하는 값", () => {
    const { rerender, container } = render(<ColorField aria-label="색" name="c" value="#ABC" />);
    expect([box().value, swatch().value]).toEqual(["#aabbcc", "#aabbcc"]);
    expect(container.querySelector<HTMLInputElement>("[name=c]")!.value).toBe("#aabbcc");
    rerender(<ColorField aria-label="색" value="tomato" />);
    expect(box().value).toBe("tomato");
    expect(swatch().hasAttribute("data-empty")).toBe(true);
  });

  it("폼: 확정된 값 하나만 싣고, 오류면 제출하지 않고, reset하면 처음 값으로 돌아간다", async () => {
    const user = userEvent.setup();
    const sent: unknown[] = [];
    render(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          sent.push([...new FormData(event.currentTarget)]);
        }}
      >
        <ColorField aria-label="색" name="accent" defaultValue="#112233" />
        <button>저장</button>
        <button type="reset">되돌리기</button>
      </form>,
    );
    await enter("abc");
    expect(sent).toEqual([[["accent", "#aabbcc"]]]);
    await enter("zzz");
    await user.click(screen.getByText("저장"));
    expect(sent).toHaveLength(1);
    await user.click(screen.getByText("되돌리기"));
    await tick();
    expect([box().value, swatch().value, alertText()]).toEqual(["#112233", "#112233", undefined]);
    await enter("");
    expect(sent.at(-1)).toEqual([["accent", ""]]);
  });

  it("ref는 글자 칸이고 suffix·크기·처리기가 전달된다", async () => {
    const user = userEvent.setup();
    const ref = React.createRef<HTMLInputElement>();
    const onChange = vi.fn();
    render(<ColorField ref={ref} aria-label="색" size="xsmall" suffix="HEX" onChange={onChange} />);
    expect(ref.current).toBe(box());
    expect(box().closest(".dds-text-field--size_xsmall")!.textContent).toBe("HEX");
    await user.type(box(), "ab");
    expect(onChange).toHaveBeenCalledTimes(2);
    pick("#445566");
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("서버 렌더와 hydration에 경고가 없다", async () => {
    const App = () => (
      <Field.Root>
        <Field.Label>강조색</Field.Label>
        <ColorField id="accent" defaultValue="#112233" name="accent" />
      </Field.Root>
    );
    const html = renderToString(<App />);
    expect(html).toContain('for="accent"');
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

it("messages로 준 문구만 바뀐다", async () => {
  const user = userEvent.setup();
  render(<ColorField aria-label="강조색" required messages={{ invalid: "Enter a color like #2b7fff.", pickEmpty: "Pick a color, empty" }} />);
  expect(swatch().getAttribute("aria-label")).toBe("강조색 Pick a color, empty");
  await user.type(box(), "빨강{Enter}");
  expect(alertText()).toBe("Enter a color like #2b7fff.");
  await user.clear(box());
  await user.type(box(), "#112233{Enter}");
  expect(swatch().getAttribute("aria-label")).toBe("강조색 색 고르기");
  await user.clear(box());
  await user.keyboard("{Enter}");
  expect(alertText()).toBe("값을 입력하세요.");
});
