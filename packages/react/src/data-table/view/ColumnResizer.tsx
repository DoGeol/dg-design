import * as React from "react";

import { useResizeHandle } from "../../resize-handle/use-resize-handle";
import { MIN_COLUMN_WIDTH } from "./use-column-widths";

type ColumnResizerProps = {
  label: string;
  /** 정해진 폭. 없으면 지금 폭을 잰다. */
  width: number | undefined;
  /** 잡는 쪽. 오른쪽에 고정한 열은 오른쪽 끝이 움직이지 않아 앞쪽을 잡는다. */
  side: "start" | "end";
  onResize: (width: number, header: HTMLTableRowElement) => void;
  onCommit: (width: number, header: HTMLTableRowElement) => void;
  onEnd: () => void;
  onReset: () => void;
};

/** 머리글 칸의 경계. 끌기, 화살표(8px), 두 번 누르기와 Enter(처음 폭). */
export function ColumnResizer({ label, width, side, onResize, onCommit, onEnd, onReset }: ColumnResizerProps): React.ReactElement {
  const ref = React.useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = React.useState(0);
  const [reversed, setReversed] = React.useState(side === "start");
  const now = width ?? measured;

  React.useEffect(() => {
    setReversed((side === "start") !== (getComputedStyle(ref.current!).direction === "rtl"));
  }, [side]);

  React.useEffect(() => {
    if (width !== undefined) return;
    const cell = ref.current!.parentElement!;
    const measure = () => setMeasured(cell.getBoundingClientRect().width);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(cell);
    return () => observer.disconnect();
  }, [width]);

  const header = () => ref.current!.closest("tr")!;
  const dragging = React.useRef(false);
  // 왼쪽으로 끌 때 넓어지는 경계는 부호를 뒤집어 넘긴다. 끌기와 화살표가 함께 뒤집힌다.
  const sign = reversed ? -1 : 1;
  const { handleProps, isDragging } = useResizeHandle({
    "aria-label": label,
    value: sign * now,
    min: reversed ? -Infinity : MIN_COLUMN_WIDTH,
    max: reversed ? -MIN_COLUMN_WIDTH : Infinity,
    step: 8,
    onValueChange: (value) => {
      // 키보드는 onValueCommit이 바로 뒤따른다.
      if (dragging.current) onResize(sign * value, header());
    },
    onValueCommit: (value) => onCommit(sign * value, header()),
    onReset,
  });
  dragging.current = isDragging;

  const endRef = React.useRef(onEnd);
  endRef.current = onEnd;
  React.useEffect(() => {
    if (isDragging) return () => endRef.current();
  }, [isDragging]);

  const value = Math.round(now);
  return (
    <div
      {...handleProps}
      ref={ref}
      className="dds-data-table__resizer"
      data-side={side}
      aria-valuenow={value}
      aria-valuemin={MIN_COLUMN_WIDTH}
      // 최대는 없지만 비우면 100으로 읽는다.
      aria-valuemax={Math.max(2000, value)}
      aria-valuetext={`${value}px`}
      onKeyDown={(event) => {
        // 최대가 없으니 끝으로 보내는 키도 없다.
        if (event.key !== "Home" && event.key !== "End") handleProps.onKeyDown?.(event);
      }}
    />
  );
}
