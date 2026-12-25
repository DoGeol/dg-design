import { useCallback, useLayoutEffect, useReducer, useRef, useSyncExternalStore } from "react";
import type { CellRef, Range, Sheet } from "../../model/types";
import type { Axis, Viewport } from "../layout/types";
import { visibleWindow } from "../layout/window";
import { keyboardInset } from "../touch/keyboard-inset";

const sameRange = (a: Range, b: Range) => a.r1 === b.r1 && a.c1 === b.c1 && a.r2 === b.r2 && a.c2 === b.c2;

/** 스크롤과 크기를 보고 그릴 범위를 정한다. 범위가 그대로면 다시 그리지 않는다. */
export function useViewport(sheet: Sheet, rows: Axis, cols: Axis) {
  const root = useRef<HTMLDivElement>(null);
  const corner = useRef<HTMLDivElement>(null);
  const head = useRef({ width: 0, height: 0 });
  const viewport = useRef<Viewport>({ top: 0, left: 0, width: 0, height: 0 });
  const drawn = useRef<Range>(null);
  /** 아직 못 간 자리. 숨은 표는 스크롤이 듣지 않고, 다시 보일 때 브라우저가 옛 자리를 되살린다. 그래서 보일 때까지 든다. */
  const goal = useRef<{ fromStart: boolean; cell?: CellRef }>(null);
  const [, redraw] = useReducer((count: number) => count + 1, 0);

  const measure = useCallback(() => {
    const { scrollTop, scrollLeft, clientWidth, clientHeight } = root.current!;
    const { offsetWidth: width, offsetHeight: height } = corner.current!;
    head.current = { width, height };
    viewport.current = { top: scrollTop, left: scrollLeft, width: clientWidth - width, height: clientHeight - height };
  }, []);

  const watch = useCallback(
    (notify: () => void) => {
      const element = root.current!;
      const update = () => {
        measure();
        if (goal.current) {
          latest.current();
          measure();
        }
        notify();
      };
      element.addEventListener("scroll", update, { passive: true });
      const observer = new ResizeObserver(update);
      observer.observe(element);
      observer.observe(corner.current!);
      return () => {
        element.removeEventListener("scroll", update);
        observer.disconnect();
      };
    },
    [measure],
  );

  const currentWindow = () => {
    const next = visibleWindow(rows, cols, viewport.current);
    if (!drawn.current || !sameRange(drawn.current, next)) drawn.current = next;
    return drawn.current;
  };
  // 외부 저장소로 읽으면 React가 스크롤한 그 프레임 안에서 다시 그린다. 보통의 상태는 한 프레임 늦어 빈 곳이 보인다.
  // `flushSync`도 같은 일을 하지만 `react-dom`이 필요하다.
  const window = useSyncExternalStore(watch, currentWindow, currentWindow);

  function go(): void {
    const element = root.current!;
    if (!goal.current || !element.clientHeight) return;
    const { fromStart, cell } = goal.current;
    goal.current = null;
    if (fromStart) element.scrollTop = element.scrollLeft = 0;
    if (!cell) return;
    const { width, height } = viewport.current;
    /** 한 화면보다 큰 칸은 시작을 보인다. */
    const fit = ({ offsets }: Axis, index: number, from: number, size: number) =>
      Math.min(offsets[index]!, Math.max(from, offsets[index + 1]! - size));
    element.scrollTop = fit(rows, cell.row, element.scrollTop, height - keyboardInset(element));
    element.scrollLeft = fit(cols, cell.col, element.scrollLeft, width);
  }
  const latest = useRef(go);
  useLayoutEffect(() => {
    latest.current = go;
  });

  useLayoutEffect(() => {
    goal.current = { fromStart: true };
    go();
  }, [sheet]);

  // 처음에는 크기를 모르고, 표가 줄면 브라우저가 스크롤을 당긴다. 화면에 나가기 전에 다시 재서 그린다.
  useLayoutEffect(() => {
    measure();
    if (currentWindow() !== window) redraw();
  }, [rows, cols]);

  function reveal(cell: CellRef): void {
    goal.current = { fromStart: goal.current?.fromStart ?? false, cell };
    go();
  }

  return { root, corner, head, window, reveal };
}
