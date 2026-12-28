import type { CalendarDate } from "@internationalized/date";
import * as React from "react";

import { useLatestRef } from "../../internal/use-latest-ref";
import { ordered, type CalendarDays, type CalendarModel } from "./use-calendar";

/** 손가락이 이만큼 머물면 스크롤이 아니라 끌기로 본다. */
const TOUCH_DELAY_MS = 200;

/** 화면 낭독기가 대신 누른 것. 누른 자리나 힘이 없고, 곧바로 click이 따라온다. */
const isVirtual = (event: React.PointerEvent) =>
  (event.width === 0 && event.height === 0) ||
  (event.width === 1 && event.height === 1 && event.pressure === 0 && event.detail === 0 && event.pointerType === "mouse");

interface Press {
  /** 움직이지 않는 쪽. */
  from: CalendarDate;
  /** 마지막으로 가리킨 고를 수 있는 날. */
  at: CalendarDate;
  /** 누른 칸을 한 번이라도 벗어났다. */
  left: boolean;
  /** 이미 고른 기간의 한쪽 끝을 잡았다. `from`은 반대쪽 끝이다. */
  isEdge: boolean;
  /** 손가락이 머무는지 재는 중이다. */
  timer?: ReturnType<typeof setTimeout>;
}

interface RangePickOptions {
  model: CalendarModel;
  setAnchor: (date: CalendarDate | null) => void;
  /** 기간을 다 골랐다. */
  onRange: (range: CalendarDays) => void;
  /** 첫 날을 골랐다. 끌기는 놓을 때 부른다. */
  onStart: (date: CalendarDate) => void;
}

/** 두 번 누르기, 한 번에 끌기, 고른 기간의 끝 끌기를 기간 하나로 바꾼다. */
export function useRangePick(options: RangePickOptions) {
  // 누른 채 다시 그려져도 놓을 때는 지금의 함수를 부른다.
  const latest = useLatestRef(options);
  const press = React.useRef<Press | null>(null);
  /** 마지막으로 누른 것이 진짜 포인터다. 뒤따르는 click을 두 번 처리하지 않는다. */
  const isPointer = React.useRef(false);

  const focus = (date: CalendarDate) => {
    const { model } = latest.current;
    model.setFocused(date);
    model.setIsFocused(true);
  };
  const start = (date: CalendarDate) => {
    latest.current.setAnchor(date);
    focus(date);
    latest.current.onStart(date);
  };
  const finish = (from: CalendarDate, to: CalendarDate) => {
    latest.current.setAnchor(null);
    latest.current.onRange(ordered(from, to));
    focus(to);
  };
  const pick = (date: CalendarDate) => {
    const { anchor } = latest.current.model;
    if (anchor) finish(anchor, date);
    else start(date);
  };
  const take = () => {
    const taken = press.current;
    press.current = null;
    clearTimeout(taken?.timer);
    return taken;
  };

  React.useEffect(() => {
    const onUp = () => {
      const taken = take();
      if (!taken || taken.timer) return;
      // 칸 밖이나 고를 수 없는 날에 놓았다. 마지막으로 가리킨 날로 끝낸다.
      if (taken.isEdge || taken.at.compare(taken.from) !== 0) finish(taken.from, taken.at);
      else latest.current.onStart(taken.from);
    };
    const onCancel = () => {
      const taken = take();
      if (taken && !taken.timer) latest.current.setAnchor(null);
    };
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    return () => {
      take();
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    };
  }, []);

  return {
    pick,
    /** Escape. 고르던 첫 날을 버린다. */
    cancel: () => {
      take();
      latest.current.setAnchor(null);
    },
    /** 끄는 동안 페이지가 스크롤되지 않게 막는다. React는 touchmove를 막을 수 없는 방식으로 듣는다. */
    isDragging: () => Boolean(press.current && !press.current.timer),
    root: {
      onPointerDownCapture: (event: React.PointerEvent) => { isPointer.current = !isVirtual(event); },
      onClick: () => { isPointer.current = false; },
    },
    /** 고를 수 있는 칸에만 준다. 고를 수 없는 칸에서 놓으면 window가 처리한다. */
    cell: (date: CalendarDate) => ({
      onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
        if (event.button !== 0 || !isPointer.current || press.current) return;
        // 손가락은 누른 칸에 묶여 다른 칸으로 들어간 것을 모른다.
        if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
        const { anchor, days } = latest.current.model;
        if (anchor) return;
        const other = days?.start.compare(date) === 0 ? days.end : days?.end.compare(date) === 0 ? days.start : null;
        const begin = (from: CalendarDate, isEdge: boolean) => {
          press.current = { from, at: date, left: false, isEdge };
          latest.current.setAnchor(from);
          focus(date);
        };
        if (other) begin(other, true);
        else if (event.pointerType !== "touch") begin(date, false);
        else press.current = { from: date, at: date, left: false, isEdge: false, timer: setTimeout(() => begin(date, false), TOUCH_DELAY_MS) };
      },
      onPointerEnter: (event: React.PointerEvent) => {
        const { model } = latest.current;
        if (press.current) press.current.at = date;
        if (model.anchor && (event.pointerType !== "touch" || press.current)) model.setFocused(date);
      },
      onPointerLeave: () => {
        if (press.current?.timer) take();
        else if (press.current) press.current.left = true;
      },
      onPointerUp: (event: React.PointerEvent) => {
        if (event.button !== 0 || !isPointer.current) return;
        const taken = take();
        if (!taken) {
          if (latest.current.model.anchor) pick(date);
        } else if (taken.left) finish(taken.from, date);
        // 고른 기간의 끝을 그 자리에서 놓으면 거기서 새로 시작한다.
        else if (taken.timer || taken.isEdge) start(date);
        else latest.current.onStart(date);
      },
      onClick: () => { if (!isPointer.current) pick(date); },
    }),
  };
}

export type RangePick = ReturnType<typeof useRangePick>;
