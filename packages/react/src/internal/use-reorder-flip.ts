import * as React from "react";

/**
 * 목록에서 항목이 빠지거나 늘어 나머지가 자리를 옮길 때, 옮겨진 거리만큼 되돌린 뒤
 * 제자리로 보낸다(FLIP). 레이아웃은 이미 최종값이고 `transform`만 되감으므로 매 프레임
 * 레이아웃이 다시 돌지 않는다 — `use-selection-indicator`와 같은 방식이다.
 *
 * 토큰과 같은 값. WAAPI는 CSS 변수를 못 읽어 여기서 맞춘다(--dds-duration-fast / --dds-easing-out).
 */
const DURATION_MS = 150;
const EASING = "cubic-bezier(0, 0, 0.2, 1)";
/** 이보다 작은 차이는 소수점 반올림이지 이동이 아니다. */
const EPSILON_PX = 0.5;

/** 서버에는 레이아웃이 없다. */
const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}

/**
 * `container`의 직계 자식들을 `key`가 바뀔 때마다 다시 재고, 세로로 움직인 것만 되감는다.
 * 순수한 위치 이동이라 reduce에서는 걸지 않는다.
 */
export function useReorderFlip(container: HTMLElement | null, key: unknown) {
  const topsRef = React.useRef(new Map<Element, number>());

  useIsomorphicLayoutEffect(() => {
    if (!container) return;

    const previous = topsRef.current;
    const next = new Map<Element, number>();
    const reduced = prefersReducedMotion();

    for (const child of Array.from(container.children)) {
      // 되감는 중이면 rect에 남은 translate가 섞인다 — 빼야 배치 위치끼리 견준다.
      const residual = parseFloat(getComputedStyle(child).translate?.split(" ")[1] ?? "") || 0;
      const top = child.getBoundingClientRect().top - residual;
      next.set(child, top);

      const before = previous.get(child);
      if (before === undefined || reduced) continue;
      // 배치가 그대로면 돌던 되감기를 끝까지 둔다.
      if (Math.abs(before - top) < EPSILON_PX) continue;
      const delta = before + residual - top;

      // transform이 아니라 개별 translate에 건다. 퇴장 중인 토스트의 CSS transform 애니메이션을
      // 덮어쓰지 않고 합성되게 하려는 것이다.
      child.animate(
        [{ translate: `0 ${delta}px` }, { translate: "0 0" }],
        { duration: DURATION_MS, easing: EASING },
      );
    }

    topsRef.current = next;
  }, [container, key]);
}
