import * as React from "react";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

/** 이보다 빨리 끝나면 자리를 보이지 않는다. skeleton.css의 `[data-late]`와 같은 값이다. */
const WAIT_MS = 200;
/** 한 번 보였으면 이만큼은 둔다. 짧으면 깜빡인 것으로 보인다. */
const KEEP_MS = 400;
/** 자리와 내용이 겹쳐 바뀌는 시간. skeleton.css의 움직임보다 조금 길다. */
const LEAVE_MS = 220;

/** `hidden`은 불러오지만 아직 보이지 않음, `leaving`은 내용이 온 뒤 자리가 옅어지는 중이다. */
export type LoadingPhase = "idle" | "hidden" | "shown" | "leaving";

/** 불러오는 단계와, 아직 한 번도 끝난 적이 없는지(`isFirst`). 처음에는 자리 말고 보일 것이 없다. */
export function useLoadingPhase(loading: boolean): { phase: LoadingPhase; isFirst: boolean } {
  const [stored, setPhase] = React.useState<LoadingPhase>(loading ? "hidden" : "idle");
  let phase = stored;
  if (loading && (phase === "idle" || phase === "leaving")) phase = "hidden";
  else if (!loading && phase === "hidden") phase = "idle";
  if (phase !== stored) setPhase(phase);

  const settled = React.useRef(!loading);
  const shownAt = React.useRef(0);
  React.useEffect(() => {
    if (phase === "idle" || phase === "leaving") settled.current = true;
    if (phase !== "shown") shownAt.current = 0;
    else if (!shownAt.current) shownAt.current = performance.now();
    if (phase === "idle" || (phase === "shown" && loading)) return;
    const [next, wait]: [LoadingPhase, number] =
      phase === "hidden" ? ["shown", WAIT_MS] : phase === "shown" ? ["leaving", KEEP_MS - (performance.now() - shownAt.current)] : ["idle", LEAVE_MS];
    const timer = setTimeout(() => setPhase(next), wait);
    return () => clearTimeout(timer);
  }, [phase, loading]);
  return { phase, isFirst: !settled.current };
}

/**
 * 묶음 안의 자리들이 빛 한 줄기를 나눠 보이게 한다. 저마다 묶음의 왼쪽에서 얼마나 떨어졌는지 알려 준다.
 * 시작 시각도 문서의 처음으로 맞춰, 나중에 생긴 자리와 다른 묶음까지 같은 때에 지나간다.
 */
export function useSkeletonWave(ref: React.RefObject<HTMLElement | null>, active: boolean) {
  useIsomorphicLayoutEffect(() => {
    const root = ref.current;
    if (!root || !active) return;
    const aim = () => {
      const { left, width } = root.getBoundingClientRect();
      const places = [...root.querySelectorAll<HTMLElement>(".dds-skeleton")].map((node) => [node, node.getBoundingClientRect().left - left] as const);
      for (const [node, x] of places) {
        node.style.setProperty("--_x", `${x}px`);
        node.style.setProperty("--_width", `${width}px`);
      }
      for (const animation of root.getAnimations?.({ subtree: true }) ?? []) {
        if ((animation as CSSAnimation).animationName?.startsWith("dds-skeleton-light")) animation.startTime = 0;
      }
    };
    aim();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(aim);
    observer.observe(root);
    return () => observer.disconnect();
  }, [active]);
}
