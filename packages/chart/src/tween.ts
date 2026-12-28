import * as React from "react";

type Rows = readonly (readonly (number | null)[])[];

const DURATION = 400;

// 서버에서 useLayoutEffect를 부르면 React 18이 경고한다.
export const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

/** 두 값 사이. 어느 쪽이든 비어 있으면 이을 수 없어 바로 새 값이다. */
const mix = (from: Rows, to: Rows, ratio: number): Rows =>
  to.map((row, at) => row.map((value, index) => {
    const before = from[at]?.[index];
    return value == null || before == null ? value : before + (value - before) * ratio;
  }));

/**
 * 화면에 그릴 값. 값만 바뀌면 보이던 자리에서 새 값까지 400ms 동안 이어 간다. `shape`(이름과 개수)가 바뀌면 다른 그림이라
 * 바로 새 값이다. Safari는 SVG의 선 모양을 CSS로 잇지 못해 프레임마다 다시 그린다.
 */
export function useTween(target: Rows, shape: string): Rows {
  const key = JSON.stringify([shape, target]);
  const [shown, setShown] = React.useState({ key, shape, rows: target });

  useIsomorphicLayoutEffect(() => {
    if (shown.key === key) return;
    const done = { key, shape, rows: target };
    if (shown.shape !== shape || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setShown(done);
      return;
    }
    const from = shown.rows;
    let start: number | undefined;
    const step = (time: number) => {
      start ??= time;
      const left = 1 - Math.min(1, (time - start) / DURATION);
      setShown(left === 0 ? done : { key: "", shape, rows: mix(from, target, 1 - left ** 3) });
      if (left > 0) frame = requestAnimationFrame(step);
    };
    let frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [key]);

  return shown.shape === shape ? shown.rows : target;
}
