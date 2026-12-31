import * as React from "react";

import { holdSelection } from "../internal/hold-selection";

export interface UseResizeHandleOptions {
  /** 구분선 방향. vertical: 세로 손잡이(가로 조절), horizontal: 가로 손잡이(세로 조절). 기본값 "vertical" */
  orientation?: "vertical" | "horizontal";
  /** 제어되는 현재 값 */
  value: number;
  /** 허용 최소값 */
  min: number;
  /** 허용 최대값 */
  max: number;
  /** 키보드 화살표 입력 시 1회 증감량. 기본값 1 */
  step?: number;
  /** 시작 값과 포인터 이동 px를 값 단위로 환산한다. null이면 해당 이동을 무시한다. */
  fromDrag?: (startValue: number, deltaPixels: number) => number | null;
  /** 값이 변경되었을 때 호출되는 콜백 */
  onValueChange: (value: number) => void;
  /** 조절이 끝나 값이 달라졌을 때 한 번 호출된다. 끌기는 놓을 때, 키보드는 누를 때마다. 취소하면 호출되지 않는다. */
  onValueCommit?: (value: number) => void;
  /** 더블클릭 또는 Enter/Space 키 입력 시 기본값 복원을 위한 콜백 */
  onReset?: () => void;
  /** 비활성화 여부 */
  disabled?: boolean;
  /** 스크린 리더용 접근성 라벨 */
  "aria-label"?: string;
  /** 스크린 리더용 접근성 라벨 참조 ID */
  "aria-labelledby"?: string;
}

export interface UseResizeHandleReturn {
  handleProps: React.HTMLAttributes<HTMLDivElement> & {
    role: "separator";
    tabIndex: number;
    "aria-orientation": "vertical" | "horizontal";
    "aria-valuenow": number;
    "aria-valuemin": number;
    "aria-valuemax": number;
    "aria-disabled"?: boolean;
    "aria-label"?: string;
    "aria-labelledby"?: string;
    "data-orientation": "vertical" | "horizontal";
    "data-dragging"?: boolean | string;
    "data-disabled"?: boolean | string;
  };
  /** 현재 포인터 드래그 중인지 여부 */
  isDragging: boolean;
}

export function clampResizeValue(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * 분할 화면 조절 손잡이의 포인터 캡처, 키보드 조작, ARIA separator 계약을 다루는 저수준 훅.
 */
export function useResizeHandle(options: UseResizeHandleOptions): UseResizeHandleReturn {
  const {
    orientation = "vertical",
    value,
    min,
    max,
    step = 1,
    onValueChange,
    onReset,
    disabled = false,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledby,
  } = options;

  const [isDragging, setIsDragging] = React.useState(false);

  // 이벤트 핸들러 클로저에서 최신 options 값을 안전하게 참조하기 위한 ref
  const optionsRef = React.useRef(options);
  optionsRef.current = options;

  const dragStateRef = React.useRef<{
    startX: number;
    startY: number;
    startValue: number;
    lastValue: number;
    hasMoved: boolean;
    pointerId: number;
  } | null>(null);

  /** 드래그가 남긴 값을 확정한다. 시작 값과 같으면 확정할 것이 없다. */
  const commitDrag = React.useCallback((state: typeof dragStateRef.current) => {
    if (state && state.lastValue !== state.startValue) optionsRef.current.onValueCommit?.(state.lastValue);
  }, []);

  // 드래그 중에 잠기면 그 자리에서 끝낸다.
  React.useEffect(() => {
    if (!disabled) return;
    const state = dragStateRef.current;
    dragStateRef.current = null;
    setIsDragging(false);
    commitDrag(state);
  }, [disabled, commitDrag]);

  const handlePointerDown = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      // 주 버튼(좌클릭)만 드래그를 시작하고, 비활성 상태에서는 포인터 조작을 차단한다.
      if (disabled || event.button !== 0) return;
      // 두 번째 손가락은 무시한다. 같은 포인터면 up을 놓친 것이라 다시 시작한다.
      if (dragStateRef.current && dragStateRef.current.pointerId !== event.pointerId) return;
      commitDrag(dragStateRef.current);

      try {
        event.currentTarget.setPointerCapture?.(event.pointerId);
      } catch {
        /* jsdom 등 포인터 캡처 미지원 환경 대응 */
      }

      holdSelection();
      // 초점은 브라우저가 누를 때 주는 것에 맡긴다. 여기서 focus()를 부르면 마우스로 끌어도 키보드용 링이 그려진다.
      dragStateRef.current = {
        startX: event.clientX,
        startY: event.clientY,
        startValue: value,
        lastValue: value,
        hasMoved: false,
        pointerId: event.pointerId,
      };
      setIsDragging(true);
    },
    [disabled, value, commitDrag],
  );

  const handlePointerMove = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const state = dragStateRef.current;
      if (state?.pointerId !== event.pointerId) return;

      const {
        orientation: currentOrientation = "vertical",
        min: currentMin,
        max: currentMax,
        onValueChange: currentOnValueChange,
        fromDrag,
      } = optionsRef.current;

      const delta =
        currentOrientation === "vertical"
          ? event.clientX - state.startX
          : event.clientY - state.startY;

      if (delta === 0 && !state.hasMoved) return;
      const converted = fromDrag ? fromDrag(state.startValue, delta) : state.startValue + delta;
      if (converted === null || !Number.isFinite(converted)) return;
      state.hasMoved = true;
      // aria-valuenow는 소비자가 받아들인 value로 렌더가 갱신한다.
      state.lastValue = clampResizeValue(converted, currentMin, currentMax);
      currentOnValueChange(state.lastValue);
    },
    [],
  );

  const releasePointer = React.useCallback((element: HTMLDivElement) => {
    const pointerId = dragStateRef.current?.pointerId;
    dragStateRef.current = null;
    setIsDragging(false);
    try {
      if (pointerId !== undefined && element.hasPointerCapture?.(pointerId)) {
        element.releasePointerCapture(pointerId);
      }
    } catch {
      /* jsdom 등 대응 */
    }
  }, []);

  /** up뿐 아니라 캡처를 잃은 때도 부른다 — 상태가 남으면 다음 손가락이 드래그를 시작하지 못한다. */
  const handlePointerEnd = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const state = dragStateRef.current;
      if (state?.pointerId !== event.pointerId) return;
      releasePointer(event.currentTarget);
      commitDrag(state);
      // 이동량이 0인 단순 클릭은 값을 확정 변경하지 않고 double click 이벤트가 발생할 수 있도록 둔다.
    },
    [releasePointer, commitDrag],
  );

  // 스펙 요구사항: 취소하면 드래그 직전의 확정 값으로 복구한다.
  const cancelDrag = React.useCallback(
    (element: HTMLDivElement) => {
      const state = dragStateRef.current;
      if (!state) return;
      optionsRef.current.onValueChange(state.startValue);
      releasePointer(element);
    },
    [releasePointer],
  );

  const handlePointerCancel = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (dragStateRef.current?.pointerId === event.pointerId) cancelDrag(event.currentTarget);
    },
    [cancelDrag],
  );

  const handleDoubleClick = React.useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (disabled) return;
      // 더블클릭 시 기본값 복원 콜백 실행
      onReset?.();
    },
    [disabled, onReset],
  );

  const handleKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (disabled) return;

      if (event.key === "Escape" && dragStateRef.current) {
        event.preventDefault();
        // 드래그만 취소하고 바깥 Dialog·Popover는 닫지 않는다.
        event.stopPropagation();
        cancelDrag(event.currentTarget);
        return;
      }

      const {
        orientation: currentOrientation = "vertical",
        min: currentMin,
        max: currentMax,
        step: currentStep = 1,
        onValueChange: currentOnValueChange,
        onValueCommit,
        onReset: currentOnReset,
      } = optionsRef.current;
      const change = (next: number) => {
        currentOnValueChange(next);
        // 끄는 중의 키 입력은 놓을 때 함께 확정한다 — 바로 확정하면 Escape로 되돌릴 수 없다.
        if (dragStateRef.current) dragStateRef.current.lastValue = next;
        else if (next !== value) onValueCommit?.(next);
      };

      const isVertical = currentOrientation === "vertical";
      // 포인터와 같은 방향 — 오른쪽·아래로 끌면 값이 커진다.
      const isDecrease = isVertical ? event.key === "ArrowLeft" : event.key === "ArrowUp";
      const isIncrease = isVertical ? event.key === "ArrowRight" : event.key === "ArrowDown";

      if (isDecrease) {
        event.preventDefault();
        change(clampResizeValue(value - currentStep, currentMin, currentMax));
      } else if (isIncrease) {
        event.preventDefault();
        change(clampResizeValue(value + currentStep, currentMin, currentMax));
      } else if (event.key === "Home") {
        event.preventDefault();
        change(currentMin);
      } else if (event.key === "End") {
        event.preventDefault();
        change(currentMax);
      } else if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
        if (currentOnReset) {
          event.preventDefault();
          releasePointer(event.currentTarget);
          currentOnReset();
        }
      }
    },
    [disabled, value, cancelDrag, releasePointer],
  );

  return {
    handleProps: {
      role: "separator",
      tabIndex: disabled ? -1 : 0,
      "aria-orientation": orientation,
      "aria-valuenow": Math.round(value),
      "aria-valuemin": min,
      "aria-valuemax": max,
      "aria-disabled": disabled ? true : undefined,
      "aria-label": ariaLabel,
      "aria-labelledby": ariaLabelledby,
      "data-orientation": orientation,
      "data-dragging": isDragging ? "" : undefined,
      "data-disabled": disabled ? "" : undefined,
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerEnd,
      onLostPointerCapture: handlePointerEnd,
      onPointerCancel: handlePointerCancel,
      onDoubleClick: handleDoubleClick,
      onKeyDown: handleKeyDown,
    },
    isDragging,
  };
}
