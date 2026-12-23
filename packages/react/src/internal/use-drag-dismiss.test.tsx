import { act, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useDragDismiss, type DragDismissOptions } from "./use-drag-dismiss";

function Draggable(props: Omit<DragDismissOptions, "axis" | "towards">) {
  const { dragging, handlers } = useDragDismiss({ axis: "x", towards: 1, ...props });
  return <div data-testid="target" data-dragging={dragging ? "" : undefined} {...handlers} />;
}

describe("useDragDismiss", () => {
  afterEach(() => {
    delete (HTMLElement.prototype as { setPointerCapture?: unknown }).setPointerCapture;
  });

  it("문턱을 넘으면 포인터를 잡는다 — 요소 밖에서 놓아도 pointerup을 받아야 한다", async () => {
    // jsdom에는 포인터 캡처가 없다 — 호출 여부만 본다.
    const capture = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "setPointerCapture", {
      configurable: true,
      value: capture,
    });
    const user = userEvent.setup();
    render(<Draggable onMove={() => {}} onEnd={() => {}} />);
    const target = screen.getByTestId("target");

    await user.pointer([
      { keys: "[MouseLeft>]", target, coords: { clientX: 10, clientY: 10 } },
      { target, coords: { clientX: 12, clientY: 10 } },
    ]);
    expect(capture).not.toHaveBeenCalled();

    await user.pointer({ target, coords: { clientX: 30, clientY: 10 } });
    expect(capture).toHaveBeenCalledTimes(1);
    expect(target.hasAttribute("data-dragging")).toBe(true);

    await user.pointer({ keys: "[/MouseLeft]", target });
    expect(target.hasAttribute("data-dragging")).toBe(false);
  });

  // user-event는 pointercancel을 만들 수 없어 핸들러를 직접 부른다.
  it("pointercancel은 거리·속도와 상관없이 제자리로 돌린다", () => {
    const onEnd = vi.fn();
    const { result } = renderHook(() =>
      useDragDismiss({ axis: "x", towards: 1, onMove: () => {}, onEnd }),
    );
    const element = document.createElement("div");
    const event = (clientX: number) =>
      ({ button: 0, pointerId: 1, clientX, clientY: 0, currentTarget: element }) as unknown as React.PointerEvent;
    type Handler = (event: React.PointerEvent) => void;
    const handlers = result.current.handlers as Record<"onPointerDown" | "onPointerMove" | "onPointerCancel", Handler>;

    act(() => {
      handlers.onPointerDown(event(0));
      // 한 프레임 안의 500px — 놓았다면 속도로든 거리로든 해제였다.
      handlers.onPointerMove(event(500));
      handlers.onPointerCancel(event(500));
    });

    expect(onEnd).toHaveBeenCalledWith({ dismissed: false, offset: 500 });
  });

  /** 시계를 멈춰 두고 끈다 — 속도는 `wait`로 흘린 시간으로만 정해진다. */
  describe("해제 판정", () => {
    const at = (clientX: number) => ({ clientX, clientY: 0 });
    function setup() {
      vi.useFakeTimers({ toFake: ["performance"] });
      const onMove = vi.fn();
      const onEnd = vi.fn();
      const onClick = vi.fn();
      const user = userEvent.setup({ delay: null });
      const Demo = () => {
        const { handlers } = useDragDismiss({ axis: "x", towards: 1, onMove, onEnd });
        return (
          <div data-testid="target" {...handlers}>
            <button type="button" onClick={onClick}>
              되돌리기
            </button>
          </div>
        );
      };
      render(<Demo />);
      const target = screen.getByTestId("target");
      // jsdom은 크기가 0이라 무엇이든 거리로 해제된다.
      Object.defineProperty(target, "offsetWidth", { value: 400 });
      return { user, target, onMove, onEnd, onClick, wait: (ms: number) => vi.advanceTimersByTime(ms) };
    }
    afterEach(() => vi.useRealTimers());

    it("거리가 모자라도 빠르게 튕기면 해제한다", async () => {
      const { user, target, onEnd, wait } = setup();
      await user.pointer({ keys: "[MouseLeft>]", target, coords: at(0) });
      wait(16);
      await user.pointer({ target, coords: at(20) });
      wait(16);
      await user.pointer({ target, coords: at(40) });
      await user.pointer({ keys: "[/MouseLeft]", target, coords: at(40) });
      expect(onEnd).toHaveBeenCalledWith({ dismissed: true, offset: 40 });
    });

    it("누른 채 기다렸다가 튕겨도 해제한다", async () => {
      const { user, target, onEnd, wait } = setup();
      await user.pointer({ keys: "[MouseLeft>]", target, coords: at(0) });
      wait(500);
      await user.pointer({ target, coords: at(10) });
      wait(16);
      await user.pointer({ target, coords: at(40) });
      await user.pointer({ keys: "[/MouseLeft]", target, coords: at(40) });
      expect(onEnd).toHaveBeenCalledWith({ dismissed: true, offset: 40 });
    });

    it("빠르게 끌었어도 멈췄다 놓으면 남는다", async () => {
      const { user, target, onEnd, wait } = setup();
      await user.pointer({ keys: "[MouseLeft>]", target, coords: at(0) });
      wait(10);
      await user.pointer({ target, coords: at(100) });
      wait(200);
      await user.pointer({ keys: "[/MouseLeft]", target, coords: at(100) });
      expect(onEnd).toHaveBeenCalledWith({ dismissed: false, offset: 100 });
    });

    it("천천히 끌어도 절반을 넘기면 해제하고, 반대쪽은 1/3만 따라간다", async () => {
      const { user, target, onMove, onEnd, wait } = setup();
      await user.pointer({ keys: "[MouseLeft>]", target, coords: at(0) });
      wait(500);
      await user.pointer({ target, coords: at(-30) });
      expect(onMove).toHaveBeenLastCalledWith(-10);
      wait(500);
      await user.pointer({ target, coords: at(201) });
      wait(500);
      await user.pointer({ keys: "[/MouseLeft]", target, coords: at(201) });
      expect(onEnd).toHaveBeenCalledWith({ dismissed: true, offset: 201 });
    });

    it("주 버튼으로만 끈다", async () => {
      const { user, target, onMove } = setup();
      await user.pointer([
        { keys: "[MouseRight>]", target, coords: at(0) },
        { target, coords: at(50) },
        { keys: "[/MouseRight]", target },
      ]);
      expect(onMove).not.toHaveBeenCalled();
    });

    it("끌고 놓은 자리의 클릭은 삼키고, 그냥 누른 클릭은 살린다", async () => {
      const { user, onClick } = setup();
      const button = screen.getByRole("button");
      await user.pointer([
        { keys: "[MouseLeft>]", target: button, coords: at(0) },
        { target: button, coords: at(20) },
        { keys: "[/MouseLeft]", target: button, coords: at(20) },
      ]);
      expect(onClick).not.toHaveBeenCalled();
      await user.click(button);
      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it("문턱 전에 밖에서 놓았으면 버튼 없이 돌아온 포인터에 끌리지 않고, 다음 끌기는 된다", async () => {
      const { user, target, onMove } = setup();
      await user.pointer({ keys: "[MouseLeft>]", target, coords: at(0) });
      await user.pointer({ keys: "[/MouseLeft]", target: document.body, coords: at(2) });
      await user.pointer({ target, coords: at(80) });
      expect(onMove).not.toHaveBeenCalled();

      await user.pointer({ keys: "[MouseLeft>]", target, coords: at(0) });
      await user.pointer({ target, coords: at(20) });
      expect(onMove).toHaveBeenCalledWith(20);
    });
  });
});
