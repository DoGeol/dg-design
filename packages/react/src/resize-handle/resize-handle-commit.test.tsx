/// <reference types="vite/client" />

import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";

import { ResizeHandle, useResizeHandle } from "./ResizeHandle";

// 예제는 rootDir 밖이라 정적 import하면 typecheck가 막는다(resize-handle.test.tsx와 같은 방식).
const { FlexSplit } = Object.values(
  import.meta.glob<{ FlexSplit: React.ComponentType }>("../../skill-src/resize-handle.tsx", { eager: true }),
)[0]!;

type HandleProps = Partial<React.ComponentProps<typeof ResizeHandle>>;

function Split({ initialValue = 50, ...props }: HandleProps & { initialValue?: number }) {
  const [value, setValue] = React.useState(initialValue);
  return (
    <ResizeHandle
      aria-label="분할"
      min={0}
      max={100}
      step={5}
      {...props}
      value={value}
      onValueChange={setValue}
    />
  );
}

function setup(props: React.ComponentProps<typeof Split> = {}) {
  const onValueCommit = vi.fn();
  const tree = (extra?: HandleProps) => (
    <React.StrictMode>
      <Split onValueCommit={onValueCommit} {...props} {...extra} />
    </React.StrictMode>
  );
  const view = render(tree());
  return {
    onValueCommit,
    user: userEvent.setup(),
    rerender: (extra: HandleProps) => view.rerender(tree(extra)),
    unmount: view.unmount,
  };
}

const handle = () => screen.getByRole("separator");
const now = () => handle().getAttribute("aria-valuenow");
const press = () => ({ keys: "[MouseLeft>]", target: handle(), coords: { clientX: 100 } });
const to = (clientX: number) => ({ coords: { clientX } });
const release = { keys: "[/MouseLeft]" };

/** user-event는 캡처 상실과 pointercancel을 만들지 못한다. 마우스 포인터의 id는 1이다. */
function send(type: string, init: PointerEventInit = {}) {
  act(() => {
    handle().dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, ...init }));
  });
}

describe("onValueCommit 끌기", () => {
  it("여러 번 움직여도 놓을 때 마지막 값으로 한 번 부른다", async () => {
    const { onValueCommit, user } = setup();
    await user.pointer([press(), to(110), to(120), to(130)]);
    expect(now()).toBe("80");
    expect(onValueCommit).not.toHaveBeenCalled();
    await user.pointer(release);
    expect(onValueCommit.mock.calls).toEqual([[80]]);
  });

  it("클릭·더블클릭·제자리로 돌아온 끌기·끝 값에서 바깥으로 끈 경우는 부르지 않는다", async () => {
    const onReset = vi.fn();
    const { onValueCommit, user } = setup({ initialValue: 100, onReset });
    await user.click(handle());
    await user.dblClick(handle());
    expect(onReset).toHaveBeenCalledTimes(1);
    await user.pointer([press(), to(60), to(100), release]);
    await user.pointer([press(), to(400), release]);
    expect(now()).toBe("100");
    expect(onValueCommit).not.toHaveBeenCalled();
  });

  it("Escape로 취소하면 뒤이은 캡처 상실과 up에서도 부르지 않는다", async () => {
    const { onValueCommit, user } = setup();
    await user.pointer([press(), to(130)]);
    await user.keyboard("{Escape}");
    send("lostpointercapture");
    await user.pointer([to(140), release]);
    expect(now()).toBe("50");
    expect(onValueCommit).not.toHaveBeenCalled();
  });

  it("pointercancel은 시작 값으로 돌리고 뒤이은 캡처 상실에서도 부르지 않는다", async () => {
    const { onValueCommit, user } = setup();
    await user.pointer([press(), to(120)]);
    expect(now()).toBe("70");
    send("pointercancel");
    send("lostpointercapture");
    await user.pointer(release);
    expect(now()).toBe("50");
    expect(onValueCommit).not.toHaveBeenCalled();
  });

  it("캡처만 잃으면 한 번 부르고 정상 up 뒤의 캡처 상실은 더하지 않는다", async () => {
    const { onValueCommit, user } = setup();
    await user.pointer([press(), to(110)]);
    send("lostpointercapture");
    await user.pointer(release);
    expect(onValueCommit.mock.calls).toEqual([[60]]);
    await user.pointer([press(), to(110), release]);
    send("lostpointercapture");
    expect(onValueCommit.mock.calls).toEqual([[60], [70]]);
  });

  it("두 번째 손가락을 떼도 부르지 않고 첫 손가락을 뗄 때 한 번 부른다", async () => {
    const { onValueCommit, user } = setup();
    const target = handle();
    await user.pointer([
      { keys: "[TouchA>]", target, coords: { clientX: 100 } },
      { pointerName: "TouchA", target, coords: { clientX: 110 } },
      { keys: "[TouchB>]", target, coords: { clientX: 300 } },
      { keys: "[/TouchB]", target },
    ]);
    expect(onValueCommit).not.toHaveBeenCalled();
    await user.pointer({ keys: "[/TouchA]", target });
    expect(onValueCommit.mock.calls).toEqual([[60]]);
  });

  it("움직임이 섞인 더블클릭은 확정이 먼저, onReset이 마지막이다", async () => {
    const order: string[] = [];
    const { user } = setup({
      onValueCommit: (value) => order.push(`commit ${value}`),
      onReset: () => order.push("reset"),
    });
    await user.pointer([press(), release, press(), to(102), release]);
    expect(order).toEqual(["commit 52", "reset"]);
  });

  it("끄는 중 disabled가 되면 그 자리 값으로 한 번 부른다", async () => {
    const { onValueCommit, user, rerender } = setup();
    await user.pointer([press(), to(110)]);
    rerender({ disabled: true });
    expect(onValueCommit.mock.calls).toEqual([[60]]);
    await user.pointer([to(130), release]);
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    expect(now()).toBe("60");
  });

  it("끄는 중 언마운트되면 부르지 않는다", async () => {
    const { onValueCommit, user, unmount } = setup();
    await user.pointer([press(), to(110)]);
    unmount();
    await user.pointer(release);
    expect(onValueCommit).not.toHaveBeenCalled();
  });

  it("up을 놓치고 같은 포인터로 다시 누르면 앞 끌기를 먼저 확정한다", async () => {
    const { onValueCommit, user } = setup();
    await user.pointer([press(), to(120)]);
    send("pointerdown", { button: 0, clientX: 120 });
    expect(onValueCommit.mock.calls).toEqual([[70]]);
    await user.pointer(release);
    expect(onValueCommit).toHaveBeenCalledTimes(1);
  });

  it("콜백이 예외를 던져도 끌기는 끝나고 다시 확정하지 않는다", async () => {
    // React가 던진 오류를 window로 넘긴다. 받지 않으면 vitest가 실패로 센다.
    const onError = vi.fn((event: ErrorEvent) => event.preventDefault());
    window.addEventListener("error", onError);
    const { onValueCommit, user } = setup();
    onValueCommit.mockImplementation(() => {
      throw new Error("저장 실패");
    });
    await user.pointer([press(), to(110), release]);
    send("lostpointercapture");
    await user.pointer(to(130));
    window.removeEventListener("error", onError);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onValueCommit.mock.calls).toEqual([[60]]);
    expect(now()).toBe("60");
    expect(handle().hasAttribute("data-dragging")).toBe(false);
  });
});

describe("onValueCommit 키보드", () => {
  it("값이 달라진 누름마다 부르고 끝 값에 닿은 뒤의 반복은 부르지 않는다", async () => {
    const { onValueCommit, user } = setup({ initialValue: 85 });
    await user.tab();
    await user.keyboard("{ArrowRight>5/}");
    expect(onValueCommit.mock.calls.flat()).toEqual([90, 95, 100]);
    await user.keyboard("{End}{Home}{Home}");
    expect(onValueCommit.mock.calls.flat()).toEqual([90, 95, 100, 0]);
  });

  it("끄는 중의 키는 놓을 때 합쳐 한 번 부르고 Escape면 버린다", async () => {
    const { onValueCommit, user } = setup();
    await user.pointer([press(), to(110)]);
    await user.keyboard("{ArrowRight}");
    expect(onValueCommit).not.toHaveBeenCalled();
    await user.pointer(release);
    expect(onValueCommit.mock.calls).toEqual([[65]]);
    await user.pointer(press());
    await user.keyboard("{End}{Escape}");
    await user.pointer(release);
    expect(now()).toBe("65");
    expect(onValueCommit).toHaveBeenCalledTimes(1);
  });

  it.each(["{Enter}", " "])("끄는 중 %j 초기화는 끌기를 끝내고 onReset만 부른다", async (key) => {
    const onReset = vi.fn();
    const { onValueCommit, user } = setup({ onReset });
    await user.pointer([press(), to(110)]);
    await user.keyboard(key);
    expect(handle().hasAttribute("data-dragging")).toBe(false);
    await user.pointer([to(130), release]);
    expect(now()).toBe("60");
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(onValueCommit).not.toHaveBeenCalled();
  });
});

it("useResizeHandle에서 앱이 값을 받아들이지 않아도 마지막으로 넘긴 값이 온다", async () => {
  const onValueCommit = vi.fn();
  const user = userEvent.setup();
  function Custom() {
    const { handleProps } = useResizeHandle({
      "aria-label": "분할",
      value: 50,
      min: 0,
      max: 100,
      onValueChange: () => {},
      onValueCommit,
    });
    return <div {...handleProps} />;
  }
  render(<Custom />);
  await user.pointer([press(), to(110), release]);
  expect(onValueCommit.mock.calls).toEqual([[60]]);
});

it("저장 예제는 끄는 동안 저장하지 않고 놓을 때 한 번 저장한다", async () => {
  const setItem = vi.spyOn(Storage.prototype, "setItem");
  const user = userEvent.setup();
  render(<FlexSplit />);
  await user.pointer([press(), to(110), to(120)]);
  expect(setItem).not.toHaveBeenCalled();
  await user.pointer(release);
  expect(setItem.mock.calls).toEqual([["app:sidebar-width", "260"]]);
  await user.dblClick(handle());
  expect(setItem).toHaveBeenLastCalledWith("app:sidebar-width", "240");
  setItem.mockRestore();
  localStorage.clear();
});
