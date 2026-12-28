import "./chart.css";

import * as React from "react";

import { join, labelOf, titleOf, useChart, ValueTable } from "./frame";
import { formatNumber, heatLevel, textWidth } from "./math";
import { Plot } from "./plot";
import { heatPlaces, usePlaces } from "./waiting";
import type { ChartBaseProps, ChartCategory } from "./types";

export interface HeatmapProps extends ChartBaseProps {
  rows: readonly ChartCategory[];
  columns: readonly ChartCategory[];
  /** `values[행][열]`. 0과 `null`은 빈 칸 색이고, `null`은 값이 없다고 읽는다. */
  values: readonly (readonly (number | null)[])[];
  /** 값의 이름. 값 풍선에 쓴다. 예: "주문". */
  valueName: string;
}

const CELL = 24;
const GAP = 2;
/** 이보다 좁으면 색을 알아보기 어려워 가로로 스크롤한다. */
const MIN_CELL = 16;
const heatColor = (level: number) => (level < 0 ? "var(--dds-chart-empty)" : `var(--dds-chart-heat-${level + 1})`);

/** 두 갈래가 만나는 칸마다의 값. 많을수록 짙다(어두운 화면에서는 밝다). */
export const Heatmap = React.forwardRef<HTMLDivElement, HeatmapProps>(
  ({ label, view, messages, loading, rows, columns, values, valueName, format = formatNumber, className, ...props }, ref) => {
    const { name, asTable, text } = useChart({ label, view, messages });
    const max = Math.max(0, ...values.flat().map((value) => value ?? 0));
    const valueAt = (row: number, column: number) => values[row]?.[column] ?? null;
    const show = (value: number | null) => (value === null ? "–" : format(value));
    const x0 = Math.max(0, ...rows.map((row) => textWidth(labelOf(row)))) + 8;
    const cellOf = (width: number) => (width - x0) / columns.length;
    const height = rows.length * CELL + 24;

    const { isWaiting, places } = usePlaces(Boolean(loading) && !values.flat().some((value) => value != null), text.loading(name), () => heatPlaces(rows.length || 7, rows.length ? x0 : 28));

    let body: React.ReactNode;
    if (isWaiting) body = null;
    else if (rows.length === 0 || columns.length === 0) body = <p className="dds-chart__empty">{text.empty}</p>;
    else if (asTable) {
      body = <ValueTable name={name} head={columns.map(titleOf)} rows={rows.map((row, r) => [titleOf(row), ...columns.map((_, c) => show(valueAt(r, c)))])} />;
    } else {
      body = (
        <>
          <Plot
            name={name}
            hint={text.hint}
            height={height}
            minWidth={x0 + columns.length * MIN_CELL}
            count={rows.length * columns.length}
            rowSize={columns.length}
            pick={(x, y, width) => {
              const [row, column] = [Math.floor(y / CELL), Math.floor((x - x0) / cellOf(width))];
              return row >= 0 && row < rows.length && column >= 0 && column < columns.length ? row * columns.length + column : null;
            }}
            read={(index, width) => {
              const [row, column] = [Math.floor(index / columns.length), index % columns.length];
              const value = valueAt(row, column);
              return {
                title: `${titleOf(rows[row]!)} ${titleOf(columns[column]!)}`,
                x: x0 + cellOf(width) * (column + 0.5),
                y: CELL * (row + 0.5),
                rows: [{ name: valueName, value: show(value), color: heatColor(heatLevel(value ?? 0, max)), mark: "rect" }],
              };
            }}
          >
            {(width, active) => {
              const cell = cellOf(width);
              const step = Math.max(1, Math.ceil((Math.max(...columns.map((column) => textWidth(labelOf(column)))) + 6) / cell));
              return (
                <>
                  {rows.map((row, r) => (
                    <g key={r}>
                      <text className="dds-chart__axis" x={0} y={CELL * (r + 0.5) - GAP / 2} dy="0.34em">{labelOf(row)}</text>
                      {columns.map((_, c) => (
                        <rect
                          key={c}
                          className="dds-chart__cell"
                          data-on={active === r * columns.length + c || undefined}
                          style={{ fill: heatColor(heatLevel(valueAt(r, c) ?? 0, max)) }}
                          x={x0 + c * cell}
                          y={r * CELL}
                          width={Math.max(1, cell - GAP)}
                          height={CELL - GAP}
                          rx={3}
                        />
                      ))}
                    </g>
                  ))}
                  {columns.map((column, c) =>
                    c % step ? null : (
                      <text key={c} className="dds-chart__axis" x={x0 + cell * (c + 0.5) - GAP / 2} y={height - 6} textAnchor="middle">{labelOf(column)}</text>
                    ),
                  )}
                </>
              );
            }}
          </Plot>
          <p className="dds-chart__scale">
            {text.less}
            {[-1, 0, 1, 2, 3].map((level) => <span key={level} aria-hidden="true" className="dds-chart__key" data-mark="rect" style={{ "--_color": heatColor(level) } as React.CSSProperties} />)}
            {text.more}
          </p>
        </>
      );
    }
    return <div ref={ref} {...props} className={join("dds-chart", className)}>{places}{body}</div>;
  },
);
Heatmap.displayName = "Heatmap";
