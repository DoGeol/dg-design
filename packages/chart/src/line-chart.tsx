import "./chart.css";

import * as React from "react";

import { axisWidth, XLabels, YAxis } from "./axes";
import { colorOf, join, labelOf, Legend, titleOf, useChart, ValueTable } from "./frame";
import { formatNumber, formatShort, niceTicks, textWidth } from "./math";
import { Plot } from "./plot";
import { RangeBand, useRange } from "./range";
import { useTween } from "./tween";
import { plotPlaces, usePlaces } from "./waiting";
import type { ChartBaseProps, ChartCategory, ChartPalette, ChartRange, ChartRangeProps, ChartSeries } from "./types";

export interface LineChartProps extends ChartBaseProps, ChartRangeProps {
  categories: readonly ChartCategory[];
  series: readonly ChartSeries[];
  /** 기본 240. */
  height?: number;
  /** 첫 계열 아래를 옅게 칠한다. */
  area?: boolean;
  palette?: ChartPalette;
  /** 세로축 숫자. 기본은 1만부터 줄여 쓴다. */
  formatAxis?: (value: number) => string;
}

const TOP = 12;
const BOTTOM = 28;

/** 앞뒤가 비어 선이 되지 못하는 점. */
const isAlone = (values: readonly (number | null)[], index: number) => values[index] != null && values[index - 1] == null && values[index + 1] == null;

/** `null`에서 끊는다. */
function linePath(values: readonly (number | null)[], x: (index: number) => number, y: (value: number) => number) {
  let pen = false;
  return values
    .map((value, index) => {
      if (value == null || isAlone(values, index)) return (pen = false), "";
      const point = `${pen ? "L" : "M"}${x(index).toFixed(1)},${y(value).toFixed(1)}`;
      pen = true;
      return point;
    })
    .join("");
}

/** 시간에 따라 바뀌는 값. */
export const LineChart = React.forwardRef<HTMLDivElement, LineChartProps>(
  ({ label, view, messages, loading, categories, series, height = 240, area, palette, format = formatNumber, formatAxis = formatShort, range, onRangeChange, className, ...props }, ref) => {
    const { name, asTable, text } = useChart({ label, view, messages });
    const count = categories.length;
    const values = series.flatMap((item) => item.values.slice(0, count)).filter((value) => value !== null);
    const items = series.map((item, index) => ({ ...item, color: colorOf(index, item.color, palette), mark: item.dashed ? ("dash" as const) : ("line" as const) }));
    const show = (value: number | null | undefined) => (value == null ? "–" : format(value));

    const ticks = niceTicks(Math.min(...values, 0), Math.max(...values, 0));
    const [low, high] = [ticks[0]!, ticks.at(-1)!];
    // 눈금은 바로 새 값이라, 움직이는 동안의 앞 값이 그림 밖으로 나가지 않게 막는다.
    const y = (value: number) => height - BOTTOM - ((Math.max(low, Math.min(high, value)) - low) / (high - low)) * (height - BOTTOM - TOP);
    const drawn = useTween(series.map((item) => item.values.slice(0, count)), JSON.stringify([asTable, count, series.map((item) => item.name)]));
    const chosen = useRange({ range, onRangeChange }, count);
    const clipId = React.useId();
    const left = axisWidth(ticks, formatAxis);
    const { isWaiting, places } = usePlaces(Boolean(loading) && values.length === 0, text.loading(name), () => plotPlaces(height, "line"));

    /** 선 끝에 이름을 적을 자리. 끝이 서로 붙어 있거나 그림이 좁으면 범례만 쓴다. */
    const endRoom = (width: number) => {
      const solid = items.filter((item) => !item.dashed);
      const ends = solid.map((item) => item.values[count - 1]);
      if (solid.length < 2 || width < 320 || ends.some((value) => value == null)) return 0;
      const sorted = ends.map((value) => y(value!)).sort((a, b) => a - b);
      const room = Math.max(...solid.map((item) => textWidth(item.name))) + 14;
      return room > 100 || sorted.some((value, index) => index > 0 && value - sorted[index - 1]! < 16) ? 0 : room;
    };
    const span = (width: number) => [left, width - Math.max(12, endRoom(width))] as const;
    const xOf = (width: number) => {
      const [x0, x1] = span(width);
      return (index: number) => (count < 2 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * index) / (count - 1));
    };

    return (
      <div ref={ref} {...props} className={join("dds-chart", className)}>
        {items.length > 1 && !asTable ? <Legend items={items} /> : null}
        {places}
        {isWaiting ? null : count === 0 || values.length === 0 ? (
          <p className="dds-chart__empty">{text.empty}</p>
        ) : asTable ? (
          <ValueTable name={name} range={chosen.range} head={series.map((item) => item.name)} rows={categories.map((category, index) => [titleOf(category), ...series.map((item) => show(item.values[index]))])} />
        ) : (
          <Plot
            name={name}
            hint={onRangeChange ? `${text.hint} ${text.rangeHint}` : text.hint}
            select={onRangeChange && { ...chosen, endHint: text.rangeEnd, say: ({ start, end }) => text.range(titleOf(categories[start]!), titleOf(categories[end]!)) }}
            height={height}
            count={count}
            pick={(pointer, _y, width) => {
              const [x0, x1] = span(width);
              if (pointer < x0 - 12 || pointer > x1 + 12) return null;
              return count < 2 ? 0 : Math.max(0, Math.min(count - 1, Math.round(((pointer - x0) / (x1 - x0)) * (count - 1))));
            }}
            read={(index, width) => {
              const here = items.map((item) => item.values[index]).filter((value) => value != null);
              return {
                title: titleOf(categories[index]!),
                x: xOf(width)(index),
                y: y(here.length ? Math.max(...here) : 0),
                rows: items.map((item) => ({ name: item.name, value: show(item.values[index]), color: item.color, mark: item.mark })),
              };
            }}
          >
            {(width, active, part) => {
              const [x0, x1] = span(width);
              const x = xOf(width);
              const first = items[0]!;
              const named = endRoom(width) > 0;
              const solid = drawn[0]!.every((value) => value != null) && count > 1;
              const at = active ?? count - 1;
              /** 첫 계열이 가장 위에 온다. `only`를 주면 그 구간 안만 그린다. */
              const lines = (only?: ChartRange) => {
                const has = (index: number) => !only || (index >= only.start && index <= only.end);
                return items.map((_, index) => items.length - 1 - index).map((index) => {
                  const item = items[index]!;
                  const values = drawn[index]!;
                  const value = values[at];
                  return (
                    <g key={index}>
                      <path className="dds-chart__line" clipPath={only && `url(#${clipId})`} data-dashed={item.dashed || undefined} pathLength={item.dashed ? undefined : 1} style={{ stroke: item.color }} d={linePath(values, x, y)} />
                      {values.map((point, spot) =>
                        isAlone(values, spot) && spot !== at && has(spot) ? <circle key={spot} className="dds-chart__dot" style={{ fill: item.color }} cx={x(spot)} cy={y(point!)} r={4} /> : null,
                      )}
                      {value != null && has(at) && (!item.dashed || active !== null) ? <circle className="dds-chart__dot" style={{ fill: item.color }} cx={x(at)} cy={y(value)} r={5} /> : null}
                      {named && !item.dashed && has(count - 1) ? <text className="dds-chart__axis" x={x1 + 10} y={y(values[count - 1]!)} dy="0.32em">{item.name}</text> : null}
                    </g>
                  );
                });
              };
              return (
                <>
                  <YAxis ticks={ticks} y={y} x0={x0} x1={x1} format={formatAxis} />
                  <XLabels labels={categories.map(labelOf)} x={x} y={height - 8} edges />
                  {/* 중간에 빈 값이 있으면 칠하지 않는다. 빈 자리까지 이어져 값이 있는 것처럼 보인다. */}
                  {area && solid ? (
                    <path className="dds-chart__area" style={{ fill: first.color }} d={`${linePath(drawn[0]!, x, y)}L${x1},${y(0)}L${x0},${y(0)}Z`} />
                  ) : null}
                  {active !== null ? <line className="dds-chart__cross" x1={x(active)} x2={x(active)} y1={TOP} y2={height - BOTTOM} /> : null}
                  {part ? <RangeBand left={x(part.start)} right={x(part.end)} top={TOP} bottom={height - BOTTOM} /> : null}
                  <g data-outside={part ? "" : undefined}>{lines()}</g>
                  {/* 구간 안을 한 번 더 그려 바깥만 흐리게 한다. */}
                  {part ? (
                    <g className="dds-chart__inside">
                      <clipPath id={clipId}><rect x={x(part.start)} width={x(part.end) - x(part.start)} height={height} /></clipPath>
                      {lines(part)}
                    </g>
                  ) : null}
                </>
              );
            }}
          </Plot>
        )}
      </div>
    );
  },
);
LineChart.displayName = "LineChart";
