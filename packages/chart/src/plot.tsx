import * as React from "react";

import { join, Key, type Mark } from "./frame";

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
  children: (width: number, active: number | null) => React.ReactNode;
}

// 서버에서 useLayoutEffect를 부르면 React 18이 경고한다.
const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;
const GAP = 14;

/** 폭 재기, 포인터와 키보드로 값 고르기, 값 풍선, 낭독. 그림은 `children`이 그린다. */
export function Plot({ name, hint, height, minWidth = 0, count, rowSize = 1, pick, read, className, children }: PlotProps) {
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
      if (!boxRef.current?.contains(event.target as Node)) setChosen(null);
    };
    document.addEventListener("pointerdown", close, true);
    return () => document.removeEventListener("pointerdown", close, true);
  }, [open]);

  const point = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget;
    const { left, top } = box.getBoundingClientRect();
    setChosen(pick(event.clientX - left + box.scrollLeft, event.clientY - top, width));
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
      if (event.key === "Escape" && active !== null) {
        // 창 안에 있으면 값 풍선만 닫는다.
        event.stopPropagation();
        setChosen(null);
      }
      return;
    }
    event.preventDefault();
    setChosen(next);
    const { title, rows } = read(next, width);
    setSpoken(`${title}, ${rows.map((row) => `${row.name} ${row.value}`).join(", ")}`);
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
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={(event) => {
          if (event.pointerType !== "touch") setChosen(null);
        }}
        onScroll={() => setChosen((now) => (document.activeElement === boxRef.current ? now : null))}
        onBlur={() => setChosen(null)}
        onKeyDown={onKeyDown}
      >
        {measured > 0 ? (
          <svg aria-hidden="true" width={width} height={height} data-active={open || undefined}>
            {children(width, active)}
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
        </div>
      ) : null}
      <span id={hintId} hidden>{hint}</span>
      <span role="status" className="dds-chart__sr-only">{spoken}</span>
    </div>
  );
}
