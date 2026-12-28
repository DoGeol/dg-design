import * as React from "react";

import { prefersReducedMotion, springTiming, tokenTiming } from "./motion-tokens";

const MOVE = "dds-list-move";
const GHOST = "data-dds-list-ghost";
/** 이보다 많이 바뀌면 다른 목록이 온 것이다. 움직이면 눈이 따라가지 못한다. */
const MAX_CHANGES = 5;
/** 이보다 작은 차이는 소수점 반올림이지 이동이 아니다. */
const EPSILON_PX = 0.5;

/** 목록의 테두리 상자를 기준으로 한 자리. 스크롤과 진행 중인 transform은 섞이지 않는다. */
interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const itemsOf = (list: HTMLElement) =>
  Array.from(list.children).filter((child): child is HTMLElement => child instanceof HTMLElement && !child.hasAttribute(GHOST));

function measure(list: HTMLElement): Map<HTMLElement, Box> {
  return new Map(
    itemsOf(list).map((item) => {
      const inside = item.offsetParent === list;
      return [
        item,
        {
          left: item.offsetLeft + (inside ? list.clientLeft : -list.offsetLeft),
          top: item.offsetTop + (inside ? list.clientTop : -list.offsetTop),
          width: item.offsetWidth,
          height: item.offsetHeight,
        },
      ];
    }),
  );
}

/** 자리를 옮기는 중이면 지금 떨어져 있는 거리. */
function residual(item: HTMLElement): [number, number] {
  if (!item.getAnimations().some((animation) => animation.id === MOVE)) return [0, 0];
  const [x = "", y = ""] = getComputedStyle(item).translate.split(" ");
  return [parseFloat(x) || 0, parseFloat(y) || 0];
}

/** 지운 항목의 복제본을 제자리에 두고 옅어지면 치운다. 항목을 세는 코드에 걸리지 않게 한 겹 감싼다. */
function fadeOut(list: HTMLElement, item: HTMLElement, box: Box) {
  if (!box.width || !box.height) return;
  const layer = document.createElement(list.matches("ul, ol") ? "li" : "div");
  layer.setAttribute(GHOST, "");
  layer.setAttribute("aria-hidden", "true");
  layer.inert = true;
  layer.style.cssText = `all: unset; position: absolute; left: 0; top: 0; width: ${box.width}px; height: ${box.height}px; pointer-events: none`;
  const copy = item.cloneNode(true) as HTMLElement;
  for (const element of [copy, ...copy.querySelectorAll("[id], [name]")]) {
    element.removeAttribute("id");
    // 이름이 남으면 고른 라디오의 복제본이 진짜 라디오의 선택을 끈다.
    element.removeAttribute("name");
  }
  Object.assign(copy.style, { boxSizing: "border-box", width: "100%", height: "100%", margin: "0", animation: "none" });
  layer.append(copy);
  list.append(layer);

  // 어느 조상을 기준으로 놓이는지는 앱의 CSS에 달렸다. 놓아 보고 모자란 만큼 옮긴다.
  const frame = list.getBoundingClientRect();
  const placed = layer.getBoundingClientRect();
  layer.style.left = `${frame.left + box.left - list.scrollLeft - placed.left}px`;
  layer.style.top = `${frame.top + box.top - list.scrollTop - placed.top}px`;

  const remove = () => layer.remove();
  layer.animate([{ opacity: 1 }, { opacity: 0 }], { ...tokenTiming(list, "fast"), fill: "forwards" }).finished.then(remove, remove);
}

/** 화면 밖에서만 움직이는 항목은 건너뛴다. 긴 목록의 맨 앞을 지워도 보이는 줄만 움직인다. */
function onScreen(item: HTMLElement, dy: number) {
  const { top, bottom } = item.getBoundingClientRect();
  return bottom + Math.max(0, dy) > 0 && top + Math.min(0, dy) < window.innerHeight;
}

/**
 * 상자의 직계 자식이 늘고 주는 것을 보고 움직인다. React가 자식을 바꾼 뒤 그리기 전에 불리므로(MutationObserver),
 * 배치는 이미 최종값이고 투명도와 `translate`만 되감는다.
 */
export function watchList(list: HTMLElement): () => void {
  // jsdom에는 애니메이션도 레이아웃도 없다.
  if (typeof list.animate !== "function" || typeof ResizeObserver === "undefined") return () => {};
  let boxes = measure(list);

  // 폭이나 내용이 바뀌어 옮겨진 것은 움직이지 않고 새 자리만 기억한다.
  const sizes = new ResizeObserver(() => {
    boxes = measure(list);
  });
  sizes.observe(list);
  for (const item of boxes.keys()) sizes.observe(item);

  const children = new MutationObserver(() => {
    const before = boxes;
    boxes = measure(list);
    const added = [...boxes.keys()].filter((item) => !before.has(item));
    const removed = [...before].filter(([item]) => !boxes.has(item));
    for (const item of added) sizes.observe(item);
    for (const [item] of removed) sizes.unobserve(item);

    const changes = added.length + removed.length;
    // 순서만 바뀐 것과 끄는 동안의 움직임은 Sortable이 맡는다.
    if (changes === 0 || changes > MAX_CHANGES || list.hasAttribute("data-sorting")) return;

    const reduced = prefersReducedMotion();
    const moves = reduced
      ? []
      : [...boxes].flatMap(([item, to]) => {
          const from = before.get(item);
          if (!from || (Math.abs(from.left - to.left) < EPSILON_PX && Math.abs(from.top - to.top) < EPSILON_PX)) return [];
          const [x, y] = residual(item);
          const delta = [from.left - to.left + x, from.top - to.top + y] as const;
          return onScreen(item, delta[1]) ? [[item, delta] as const] : [];
        });

    for (const [item, [x, y]] of moves) {
      item.animate([{ translate: `${x}px ${y}px` }, { translate: "0 0" }], { ...springTiming(item, "spring"), id: MOVE });
    }
    for (const item of added) {
      item.animate([{ opacity: 0, ...(reduced ? {} : { translate: "0 4px" }), offset: 0 }], tokenTiming(item, "base"));
    }
    for (const [item, box] of removed) fadeOut(list, item, box);
  });
  children.observe(list, { childList: true });

  return () => {
    children.disconnect();
    sizes.disconnect();
    for (const ghost of list.querySelectorAll(`:scope > [${GHOST}]`)) ghost.remove();
  };
}

const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

/** 부품이 자기 ref로 건다. 앱이 준 ref의 정체성이 매 렌더 바뀌어도 처음부터 다시 재지 않는다. */
export function useWatchList(ref: React.RefObject<HTMLElement | null>, enabled: boolean) {
  useIsomorphicLayoutEffect(() => (enabled && ref.current ? watchList(ref.current) : undefined), [ref, enabled]);
}
