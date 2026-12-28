import * as React from "react";

import { useIsomorphicLayoutEffect } from "./tween";

/* 시간과 빛은 packages/react의 internal/skeleton-loading.ts와 같다. 이 패키지는 react만 의존해 가져다 쓰지 못한다. */
const WAIT_MS = 200;
const KEEP_MS = 400;
const LEAVE_MS = 220;

type Phase = "idle" | "hidden" | "shown" | "leaving";

function usePhase(loading: boolean): Phase {
  const [stored, setPhase] = React.useState<Phase>(loading ? "hidden" : "idle");
  let phase = stored;
  if (loading && (phase === "idle" || phase === "leaving")) phase = "hidden";
  else if (!loading && phase === "hidden") phase = "idle";
  if (phase !== stored) setPhase(phase);

  const shownAt = React.useRef(0);
  React.useEffect(() => {
    if (phase !== "shown") shownAt.current = 0;
    else if (!shownAt.current) shownAt.current = performance.now();
    if (phase === "idle" || (phase === "shown" && loading)) return;
    const [next, wait]: [Phase, number] =
      phase === "hidden" ? ["shown", WAIT_MS] : phase === "shown" ? ["leaving", KEEP_MS - (performance.now() - shownAt.current)] : ["idle", LEAVE_MS];
    const timer = setTimeout(() => setPhase(next), wait);
    return () => clearTimeout(timer);
  }, [phase, loading]);
  return phase;
}

/** 값이 오기 전의 자리. `isWaiting`이면 차트 대신 `places`만 그리고, 아니면 `places`를 차트와 같은 자리에 겹쳐 둔다. */
export function usePlaces(loading: boolean, label: string, shape: () => React.ReactNode) {
  const phase = usePhase(loading);
  const isWaiting = phase === "hidden" || phase === "shown";
  const ref = React.useRef<HTMLDivElement>(null);
  useIsomorphicLayoutEffect(() => {
    const root = ref.current;
    if (!root || !isWaiting) return;
    const aim = () => {
      const { left, width } = root.getBoundingClientRect();
      const places = [...root.querySelectorAll<HTMLElement>(".dds-chart__place")].map((node) => [node, node.getBoundingClientRect().left - left] as const);
      for (const [node, x] of places) {
        node.style.setProperty("--_x", `${x}px`);
        node.style.setProperty("--_width", `${width}px`);
      }
      for (const animation of root.getAnimations?.({ subtree: true }) ?? []) {
        if ((animation as CSSAnimation).animationName === "dds-chart-light") animation.startTime = 0;
      }
    };
    aim();
    const observer = new ResizeObserver(aim);
    observer.observe(root);
    return () => observer.disconnect();
  }, [isWaiting]);

  const places = phase === "idle" ? null : (
    <div ref={ref} className="dds-chart__waiting" data-leaving={!isWaiting || undefined} {...(isWaiting ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      {shape()}
    </div>
  );
  return { isWaiting, places };
}

const place = (key: React.Key, style?: React.CSSProperties, kind?: string) => <span key={key} className="dds-chart__place" data-kind={kind} style={style} />;
const some = (count: number, draw: (index: number) => React.ReactNode) => Array.from({ length: count }, (_, index) => draw(index));
/** 몇 개인지 몰라도 값처럼 들쭉날쭉하게 보이는 길이(%). */
const LENGTHS = [48, 66, 55, 82, 70, 40, 30];
const lengthAt = (index: number) => LENGTHS[index % LENGTHS.length]!;

const ticks = <div className="dds-chart__place-ticks">{some(4, (index) => place(index))}</div>;

/** 세로 막대와 선. 높이가 차트와 같다. */
export const plotPlaces = (height: number, kind: "bars" | "line") => (
  <div className="dds-chart__place-plot" style={{ height }}>
    {ticks}
    <div className="dds-chart__place-values">{kind === "line" ? place("line", undefined, "area") : some(7, (index) => place(index, { height: `${lengthAt(index)}%` }, "bar"))}</div>
  </div>
);

/** 이름 아래에 막대가 있는 목록. 가로 막대와 깔때기다. */
export const rowPlaces = (count: number, thick: number, isFunnel: boolean) => (
  <div className="dds-chart__place-rows">
    {some(count, (index) => (
      <div key={index} data-kind={isFunnel ? "funnel" : undefined}>
        {place("name", { width: `${20 + (index % 3) * 6}%` }, "text")}
        {place("bar", { width: `${isFunnel ? Math.max(12, 100 - index * 24) : lengthAt(index)}%`, height: thick }, "row")}
      </div>
    ))}
  </div>
);

export const donutPlaces = (count: number) => (
  <>
    {place("ring", undefined, "ring")}
    <div className="dds-chart__place-legend">{some(count, (index) => place(index, { width: `${60 + lengthAt(index) / 3}%` }, "text"))}</div>
  </>
);

export const heatPlaces = (count: number, left: number) => (
  <div className="dds-chart__place-cells" style={{ paddingInlineStart: left }}>{some(count, (index) => place(index, undefined, "cells"))}</div>
);
