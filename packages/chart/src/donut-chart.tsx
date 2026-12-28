import "./chart.css";

import * as React from "react";

import { colorOf, join, Legend, useChart, ValueTable } from "./frame";
import { formatNumber, formatPercent } from "./math";
import { Plot } from "./plot";
import { useTween } from "./tween";
import { donutPlaces, usePlaces } from "./waiting";
import type { ChartBaseProps, ChartItem, ChartPalette } from "./types";

export interface DonutChartProps extends ChartBaseProps {
  /** 전체를 이루는 조각. 여섯(`ordinal`은 넷)까지만 색이 다르다. 음수는 0으로 본다. */
  items: readonly ChartItem[];
  /** 값의 이름. 값 풍선과 표에 쓴다. 예: "회원". */
  valueName: string;
  palette?: ChartPalette;
}

const SIZE = 196;
const STROKE = 26;
const RADIUS = (SIZE - STROKE) / 2;
const ROUND = 2 * Math.PI * RADIUS;

/** 전체에서 차지하는 몫. */
export const DonutChart = React.forwardRef<HTMLDivElement, DonutChartProps>(
  ({ label, view, messages, loading, items, valueName, palette, format = formatNumber, className, ...props }, ref) => {
    const { name, asTable, text } = useChart({ label, view, messages });
    const values = items.map((item) => Math.max(0, item.value));
    const total = values.reduce((sum, value) => sum + value, 0);
    const colors = items.map((item, index) => colorOf(index, item.color, palette));
    const starts = values.map((_, index) => values.slice(0, index).reduce((sum, value) => sum + value, 0) / total);
    // 이름이 다른 조각을 이어 그리면 같은 것이 커지고 작아진 것처럼 보인다. 합이 0이던 것은 이을 고리가 없다.
    const drawn = useTween([values], JSON.stringify([asTable, total === 0, items.map((item) => item.label)]))[0]!.map((value) => value ?? 0);
    const drawnTotal = drawn.reduce((sum, value) => sum + value, 0);
    const alone = drawn.filter((value) => value > 0).length === 1;

    const { isWaiting, places } = usePlaces(Boolean(loading) && total === 0, text.loading(name), () => donutPlaces(items.length || 4));

    if (isWaiting) return <div ref={ref} {...props} className={join("dds-chart", "dds-chart--donut", className)}>{places}</div>;
    if (total === 0 || asTable) {
      return (
        <div ref={ref} {...props} className={join("dds-chart", className)}>
          {places}
          {total === 0 ? (
            <p className="dds-chart__empty">{text.empty}</p>
          ) : (
            <ValueTable name={name} head={[valueName, text.share]} rows={items.map((item, index) => [item.label, format(values[index]!), formatPercent(values[index]!, total)])} />
          )}
        </div>
      );
    }
    return (
      <div ref={ref} {...props} className={join("dds-chart", "dds-chart--donut", className)}>
        {places}
        <div className="dds-chart__donut">
        <Plot
          name={name}
          hint={text.hint}
          height={SIZE}
          count={items.length}
          pick={(x, y, width) => {
            const [dx, dy] = [x - width / 2, y - SIZE / 2];
            if (Math.abs(Math.hypot(dx, dy) - RADIUS) > STROKE / 2 + 4) return null;
            const turn = ((Math.atan2(dx, -dy) / (2 * Math.PI)) + 1) % 1;
            return values.findIndex((value, index) => value > 0 && turn < starts[index]! + value / total);
          }}
          read={(index, width) => {
            const angle = (starts[index]! + values[index]! / total / 2) * 2 * Math.PI;
            return {
              title: items[index]!.label,
              x: width / 2 + Math.sin(angle) * RADIUS,
              y: SIZE / 2 - Math.cos(angle) * RADIUS,
              rows: [
                { name: valueName, value: format(values[index]!), color: colors[index]!, mark: "rect" },
                { name: text.share, value: formatPercent(values[index]!, total) },
              ],
            };
          }}
        >
          {(width, active) => (
            <>
              <g className="dds-chart__arcs">
                {items.map((_, index) => (
                  <circle
                    key={index}
                    className="dds-chart__arc"
                    data-on={active === index || undefined}
                    style={{ stroke: colors[index] }}
                    cx={width / 2}
                    cy={SIZE / 2}
                    r={RADIUS}
                    strokeWidth={drawn[index] ? STROKE : 0}
                    strokeDasharray={`${Math.max(0, (drawn[index]! / drawnTotal) * ROUND - (alone ? 0 : 2))} ${ROUND}`}
                    strokeDashoffset={(-drawn.slice(0, index).reduce((sum, value) => sum + value, 0) / drawnTotal) * ROUND}
                    transform={`rotate(-90 ${width / 2} ${SIZE / 2})`}
                  />
                ))}
              </g>
              <text className="dds-chart__axis" x={width / 2} y={SIZE / 2 - 8} textAnchor="middle">{active === null ? text.total : items[active]!.label}</text>
              <text className="dds-chart__total" x={width / 2} y={SIZE / 2 + 15} textAnchor="middle">{format(active === null ? total : values[active]!)}</text>
            </>
          )}
        </Plot>
        </div>
        <Legend items={items.map((item, index) => ({ name: item.label, color: colors[index]!, mark: "rect", value: formatPercent(values[index]!, total) }))} />
      </div>
    );
  },
);
DonutChart.displayName = "DonutChart";
