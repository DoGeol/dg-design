import * as React from "react";
import { flushSync } from "react-dom";

import { holdSelection } from "../internal/hold-selection";
import { prefersReducedMotion, springTiming, tokenTiming } from "../internal/motion-tokens";
import { scrollerOf } from "../internal/scroller-of";
import { useLatestRef } from "../internal/use-latest-ref";
import { dressLifted, itemsOf, sameItems, undressLifted } from "./use-sortable";

const LIST = "[data-dds-sortable]";
const FLIP = "dds-sortable-flip";
/** 이만큼 움직이기 전에는 누르기로 본다. 카드 안의 버튼과 링크가 그대로 눌린다. */
const THRESHOLD_PX = 4;
const EDGE_PX = 48;
const MAX_SCROLL_PX = 14;

/** 어느 목록의 몇 번째인지. `index`는 0부터 세고, 옮기는 항목을 뺀 뒤의 자리다. */
export interface SortablePosition {
  list: string;
  index: number;
}

interface Drag {
  item: HTMLElement;
  label: string;
  from: SortablePosition;
  to: SortablePosition;
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  stop: () => void;
  lifted?: {
    /** 놓일 자리를 차지하는 빈 칸. React가 모르는 요소라 반드시 우리가 치운다. */
    slot: HTMLElement;
    /** 누른 자리와 카드 왼쪽 위의 거리. */
    grabX: number;
    grabY: number;
    left: number;
    top: number;
    frame: number;
    snapshot: Map<HTMLElement, HTMLElement[]>;
    /** 가로로 넘기는 상자의 스냅은 저절로 넘기기와 싸운다. 끄는 동안만 끈다. */
    unsnap: () => void;
  };
}

export const listName = (list: HTMLElement): string =>
  list.getAttribute("aria-label") ??
  (list.getAttribute("aria-labelledby") ?? "")
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" ")
    .trim();

function rowScrollerOf(element: HTMLElement): HTMLElement | undefined {
  for (let node = element.parentElement; node && node !== document.body; node = node.parentElement) {
    if (node.scrollWidth > node.clientWidth && /auto|scroll/.test(getComputedStyle(node).overflowX)) return node;
  }
  return undefined;
}

const speed = (over: number) => Math.min(1, Math.max(-1, over / EDGE_PX)) * MAX_SCROLL_PX;
/** 끝에서 넘친 거리. 끝 가까이에서 집어 들기만 했거나 반대로 끄는 중이면 0이다. */
const overshoot = (at: number, origin: number, min: number, max: number) =>
  at < origin ? Math.min(0, at - min - EDGE_PX) : Math.max(0, at - max + EDGE_PX);

function autoScroll({ x, y, startX, startY }: Drag, list: HTMLElement) {
  const box = list.getBoundingClientRect();
  const scroller = scrollerOf(list);
  const page = scroller === document.scrollingElement;
  const view = scroller.getBoundingClientRect();
  const top = page ? 0 : Math.max(0, view.top);
  const bottom = page ? window.innerHeight : Math.min(window.innerHeight, view.bottom);
  const down = overshoot(y, startY, top, bottom);
  // 목록의 끝이 보이면 더 갈 곳이 없다.
  if (down < 0 ? box.top < top : down > 0 && box.bottom > bottom) scroller.scrollBy({ top: speed(down), behavior: "instant" });

  const row = rowScrollerOf(list);
  if (!row) return;
  const { left, right } = row.getBoundingClientRect();
  const across = overshoot(x, startX, Math.max(0, left), Math.min(window.innerWidth, right));
  if (across !== 0) row.scrollBy({ left: speed(across), behavior: "instant" });
}

/** 움직이는 중에도 배치된 자리를 돌려준다. */
function layoutCenter(item: HTMLElement): number {
  const { top, height } = item.getBoundingClientRect();
  const moving = item.getAnimations?.().some((animation) => animation.id === FLIP);
  return top + height / 2 - (moving ? parseFloat(getComputedStyle(item).translate.split(" ")[1] ?? "") || 0 : 0);
}

/**
 * 여러 목록 사이로 옮긴다. 순서와 목록의 단일 소스는 DOM이다.
 * 한 목록(use-sortable)과 달리 카드가 목록 밖으로 나가므로, 카드는 화면에 띄우고 놓일 자리는 빈 칸으로 벌린다.
 */
export function useSortableGroup(
  onMove: (from: SortablePosition, to: SortablePosition) => void,
  onMoved: (label: string, list: HTMLElement, position: number, total: number, crossed: boolean) => void,
) {
  const listsRef = React.useRef(new Map<HTMLElement, string>());
  const dragRef = React.useRef<Drag | null>(null);
  const latest = useLatestRef({ onMove, onMoved });
  /** 목록이 늘고 줄면 "다른 목록으로" 항목을 다시 그린다. */
  const [version, bump] = React.useReducer((count: number) => count + 1, 0);

  const engine = React.useMemo(() => {
    const lists = () =>
      [...listsRef.current.keys()].sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    const listOf = (id: string) => lists().find((list) => listsRef.current.get(list) === id);
    const accepts = (list: HTMLElement) => !list.hasAttribute("data-disabled");
    const allItems = () => lists().flatMap((list) => itemsOf(list));

    const positionOf = (item: HTMLElement): SortablePosition | undefined => {
      const list = item.closest<HTMLElement>(LIST);
      const id = list ? listsRef.current.get(list) : undefined;
      return list && id !== undefined ? { list: id, index: itemsOf(list).indexOf(item) } : undefined;
    };

    /** 지금 보이는 자리에서 새 자리로 미끄러뜨린다. `starts`는 앞 자리를 따로 정한다. */
    const flip = (update: () => void, curve: "spring" | "base", starts?: () => [HTMLElement, DOMRect] | undefined) => {
      const before = new Map(allItems().map((item) => [item, item.getBoundingClientRect()]));
      update();
      const start = starts?.();
      if (start) before.set(...start);
      const reduced = prefersReducedMotion();
      for (const item of allItems()) {
        for (const animation of item.getAnimations?.() ?? []) if (animation.id === FLIP) animation.cancel();
        const from = before.get(item);
        if (!from || reduced || item.hasAttribute("data-flying")) continue;
        const to = item.getBoundingClientRect();
        const [x, y] = [from.left - to.left, from.top - to.top];
        if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) continue;
        const timing = curve === "spring" ? springTiming(item, "spring") : tokenTiming(item, "base");
        item.animate?.([{ translate: `${x}px ${y}px` }, { translate: "0 0" }], { ...timing, id: FLIP });
      }
    };

    /** 끌던 흔적을 지운다. 순서는 건드리지 않는다. */
    const clear = () => {
      const drag = dragRef.current;
      dragRef.current = null;
      if (!drag) return;
      drag.stop();
      const { item, lifted } = drag;
      if (!lifted) return;
      cancelAnimationFrame(lifted.frame);
      lifted.slot.remove();
      lifted.unsnap();
      item.removeAttribute("data-dragging");
      item.removeAttribute("data-flying");
      item.removeAttribute("popover");
      undressLifted(item);
      for (const name of ["--_x", "--_y", "--_w", "--_h"]) item.style.removeProperty(name);
      for (const list of lists()) {
        list.removeAttribute("data-sorting");
        list.removeAttribute("data-over");
      }
    };

    /** 앱에 알리고 새 자리로 보낸다. 앱이 바꾸지 않으면 제자리로 돌아간다. 옮겨졌으면 true. */
    const settle = (item: HTMLElement, label: string, from: SortablePosition, to: SortablePosition, focus: boolean): boolean => {
      const [source, target] = [listOf(from.list), listOf(to.list)];
      if (!source || !target) {
        clear();
        return false;
      }
      const start = item.getBoundingClientRect();
      const crossed = source !== target;
      const total = itemsOf(target).length;
      const changed = crossed || from.index !== to.index;
      let landed: HTMLElement | undefined;
      flip(
        () => {
          clear();
          // 목록의 늘고 주는 움직임(motion="auto")은 이 표시가 있으면 쉰다.
          for (const list of [source, target]) list.setAttribute("data-sorting", "");
          if (changed) flushSync(() => latest.current.onMove(from, to));
          // 그 움직임은 바뀐 것을 마이크로태스크로 전해 듣는다. 그 뒤에 표시를 뗀다.
          queueMicrotask(() => {
            for (const list of [source, target]) list.removeAttribute("data-sorting");
          });
          if (!changed) return;
          const at = itemsOf(target)[to.index];
          // 목록을 건너면 React가 항목을 새로 만든다. 원래 것이 빠지고 하나 늘었으면 그 자리의 것이 옮긴 항목이다.
          if (crossed ? !source.contains(item) && itemsOf(target).length === total + 1 : at === item) landed = at;
        },
        "spring",
        () => (landed ? [landed, start] : undefined),
      );
      if (!landed) return false;
      if (crossed && focus) {
        const next = landed.querySelector<HTMLElement>("[data-dds-sortable-handle]") ?? landed.querySelector<HTMLElement>("button, a[href], input, [tabindex]");
        next?.focus({ preventScroll: true });
      }
      latest.current.onMoved(label, target, to.index + 1, itemsOf(target).length, crossed);
      return true;
    };

    /** 놓일 자리를 정한다. 손이 있는 칸을 먼저 보고, 그 안에서 카드 가운데의 높이를 견준다. */
    const place = (drag: Drag) => {
      const { item, lifted, x, y } = drag;
      if (!lifted) return;
      // 조상에 transform이 있으면 fixed의 기준이 화면이 아니다. 놓인 자리를 재어 모자란 만큼 옮긴다.
      const now = item.getBoundingClientRect();
      lifted.left += x - lifted.grabX - now.left;
      lifted.top += y - lifted.grabY - now.top;
      item.style.setProperty("--_x", `${lifted.left}px`);
      item.style.setProperty("--_y", `${lifted.top}px`);

      let over: HTMLElement | undefined;
      let best = [Infinity, Infinity];
      for (const list of lists()) {
        if (!accepts(list)) continue;
        const box = list.getBoundingClientRect();
        const far = [Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom)];
        if (far[0]! < best[0]! || (far[0] === best[0] && far[1]! < best[1]!)) [over, best] = [list, far];
      }
      if (!over) return;
      const center = y - lifted.grabY + now.height / 2;
      const rest = itemsOf(over).filter((other) => other !== item);
      const index = rest.filter((other) => layoutCenter(other) < center).length;
      const id = listsRef.current.get(over)!;
      if (id === drag.to.list && index === drag.to.index) return over;
      drag.to = { list: id, index };
      for (const list of lists()) list.toggleAttribute("data-over", list === over);
      const target = over;
      flip(() => {
        const next = rest[index];
        if (next) next.before(lifted.slot);
        else if (rest.length) rest.at(-1)!.after(lifted.slot);
        else target.append(lifted.slot);
      }, "base");
      return over;
    };

    const lift = (drag: Drag) => {
      const { item } = drag;
      const rect = item.getBoundingClientRect();
      const slot = document.createElement("li");
      slot.className = "dds-sortable__slot";
      slot.setAttribute("aria-hidden", "true");
      slot.style.height = `${rect.height}px`;
      slot.style.borderRadius = dressLifted(item);
      const list = listOf(drag.from.list)!;
      const row = rowScrollerOf(list);
      const snap = row?.style.scrollSnapType ?? "";
      if (row) row.style.scrollSnapType = "none";
      drag.lifted = {
        slot,
        grabX: drag.startX - rect.left,
        grabY: drag.startY - rect.top,
        left: 0,
        top: 0,
        frame: 0,
        snapshot: new Map(lists().map((each) => [each, itemsOf(each)])),
        unsnap: () => {
          if (row) row.style.scrollSnapType = snap;
        },
      };
      window.getSelection()?.removeAllRanges();
      item.before(slot);
      for (const [name, value] of [["--_x", 0], ["--_y", 0], ["--_w", rect.width], ["--_h", rect.height]] as const) {
        item.style.setProperty(name, `${value}px`);
      }
      item.setAttribute("data-dragging", "");
      item.setAttribute("data-flying", "");
      for (const each of lists()) each.setAttribute("data-sorting", "");
      list.setAttribute("data-over", "");
      if (item.showPopover) {
        item.setAttribute("popover", "manual");
        item.showPopover();
      }
      // 포인터가 멈춰 있어도 스크롤은 이어져야 한다.
      const tick = () => {
        if (dragRef.current !== drag || !drag.lifted) return;
        const over = place(drag);
        if (over) autoScroll(drag, over);
        drag.lifted.frame = requestAnimationFrame(tick);
      };
      tick();
    };

    const finish = (commit: boolean) => {
      const drag = dragRef.current;
      if (!drag) return;
      if (!drag.lifted) return clear();
      const { item, label, from, to } = drag;
      settle(item, label, from, commit ? to : from, item.contains(document.activeElement));
    };

    const start = (event: React.PointerEvent, item: HTMLElement | null, label: string) => {
      const from = item ? positionOf(item) : undefined;
      if (!item || !from || event.button !== 0 || !event.isPrimary || dragRef.current || !accepts(listOf(from.list)!)) return;
      const move = (next: PointerEvent) => {
        const drag = dragRef.current;
        if (!drag || next.pointerId !== drag.pointerId) return;
        // 창 밖에서 놓은 뒤 돌아왔다.
        if (next.buttons === 0) return finish(false);
        [drag.x, drag.y] = [next.clientX, next.clientY];
        if (!drag.lifted && Math.hypot(drag.x - drag.startX, drag.y - drag.startY) >= THRESHOLD_PX) lift(drag);
      };
      const up = (next: PointerEvent) => {
        const drag = dragRef.current;
        if (!drag || next.pointerId !== drag.pointerId) return;
        if (drag.lifted) {
          // 마지막 프레임보다 늦게 온 자리까지 반영하고 놓는다.
          [drag.x, drag.y] = [next.clientX, next.clientY];
          place(drag);
          // 끌고 놓은 것은 누른 것이 아니다. 카드 안의 링크나 버튼이 눌리지 않게 바로 뒤에 오는 click을 버린다.
          const swallow = (click: MouseEvent) => {
            click.preventDefault();
            click.stopPropagation();
          };
          window.addEventListener("click", swallow, { capture: true, once: true });
          setTimeout(() => window.removeEventListener("click", swallow, true));
        }
        finish(true);
      };
      const cancel = (next: PointerEvent) => {
        if (next.pointerId === dragRef.current?.pointerId) finish(false);
      };
      const escape = (next: KeyboardEvent) => {
        if (next.key !== "Escape" || !dragRef.current?.lifted) return;
        // 창 안의 목록이면 창까지 닫히지 않게 먼저 받는다.
        next.preventDefault();
        next.stopPropagation();
        finish(false);
      };
      holdSelection();
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", cancel);
      window.addEventListener("keydown", escape, true);
      dragRef.current = {
        item,
        label,
        from,
        to: from,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        x: event.clientX,
        y: event.clientY,
        stop: () => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
          window.removeEventListener("pointercancel", cancel);
          window.removeEventListener("keydown", escape, true);
        },
      };
    };

    /** 키보드·버튼·메뉴로 옮긴다. */
    const moveTo = (item: HTMLElement | null, label: string, to: SortablePosition) => {
      const from = item ? positionOf(item) : undefined;
      if (!item || !from || dragRef.current) return;
      if (settle(item, label, from, to, true)) {
        const list = listOf(to.list);
        (list ? itemsOf(list)[to.index] : undefined)?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
      }
    };

    return {
      start,
      clear,
      lists,
      /** 같은 목록에서 한 칸. */
      step(item: HTMLElement | null, label: string, by: -1 | 1) {
        const from = item ? positionOf(item) : undefined;
        const list = from && listOf(from.list);
        if (!from || !list || !accepts(list) || !itemsOf(list)[from.index + by]) return;
        moveTo(item, label, { list: from.list, index: from.index + by });
      },
      /** 앞이나 뒤의 목록으로. 되도록 같은 높이에 놓는다. */
      stepList(item: HTMLElement | null, label: string, by: -1 | 1) {
        const from = item ? positionOf(item) : undefined;
        const open = lists().filter(accepts);
        const at = from ? open.indexOf(listOf(from.list)!) : -1;
        const next = at < 0 ? undefined : open[at + by];
        if (!from || !next) return;
        moveTo(item, label, { list: listsRef.current.get(next)!, index: Math.min(from.index, itemsOf(next).length) });
      },
      /** 고른 목록의 끝으로. */
      send(item: HTMLElement | null, label: string, list: HTMLElement) {
        const id = listsRef.current.get(list);
        if (id !== undefined && accepts(list)) moveTo(item, label, { list: id, index: itemsOf(list).length });
      },
      accepts,
      /** 끄는 동안 항목이 늘거나 빠지면 기억한 자리가 틀린다. 놓지 않고 그만둔다. */
      check() {
        const snapshot = dragRef.current?.lifted?.snapshot;
        if (snapshot && lists().some((list) => !sameItems(snapshot.get(list) ?? [], itemsOf(list)))) clear();
      },
      register(id: string, list: HTMLElement) {
        listsRef.current.set(list, id);
        bump();
        return () => {
          listsRef.current.delete(list);
          bump();
        };
      },
    };
  }, [latest]);

  React.useEffect(() => engine.clear, [engine]);
  return { engine, version };
}
