import * as React from "react";
import { flushSync } from "react-dom";

import { prefersReducedMotion, springTiming } from "../internal/motion-tokens";
import { scrollerOf } from "../internal/scroller-of";
import { useLatestRef } from "../internal/use-latest-ref";

/**
 * 순서의 단일 소스는 DOM이다(roving-focus와 같다). 앱이 항목을 감싸거나 조건부로 그려도 따로 등록할 것이 없다.
 */
export const LIST = "[data-dds-sortable]";
const ITEM = "[data-dds-sortable-item]";
/** 이만큼 움직이기 전에는 끌기로 보지 않는다. */
export const THRESHOLD_PX = 4;
/** 스크롤 영역의 끝에서 이만큼 안에 들어오면 저절로 스크롤한다. */
const EDGE_PX = 48;
const MAX_SCROLL_PX = 14;
export const FLIP = "dds-sortable-flip";

/** 항목 안에 든 다른 Sortable의 항목은 뺀다. */
export const itemsOf = (list: HTMLElement | null): HTMLElement[] =>
  Array.from(list?.querySelectorAll<HTMLElement>(ITEM) ?? []).filter((item) => item.closest(LIST) === list);

export const sameItems = (a: readonly Element[], b: readonly Element[]) =>
  a.length === b.length && a.every((item, index) => item === b[index]);

/**
 * 끄는 항목이 쓸 면, 모서리, 경계를 읽어 둔다. 앱이 칠한 면은 색을 지키고, 비치는 면은 비워 두어 CSS가 뜬 면으로 채운다.
 * 항목을 꽉 채운 카드가 안에 있으면 그 모서리를 따른다. 모서리가 다르면 귀퉁이에 바탕이 삐져나온다.
 */
export function dressLifted(item: HTMLElement): string {
  const { width, height } = item.getBoundingClientRect();
  const fills = (child: Element) => {
    const box = child.getBoundingClientRect();
    return Math.abs(box.width - width) < 1 && Math.abs(box.height - height) < 1;
  };
  const { borderRadius, borderTopWidth } = getComputedStyle(Array.from(item.children).find(fills) ?? item);
  const face = getComputedStyle(item).backgroundColor;
  item.style.setProperty("--_radius", borderRadius);
  if (parseFloat(borderTopWidth) > 0) item.style.setProperty("--_edge", "transparent");
  // 계산된 색에 알파가 있으면 rgba()나 "/ 알파"로 적힌다.
  if (!/^rgba|\//.test(face)) item.style.setProperty("--_face", face);
  return borderRadius;
}

export function undressLifted(item: HTMLElement) {
  for (const name of ["--_radius", "--_edge", "--_face"]) item.style.removeProperty(name);
}

/** 스크롤 영역에서 화면에 보이는 위아래 끝. */
export function visibleEdges(scroller: HTMLElement) {
  if (scroller === document.scrollingElement) return { top: 0, bottom: window.innerHeight };
  const { top, bottom } = scroller.getBoundingClientRect();
  return { top: Math.max(0, top), bottom: Math.min(window.innerHeight, bottom) };
}

/** 끝에서 넘친 거리. 끝 가까이에서 집어 들기만 했거나 반대로 끄는 중이면 0이다. */
export const overshoot = (at: number, origin: number, min: number, max: number) =>
  at < origin ? Math.min(0, at - min - EDGE_PX) : Math.max(0, at - max + EDGE_PX);
export const scrollSpeed = (over: number) => Math.min(1, Math.max(-1, over / EDGE_PX)) * MAX_SCROLL_PX;

function autoScroll({ y, origin, item, lifted }: Drag) {
  const { scroller, limit } = lifted!;
  const { top, bottom } = visibleEdges(scroller);
  const over = overshoot(y, origin, top, bottom);
  if (over === 0) return;
  // 목록의 끝에 닿아 다 보이면 더 갈 곳이 없다.
  const box = item.getBoundingClientRect();
  if (Math.sign(over) === limit && (over < 0 ? box.top >= top : box.bottom <= bottom)) return;
  scroller.scrollBy({ top: scrollSpeed(over), behavior: "instant" });
}

interface Drag {
  pointerId: number;
  item: HTMLElement;
  items: HTMLElement[];
  index: number;
  to: number;
  /** 누른 자리와 지금 자리(화면 기준). */
  origin: number;
  y: number;
  lifted?: {
    scroller: HTMLElement;
    /** 목록의 위쪽을 0으로 둔 자리. 스크롤해도 바뀌지 않는다. */
    grab: number;
    tops: number[];
    bottoms: number[];
    /** 목록의 처음(-1)이나 끝(1)에 닿았는지. */
    limit: -1 | 0 | 1;
    frame: number;
    stopKeys: () => void;
  };
}

export function useSortable(listRef: React.RefObject<HTMLElement | null>, onMove: (from: number, to: number) => void) {
  const dragRef = React.useRef<Drag | null>(null);
  const onMoveRef = useLatestRef(onMove);

  /** 끌던 흔적을 지운다. 순서는 건드리지 않는다. */
  const clear = React.useCallback(() => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag?.lifted) return;
    cancelAnimationFrame(drag.lifted.frame);
    drag.lifted.stopKeys();
    listRef.current?.removeAttribute("data-sorting");
    drag.item.removeAttribute("data-dragging");
    undressLifted(drag.item);
    for (const item of drag.items) item.style.translate = "";
  }, [listRef]);

  /** 지금 보이는 자리에서 새 자리로 미끄러뜨리며 `update`를 반영한다. 앱이 순서를 바꾸지 않으면 제자리로 돌아간다. */
  const settle = React.useCallback(
    (update: () => void) => {
      const before = new Map(itemsOf(listRef.current).map((item) => [item, item.getBoundingClientRect().top]));
      for (const item of before.keys())
        for (const animation of item.getAnimations?.() ?? []) if (animation.id === FLIP) animation.cancel();
      const list = listRef.current;
      list?.setAttribute("data-settling", "");
      clear();
      flushSync(update);
      const after = new Map(itemsOf(listRef.current).map((item) => [item, item.getBoundingClientRect().top]));
      list?.removeAttribute("data-settling");
      if (prefersReducedMotion()) return;
      for (const [item, now] of after) {
        const delta = (before.get(item) ?? now) - now;
        if (Math.abs(delta) < 0.5) continue;
        item.animate?.([{ translate: `0 ${delta}px` }, { translate: "0 0" }], { ...springTiming(item, "spring"), id: FLIP });
      }
    },
    [listRef, clear],
  );

  /** 옮겨졌으면 true. */
  const move = React.useCallback(
    (item: HTMLElement, from: number, to: number): boolean => {
      settle(() => {
        if (from !== to) onMoveRef.current(from, to);
      });
      return from !== to && itemsOf(listRef.current).indexOf(item) === to;
    },
    [settle, onMoveRef, listRef],
  );

  const place = (drag: Drag) => {
    const { lifted, items, index } = drag;
    const list = listRef.current;
    if (!lifted || !list) return;
    const { tops, bottoms, grab } = lifted;
    const last = items.length - 1;
    // 목록 밖으로는 나가지 않는다. 어디에 놓일지가 늘 목록 안에 보인다.
    const [min, max] = [tops[0]! - tops[index]!, bottoms[last]! - bottoms[index]!];
    const delta = Math.min(max, Math.max(min, drag.y - list.getBoundingClientRect().top - grab));
    lifted.limit = delta === min ? -1 : delta === max ? 1 : 0;
    const center = (at: number) => (tops[at]! + bottoms[at]!) / 2;
    let to = index;
    while (to < last && bottoms[index]! + delta > center(to + 1)) to++;
    while (to > 0 && tops[index]! + delta < center(to - 1)) to--;
    drag.item.style.translate = `0 ${delta}px`;
    if (to === drag.to) return;
    drag.to = to;
    // 자리 하나의 크기 — 높이가 서로 달라도 간격까지 맞는다.
    const step = index < last ? tops[index + 1]! - tops[index]! : bottoms[index]! - bottoms[index - 1]!;
    items.forEach((item, at) => {
      if (at === index) return;
      item.style.translate = at > index && at <= to ? `0 ${-step}px` : at < index && at >= to ? `0 ${step}px` : "";
    });
  };

  const lift = (drag: Drag, onEscape: () => void) => {
    const list = listRef.current!;
    const listTop = list.getBoundingClientRect().top;
    const rects = drag.items.map((item) => item.getBoundingClientRect());
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // 창 안의 목록이면 창까지 닫히지 않게 먼저 받는다.
      event.preventDefault();
      event.stopPropagation();
      onEscape();
    };
    window.addEventListener("keydown", onKey, true);
    drag.lifted = {
      scroller: scrollerOf(list),
      grab: drag.origin - listTop,
      tops: rects.map((rect) => rect.top - listTop),
      bottoms: rects.map((rect) => rect.bottom - listTop),
      limit: 0,
      frame: 0,
      stopKeys: () => window.removeEventListener("keydown", onKey, true),
    };
    dressLifted(drag.item);
    list.setAttribute("data-sorting", "");
    drag.item.setAttribute("data-dragging", "");
    // 포인터가 멈춰 있어도 스크롤은 이어져야 한다.
    const tick = () => {
      if (dragRef.current !== drag || !drag.lifted) return;
      place(drag);
      autoScroll(drag);
      drag.lifted.frame = requestAnimationFrame(tick);
    };
    tick();
  };

  /** 손잡이에 다는 포인터 처리. `onMoved`는 순서가 실제로 바뀌었을 때만 부른다. */
  const handlers = (disabled: boolean, onMoved: (to: number, total: number) => void) => {
    const finish = (commit: boolean) => {
      const drag = dragRef.current;
      if (!drag) return;
      if (!drag.lifted) return clear();
      if (move(drag.item, drag.index, commit ? drag.to : drag.index)) onMoved(drag.to, drag.items.length);
    };
    return {
      onPointerDown(event: React.PointerEvent<HTMLElement>) {
        const item = event.currentTarget.closest<HTMLElement>(ITEM);
        const items = itemsOf(listRef.current);
        const index = item ? items.indexOf(item) : -1;
        if (disabled || event.button !== 0 || dragRef.current || !item || index < 0 || items.length < 2) return;
        // 손잡이가 작아 문턱을 넘기 전에 포인터가 밖으로 나간다 — 누르는 즉시 잡는다.
        event.currentTarget.setPointerCapture?.(event.pointerId);
        dragRef.current = { pointerId: event.pointerId, item, items, index, to: index, origin: event.clientY, y: event.clientY };
      },
      onPointerMove(event: React.PointerEvent<HTMLElement>) {
        const drag = dragRef.current;
        if (!drag || drag.pointerId !== event.pointerId) return;
        if (event.buttons === 0) return finish(false);
        drag.y = event.clientY;
        if (!drag.lifted && Math.abs(drag.y - drag.origin) >= THRESHOLD_PX) lift(drag, () => finish(false));
      },
      onPointerUp(event: React.PointerEvent<HTMLElement>) {
        const drag = dragRef.current;
        if (!drag || drag.pointerId !== event.pointerId) return;
        // 마지막 프레임보다 늦게 온 자리까지 반영하고 놓는다.
        drag.y = event.clientY;
        place(drag);
        finish(true);
      },
      onPointerCancel: () => finish(false),
      onLostPointerCapture: () => finish(false),
    };
  };

  const dragging = React.useCallback(() => dragRef.current !== null, []);
  /** 끄는 동안 항목이 늘거나 빠지면 재어 둔 자리가 틀린다. 놓지 않고 그만둔다. */
  const checkItems = React.useCallback(
    (items: readonly HTMLElement[]) => {
      if (dragRef.current && !sameItems(dragRef.current.items, items)) clear();
    },
    [clear],
  );
  React.useEffect(() => clear, [clear]);

  return { handlers, move, dragging, checkItems };
}
