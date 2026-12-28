import * as React from "react";

import { join, Key, type Mark } from "./frame";
import { type RangeSelect, useRangeGesture } from "./range";
import { useIsomorphicLayoutEffect } from "./tween";
import type { ChartRange } from "./types";

export interface Readout {
  title: string;
  rows: readonly { name: string; value: string; color?: string; mark?: Mark }[];
  /** 값 풍선을 붙일 자리. */
  x: number;
  y: number;
}

interface PlotProps {
  name: string;
  hint: string;
  height: number;
  /** 이보다 좁으면 가로로 스크롤한다. */
  minWidth?: number;
  /** 볼 수 있는 값의 수. */
  count: number;
  /** ↑↓가 건너뛰는 수. 히트맵의 한 줄이다. */
  rowSize?: number;
  /** 포인터 자리에 있는 값의 번호. */
  pick: (x: number, y: number, width: number) => number | null;
  read: (index: number, width: number) => Readout;
  className?: string;
  /** 주면 구간을 고를 수 있다. */
  select?: RangeSelect;
  children: (width: number, active: number | null, range: ChartRange | null) => React.ReactNode;
}

const GAP = 14;

/** 폭 재기, 포인터와 키보드로 값 고르기, 값 풍선, 낭독. 그림은 `children`이 그린다. */
export function Plot({ name, hint, height, minWidth = 0, count, rowSize = 1, pick, read, className, select, children }: PlotProps) {
  const boxRef = React.useRef<HTMLDivElement>(null);
  const tipRef = React.useRef<HTMLDivElement>(null);
  const hintId = React.useId();
  const [measured, setMeasured] = React.useState(0);
  const [chosen, setChosen] = React.useState<number | null>(null);
  /** 키보드로 옮겼을 때만 읽는다. 마우스가 지나갈 때마다 읽으면 다른 낭독을 끊는다. */
  const [spoken, setSpoken] = React.useState("");

  useIsomorphicLayoutEffect(() => {
    const box = boxRef.current!;
    const measure = () => setMeasured(box.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const width = Math.max(measured, minWidth);
  /** `inside`면 그림 밖의 포인터를 가까운 끝으로 본다. */
  const indexAt = (event: React.PointerEvent<HTMLDivElement>, inside: boolean) => {
    const box = event.currentTarget;
    const { left, top } = box.getBoundingClientRect();
    const x = event.clientX - left + box.scrollLeft;
    return pick(inside ? Math.max(read(0, width).x, Math.min(read(count - 1, width).x, x)) : x, event.clientY - top, width);
  };
  const gesture = useRangeGesture(select, count, (event) => indexAt(event, event.type !== "pointerdown"), setSpoken);
  // 값이 줄어 고른 자리가 사라졌으면 고르지 않은 것이다.
  const active = chosen !== null && chosen < count ? chosen : null;
  const readout = active !== null && measured > 0 ? read(active, width) : null;

  useIsomorphicLayoutEffect(() => {
    const [box, tip] = [boxRef.current!, tipRef.current];
    if (!tip || !readout) return;
    const x = readout.x - box.scrollLeft;
    const right = x + GAP + tip.offsetWidth <= measured;
    const left = Math.max(0, right ? x + GAP : x - GAP - tip.offsetWidth);
    const top = Math.max(-8, Math.min(readout.y - tip.offsetHeight / 2, height - tip.offsetHeight));
    tip.style.transform = `translate(${left}px, ${top}px)`;
  });

  // 손가락을 떼도 값은 남으므로 바깥을 누르면 닫는다.
  const open = active !== null;
  React.useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (boxRef.current?.contains(event.target as Node)) return;
      setChosen(null);
      gesture.leave();
    };
    document.addEventListener("pointerdown", close, true);
    return () => document.removeEventListener("pointerdown", close, true);
  }, [open]);

  const point = (event: React.PointerEvent<HTMLDivElement>) => setChosen(indexAt(event, gesture.dragging));

  const say = (index: number) => {
    const { title, rows } = read(index, width);
    return `${title}, ${rows.map((row) => `${row.name} ${row.value}`).join(", ")}`;
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey || count === 0) return;
    const last = count - 1;
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: rowSize, ArrowUp: -rowSize }[event.key];
    let next: number;
    if (step !== undefined) {
      const moved = (active ?? 0) + step;
      // 처음 누르면 앞으로는 첫 값, 뒤로는 끝 값부터 본다. 줄 밖으로는 나가지 않는다.
      next = active === null ? (step > 0 ? 0 : last) : moved < 0 || moved > last ? active : moved;
    } else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    else {
      if (event.key !== "Escape") return;
      // 구간을 먼저 풀고, 한 번 더 누르면 값 풍선을 닫는다. 창 안에 있어도 창은 닫지 않는다.
      if (gesture.clear()) setSpoken(active === null ? "" : say(active));
      else if (active !== null) setChosen(null);
      else return;
      event.stopPropagation();
      return;
    }
    event.preventDefault();
    setChosen(next);
    if (!gesture.move(active, next, event.shiftKey)) setSpoken(say(next));
    scrollTo(read(next, width).x);
  };

  /** 가로로 스크롤하는 그림에서 고른 칸이 화면 밖에 있으면 보이게 한다. */
  const scrollTo = (x: number) => {
    const box = boxRef.current!;
    if (x < box.scrollLeft + 24 || x > box.scrollLeft + measured - 24) box.scrollLeft = x - measured / 2;
  };

  return (
    <div className={join("dds-chart__plot", className)}>
      <div
        ref={boxRef}
        className="dds-chart__canvas"
        tabIndex={0}
        role="group"
        aria-label={name}
        aria-describedby={hintId}
        style={{ height }}
        data-selectable={select ? "" : undefined}
        {...gesture.handlers}
        onPointerMove={(event) => {
          gesture.handlers?.onPointerMove(event);
          point(event);
        }}
        onPointerDown={(event) => {
          gesture.handlers?.onPointerDown(event);
          point(event);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType !== "touch") setChosen(null);
        }}
        onScroll={() => setChosen((now) => (document.activeElement === boxRef.current ? now : null))}
        onBlur={() => {
          setChosen(null);
          gesture.leave();
        }}
        onKeyDown={onKeyDown}
      >
        {measured > 0 ? (
          <svg aria-hidden="true" width={width} height={height} data-active={(open && !gesture.range) || undefined}>
            {children(width, active, gesture.range)}
          </svg>
        ) : null}
      </div>
      {readout ? (
        <div ref={tipRef} aria-hidden="true" className="dds-chart__tip">
          <p>{readout.title}</p>
          {readout.rows.map((row, index) => (
            <div key={index}>
              {row.color ? <Key color={row.color} mark={row.mark ?? "rect"} /> : null}
              {row.name}
              <strong>{row.value}</strong>
            </div>
          ))}
          {gesture.waiting ? <p>{select!.endHint}</p> : null}
        </div>
      ) : null}
      <span id={hintId} hidden>{hint}</span>
      <span role="status" className="dds-chart__sr-only">{spoken}</span>
    </div>
  );
}
