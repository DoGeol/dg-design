/// <reference types="vite/client" />

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";

import { ResizeHandle, useResizeHandle } from "./ResizeHandle";

// 예제는 rootDir 밖이라 정적 import하면 typecheck가 막는다(skill-examples.test.tsx와 같은 방식).
const { GridSplit } = Object.values(
  import.meta.glob<{ GridSplit: React.ComponentType }>("../../skill-src/resize-handle.tsx", { eager: true }),
)[0]!;

function ControlledResizeHandle(
  props: Partial<React.ComponentProps<typeof ResizeHandle>> & {
    initialValue?: number;
  },
) {
  const {
    initialValue = 50,
    min = 0,
    max = 100,
    step = 1,
    orientation = "vertical",
    onReset,
    ...rest
  } = props;
  const [val, setVal] = React.useState(initialValue);

  return (
    <ResizeHandle
      aria-label="크기 조절"
      orientation={orientation}
      value={val}
      min={min}
      max={max}
      step={step}
      onValueChange={setVal}
      onReset={onReset}
      data-testid="handle"
      {...rest}
    />
  );
}

describe("ResizeHandle ARIA 및 기본 렌더링", () => {
  it("separator role, aria-valuenow, min, max, orientation 속성이 올바르게 렌더된다", () => {
    render(
      <ResizeHandle
        aria-label="사이드바 너비"
        orientation="vertical"
        value={42.3}
        min={10}
        max={100}
        onValueChange={vi.fn()}
      />,
    );

    const handle = screen.getByRole("separator", { name: "사이드바 너비" });
    expect(handle).toBeTruthy();
    expect(handle.getAttribute("aria-orientation")).toBe("vertical");
    expect(handle.getAttribute("aria-valuenow")).toBe("42");
    expect(handle.getAttribute("aria-valuemin")).toBe("10");
    expect(handle.getAttribute("aria-valuemax")).toBe("100");
    expect(handle.getAttribute("tabindex")).toBe("0");
    expect(handle.getAttribute("data-orientation")).toBe("vertical");
  });

  it("horizontal orientation을 올바르게 반영한다", () => {
    render(
      <ResizeHandle
        aria-label="패널 높이"
        orientation="horizontal"
        value={80}
        min={50}
        max={200}
        onValueChange={vi.fn()}
      />,
    );

    const handle = screen.getByRole("separator", { name: "패널 높이" });
    expect(handle.getAttribute("aria-orientation")).toBe("horizontal");
    expect(handle.getAttribute("data-orientation")).toBe("horizontal");
  });

  it("disabled 시 탭 정지점에서 제외되고 aria-disabled가 붙는다", () => {
    render(
      <ResizeHandle
        aria-label="비활성 조절 손잡이"
        value={50}
        min={0}
        max={100}
        disabled
        onValueChange={vi.fn()}
      />,
    );

    const handle = screen.getByRole("separator", { name: "비활성 조절 손잡이" });
    expect(handle.getAttribute("tabindex")).toBe("-1");
    expect(handle.getAttribute("aria-disabled")).toBe("true");
    expect(handle.hasAttribute("data-disabled")).toBe(true);
  });
});

describe("ResizeHandle 키보드 조작", () => {
  it("vertical: ArrowLeft로 -step, ArrowRight로 +step 증감하고 clamp 하한/상한을 지킨다", async () => {
    const user = userEvent.setup();
    render(<ControlledResizeHandle initialValue={50} step={5} min={40} max={60} />);

    const handle = screen.getByTestId("handle");
    handle.focus();

    await user.keyboard("{ArrowLeft}");
    expect(handle.getAttribute("aria-valuenow")).toBe("45");

    await user.keyboard("{ArrowRight}");
    expect(handle.getAttribute("aria-valuenow")).toBe("50");

    // 상한 60 초과 방지
    await user.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
    expect(handle.getAttribute("aria-valuenow")).toBe("60");

    // 하한 40 미만 방지
    await user.keyboard("{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}");
    expect(handle.getAttribute("aria-valuenow")).toBe("40");
  });

  it("horizontal: 포인터처럼 ArrowUp으로 -step, ArrowDown으로 +step 증감한다", async () => {
    const user = userEvent.setup();
    render(
      <ControlledResizeHandle
        orientation="horizontal"
        initialValue={50}
        step={10}
        min={0}
        max={100}
      />,
    );

    const handle = screen.getByTestId("handle");
    handle.focus();

    await user.keyboard("{ArrowUp}");
    expect(handle.getAttribute("aria-valuenow")).toBe("40");

    await user.keyboard("{ArrowDown}");
    expect(handle.getAttribute("aria-valuenow")).toBe("50");
  });

  it("Home 및 End 키 입력 시 min 하한과 max 상한으로 즉시 변경된다", async () => {
    const user = userEvent.setup();
    render(<ControlledResizeHandle initialValue={50} min={20} max={80} />);

    const handle = screen.getByTestId("handle");
    handle.focus();

    await user.keyboard("{Home}");
    expect(handle.getAttribute("aria-valuenow")).toBe("20");

    await user.keyboard("{End}");
    expect(handle.getAttribute("aria-valuenow")).toBe("80");
  });

  it("Enter 및 Space 키 입력 시 onReset 콜백이 호출된다", async () => {
    const user = userEvent.setup();
    const onReset = vi.fn();
    render(<ControlledResizeHandle initialValue={50} onReset={onReset} />);

    const handle = screen.getByTestId("handle");
    handle.focus();

    await user.keyboard("{Enter}");
    expect(onReset).toHaveBeenCalledTimes(1);

    await user.keyboard(" ");
    expect(onReset).toHaveBeenCalledTimes(2);
  });

  it("disabled 시 키보드 입력이 무시된다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const onReset = vi.fn();
    render(
      <ResizeHandle
        aria-label="비활성"
        value={50}
        min={0}
        max={100}
        disabled
        onValueChange={onValueChange}
        onReset={onReset}
        data-testid="handle"
      />,
    );

    const handle = screen.getByTestId("handle");
    handle.focus();

    await user.keyboard("{ArrowLeft}{ArrowRight}{Home}{End}{Enter} ");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onReset).not.toHaveBeenCalled();
  });
});

describe("ResizeHandle 포인터 드래그 및 초기화", () => {
  it("포인터 픽셀을 소비자 값 단위로 변환한 뒤 경계를 적용한다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <ResizeHandle
        aria-label="분할 비율"
        value={60}
        min={30}
        max={70}
        fromDrag={(start, delta) => start + (delta / 1000) * 100}
        onValueChange={onValueChange}
      />,
    );
    const handle = screen.getByRole("separator");
    await user.pointer([
      { keys: "[MouseLeft>]", target: handle, coords: { clientX: 100 } },
      { coords: { clientX: 110 } },
      { keys: "[/MouseLeft]" },
    ]);
    expect(onValueChange).toHaveBeenLastCalledWith(61);
  });

  it("오른쪽 패널은 이동 방향을 반대로 환산하고 null은 무시한다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <ResizeHandle
        aria-label="오른쪽 패널"
        value={30}
        min={18}
        max={40}
        fromDrag={(start, delta) => (delta === 16 ? start - delta / 16 : null)}
        onValueChange={onValueChange}
      />,
    );
    const handle = screen.getByRole("separator");
    await user.pointer([
      { keys: "[MouseLeft>]", target: handle, coords: { clientX: 0 } },
      { coords: { clientX: 8 } },
      { coords: { clientX: 16 } },
      { keys: "[/MouseLeft]" },
    ]);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith(29);
  });

  it("시작 위치로 다시 끌면 시작 값으로 되돌린다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<ResizeHandle aria-label="분할" value={50} min={0} max={100} onValueChange={onValueChange} />);
    const handle = screen.getByRole("separator");
    await user.pointer([
      { keys: "[MouseLeft>]", target: handle, coords: { clientX: 0 } },
      { coords: { clientX: 10 } },
      { coords: { clientX: 0 } },
      { keys: "[/MouseLeft]" },
    ]);
    expect(onValueChange).toHaveBeenLastCalledWith(50);
  });
  it("pointerdown → pointermove → pointerup 인터랙션에서 델타 이동량에 따라 값이 변경된다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    render(
      <ResizeHandle
        aria-label="드래그 테스트"
        orientation="vertical"
        value={100}
        min={50}
        max={200}
        onValueChange={onValueChange}
        data-testid="handle"
      />,
    );

    const handle = screen.getByTestId("handle");

    // x=100에서 시작해 x=130으로 드래그 (+30px)
    await user.pointer([
      { keys: "[MouseLeft>]", target: handle, coords: { clientX: 100, clientY: 50 } },
      { coords: { clientX: 130, clientY: 50 } },
      { keys: "[/MouseLeft]" },
    ]);

    expect(onValueChange).toHaveBeenCalledWith(130);
  });

  it("horizontal 드래그 시 clientY 델타에 따라 값이 변경된다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    render(
      <ResizeHandle
        aria-label="수평 드래그"
        orientation="horizontal"
        value={200}
        min={100}
        max={400}
        onValueChange={onValueChange}
        data-testid="handle"
      />,
    );

    const handle = screen.getByTestId("handle");

    // y=100에서 시작해 y=60으로 드래그 (-40px)
    await user.pointer([
      { keys: "[MouseLeft>]", target: handle, coords: { clientX: 50, clientY: 100 } },
      { coords: { clientX: 50, clientY: 60 } },
      { keys: "[/MouseLeft]" },
    ]);

    expect(onValueChange).toHaveBeenCalledWith(160);
  });

  it("이동이 없는 단순 클릭에서는 값이 변경되지 않고, 더블클릭 시 onReset이 호출된다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const onReset = vi.fn();

    render(
      <ResizeHandle
        aria-label="클릭 및 더블클릭"
        value={100}
        min={0}
        max={200}
        onValueChange={onValueChange}
        onReset={onReset}
        data-testid="handle"
      />,
    );

    const handle = screen.getByTestId("handle");

    // 단순 클릭 (이동량 0)
    await user.click(handle);
    expect(onValueChange).not.toHaveBeenCalled();

    // 더블 클릭
    await user.dblClick(handle);
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("onPointerCancel 시 드래그 시작 전 확정 값으로 복구한다", async () => {
    const onValueChange = vi.fn();

    render(
      <ResizeHandle
        aria-label="취소 복구"
        value={100}
        min={0}
        max={200}
        onValueChange={onValueChange}
        data-testid="handle"
      />,
    );

    const handle = screen.getByTestId("handle");

    // 포인터 다운
    const pointerDownEvent = new PointerEvent("pointerdown", {
      bubbles: true,
      button: 0,
      clientX: 100,
      clientY: 100,
      pointerId: 1,
    });
    handle.dispatchEvent(pointerDownEvent);

    // 포인터 이동
    const pointerMoveEvent = new PointerEvent("pointermove", {
      bubbles: true,
      clientX: 140,
      clientY: 100,
      pointerId: 1,
    });
    handle.dispatchEvent(pointerMoveEvent);
    expect(onValueChange).toHaveBeenCalledWith(140);

    // 포인터 캔슬 -> 시작값 100으로 복구
    const pointerCancelEvent = new PointerEvent("pointercancel", {
      bubbles: true,
      pointerId: 1,
    });
    handle.dispatchEvent(pointerCancelEvent);
    expect(onValueChange).toHaveBeenLastCalledWith(100);
    expect(handle.getAttribute("aria-valuenow")).toBe("100");
  });
});

describe("ResizeHandle 드래그 중단", () => {
  const press = { keys: "[MouseLeft>]", coords: { clientX: 100 } };

  it("드래그 중 Escape는 시작 값으로 되돌리고 바깥으로 새지 않는다", async () => {
    const user = userEvent.setup();
    const onOutsideKeyDown = vi.fn();
    document.addEventListener("keydown", onOutsideKeyDown);
    render(<ControlledResizeHandle initialValue={50} />);
    const handle = screen.getByTestId("handle");
    await user.pointer([{ ...press, target: handle }, { coords: { clientX: 120 } }]);
    expect(handle.getAttribute("aria-valuenow")).toBe("70");
    await user.keyboard("{Escape}");
    expect(handle.getAttribute("aria-valuenow")).toBe("50");
    expect(handle.hasAttribute("data-dragging")).toBe(false);
    expect(onOutsideKeyDown).not.toHaveBeenCalled();
    await user.pointer([{ target: handle, coords: { clientX: 130 } }, { keys: "[/MouseLeft]" }]);
    expect(handle.getAttribute("aria-valuenow")).toBe("50");
    // 끌고 있지 않을 때의 Escape는 바깥 오버레이 몫이다.
    await user.keyboard("{Escape}");
    expect(onOutsideKeyDown).toHaveBeenCalledTimes(1);
    document.removeEventListener("keydown", onOutsideKeyDown);
  });

  it("드래그 중 disabled가 되면 그 자리에서 끝나고 다시 켜면 새로 끌 수 있다", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ControlledResizeHandle initialValue={50} />);
    const handle = screen.getByTestId("handle");
    await user.pointer([{ ...press, target: handle }, { coords: { clientX: 110 } }]);
    rerender(<ControlledResizeHandle initialValue={50} disabled />);
    expect(handle.hasAttribute("data-dragging")).toBe(false);
    await user.pointer([{ target: handle, coords: { clientX: 130 } }, { keys: "[/MouseLeft]" }]);
    expect(handle.getAttribute("aria-valuenow")).toBe("60");
    rerender(<ControlledResizeHandle initialValue={50} />);
    await user.pointer([
      { ...press, target: handle },
      { coords: { clientX: 105 } },
      { keys: "[/MouseLeft]" },
    ]);
    expect(handle.getAttribute("aria-valuenow")).toBe("65");
  });

  it("두 번째 손가락은 첫 손가락의 드래그를 바꾸지도 끝내지도 않는다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<ResizeHandle aria-label="분할" value={100} min={0} max={400} onValueChange={onValueChange} />);
    const handle = screen.getByRole("separator");
    await user.pointer([
      { keys: "[TouchA>]", target: handle, coords: { clientX: 100 } },
      { pointerName: "TouchA", target: handle, coords: { clientX: 150 } },
      { keys: "[TouchB>]", target: handle, coords: { clientX: 300 } },
      { pointerName: "TouchB", target: handle, coords: { clientX: 320 } },
      { pointerName: "TouchA", target: handle, coords: { clientX: 160 } },
      { keys: "[/TouchB]", target: handle },
      { pointerName: "TouchA", target: handle, coords: { clientX: 170 } },
      { keys: "[/TouchA]", target: handle },
    ]);
    expect(onValueChange.mock.calls.flat()).toEqual([150, 160, 170]);
  });

  it("캡처를 잃으면 드래그를 끝내고 소비자의 onLostPointerCapture도 부른다", async () => {
    const user = userEvent.setup();
    const onLostPointerCapture = vi.fn();
    render(<ControlledResizeHandle initialValue={50} onLostPointerCapture={onLostPointerCapture} />);
    const handle = screen.getByTestId("handle");
    await user.pointer([{ ...press, target: handle }, { coords: { clientX: 110 } }]);
    const pointerId = 1; // user-event의 마우스 포인터
    // user-event는 캡처 상실을 만들지 못한다.
    React.act(() => {
      handle.dispatchEvent(new PointerEvent("lostpointercapture", { bubbles: true, pointerId }));
    });
    expect(handle.hasAttribute("data-dragging")).toBe(false);
    expect(onLostPointerCapture).toHaveBeenCalledTimes(1);
    expect(handle.getAttribute("aria-valuenow")).toBe("60");
  });

  it("앱이 값을 받아들이지 않으면 aria-valuenow도 그대로다", async () => {
    const user = userEvent.setup();
    render(<ResizeHandle aria-label="분할" value={100} min={0} max={400} onValueChange={() => {}} />);
    const handle = screen.getByRole("separator");
    await user.pointer([{ ...press, target: handle }, { coords: { clientX: 160 } }, { keys: "[/MouseLeft]" }]);
    expect(handle.getAttribute("aria-valuenow")).toBe("100");
  });
});

it("퍼센트 분할 예제는 포인터 이동량만큼만 비율이 바뀐다", async () => {
  const user = userEvent.setup();
  // jsdom은 레이아웃이 없어 컨테이너 폭을 정해 준다.
  const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
  render(<GridSplit />);
  const handle = screen.getByRole("separator", { name: "열 비율 조절" });
  await user.pointer([
    { keys: "[MouseLeft>]", target: handle, coords: { clientX: 0 } },
    { coords: { clientX: 80 } },
    { keys: "[/MouseLeft]" },
  ]);
  expect(handle.getAttribute("aria-valuenow")).toBe("50");
  width.mockRestore();
});

describe("useResizeHandle 저수준 훅", () => {
  it("커스텀 요소에 handleProps를 바인딩해 동작을 그대로 사용할 수 있다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    function Custom() {
      const { handleProps } = useResizeHandle({
        orientation: "vertical",
        value: 50,
        min: 0,
        max: 100,
        step: 5,
        onValueChange,
        "aria-label": "커스텀 손잡이",
      });
      return <div {...handleProps} data-testid="custom-handle" />;
    }

    render(<Custom />);
    const handle = screen.getByTestId("custom-handle");

    expect(handle.getAttribute("role")).toBe("separator");
    expect(handle.getAttribute("aria-valuenow")).toBe("50");

    handle.focus();
    await user.keyboard("{ArrowRight}");
    expect(onValueChange).toHaveBeenCalledWith(55);
  });
});
