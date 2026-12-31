import * as React from "react";

import { useIsomorphicLayoutEffect } from "./tween";
import type { ChartRange, ChartRangeProps } from "./types";

/** 마우스가 이만큼 움직이면 끌기다. 손가락은 떨림이 커서 더 넉넉하다. */
const SLOP = { mouse: 4, touch: 10 };

const between = (a: number, b: number): ChartRange => ({ start: Math.min(a, b), end: Math.max(a, b) });

/** 고른 구간. 데이터가 바뀌어 번호가 넘치면 고르지 않은 것으로 본다. */
export function useRange({ range, onRangeChange }: ChartRangeProps, count: number) {
  const [own, setOwn] = React.useState<ChartRange | null>(null);
  const given = range === undefined ? own : range;
  const saved = onRangeChange && given && given.start >= 0 && given.start <= given.end && given.end < count ? given : null;
  return {
    range: saved,
    set: (next: ChartRange | null) => {
      if (next?.start === saved?.start && next?.end === saved?.end) return;
      setOwn(next);
      onRangeChange?.(next);
    },
  };
}

export interface RangeSelect {
  range: ChartRange | null;
  set: (range: ChartRange | null) => void;
  /** 바뀐 구간을 읽는 문구. */
  say: (range: ChartRange) => string;
  /** 손가락으로 시작을 누른 뒤 보이는 문구. */
  endHint: string;
}

/** 끌기, 두 번 누르기, Shift+클릭, Shift+화살표를 구간 하나로 바꾼다. `pick`은 포인터가 그림 밖이면 가까운 끝을 준다. */
export function useRangeGesture(select: RangeSelect | undefined, count: number, pick: (event: React.PointerEvent<HTMLDivElement>) => number | null, speak: (text: string) => void) {
  /** 끄는 동안의 구간. 놓을 때 한 번만 알린다. */
  const [draft, setDraft] = React.useState<ChartRange | null>(null);
  /** 손가락으로 누른 시작. */
  const [first, setFirst] = React.useState<number | null>(null);
  /** Shift로 넓힐 때 움직이지 않는 쪽. */
  const origin = React.useRef<number | null>(null);
  const press = React.useRef<{ id: number; index: number; x: number; y: number; moved: boolean } | null>(null);

  // 항목 수가 바뀌면 잡아 둔 번호가 다른 항목이거나 없는 항목이다.
  useIsomorphicLayoutEffect(() => {
    press.current = null;
    origin.current = null;
    setDraft(null);
    setFirst(null);
  }, [count]);

  const commit = (range: ChartRange | null) => {
    setDraft(null);
    setFirst(null);
    select?.set(range);
    if (range) speak(select!.say(range));
  };
  const cancel = () => {
    if (!press.current) return false;
    press.current = null;
    setDraft(null);
    return true;
  };

  return {
    range: draft ?? (first === null ? select?.range ?? null : between(first, first)),
    dragging: draft !== null,
    waiting: first !== null,
    /** 키보드로 옮긴 자리. Shift면 구간을 넓히고 true를 준다. */
    move: (from: number | null, next: number, shift: boolean) => {
      if (!select || !shift) {
        origin.current = next;
        return false;
      }
      if (origin.current === null || !select.range) origin.current = from ?? next;
      commit(between(origin.current, next));
      return true;
    },
    /** Escape. 끌기나 구간을 풀었으면 true다. */
    clear: () => {
      if (cancel()) return true;
      if (first === null && !select?.range) return false;
      commit(null);
      return true;
    },
    leave: () => {
      origin.current = null;
      setFirst(null);
    },
    handlers: select && {
      onMouseDown: (event: React.MouseEvent<HTMLDivElement>) => {
        // 그림 밖까지 끌면 Safari가 다른 글자를 선택한다. 기본 동작을 막으면 초점도 막히므로 직접 준다.
        event.preventDefault();
        event.currentTarget.focus({ preventScroll: true });
        // 스크립트로 준 포커스는 마우스로 눌러도 링이 그려질 수 있다. `focusVisible: false`는 Chromium에서 키를 눌러도 링이 돌아오지 않는다.
        event.currentTarget.setAttribute("data-pressed", "");
      },
      onKeyDownCapture: unpress,
      onBlurCapture: unpress,
      onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => {
        if (event.button !== 0 || press.current) return;
        const index = pick(event);
        if (index === null) return;
        const mouse = event.pointerType === "mouse";
        if (mouse && event.shiftKey && origin.current !== null) {
          commit(between(origin.current, index));
          return;
        }
        press.current = { id: event.pointerId, index, x: event.clientX, y: event.clientY, moved: false };
        // 그림 밖으로 나가도 끌기가 이어진다. 손가락은 페이지를 스크롤할 수 있게 잡지 않는다.
        if (mouse) event.currentTarget.setPointerCapture?.(event.pointerId);
      },
      onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => {
        const start = press.current;
        if (start?.id !== event.pointerId) return;
        const mouse = event.pointerType === "mouse";
        if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > SLOP[mouse ? "mouse" : "touch"]) start.moved = true;
        const index = start.moved && mouse ? pick(event) : null;
        if (index !== null) setDraft(between(start.index, index));
      },
      onPointerUp: (event: React.PointerEvent<HTMLDivElement>) => {
        const start = press.current;
        if (start?.id !== event.pointerId) return;
        press.current = null;
        if (event.pointerType === "mouse") {
          origin.current = start.index;
          commit(start.moved ? between(start.index, pick(event) ?? start.index) : null);
        } else if (!start.moved) {
          // 손가락으로 끄는 것은 페이지 스크롤과 값 보기에 쓴다. 구간은 두 번 눌러 고른다.
          if (first !== null) commit(between(first, start.index));
          else if (select.range) commit(null);
          else setFirst(start.index);
        }
      },
      onPointerCancel: cancel,
      onLostPointerCapture: cancel,
    },
  };
}

const unpress = (event: React.SyntheticEvent<HTMLDivElement>) => event.currentTarget.removeAttribute("data-pressed");

/** 구간의 옅은 바탕과 양 끝의 선. */
export const RangeBand = ({ left, right, top, bottom }: { left: number; right: number; top: number; bottom: number }) => (
  <g className="dds-chart__range">
    <rect x={left} y={top} width={Math.max(0, right - left)} height={bottom - top} />
    <line x1={left} x2={left} y1={top} y2={bottom} />
    <line x1={right} x2={right} y1={top} y2={bottom} />
  </g>
);
