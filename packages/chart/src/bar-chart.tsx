import "./chart.css";

import * as React from "react";

import { axisWidth, XLabels, YAxis } from "./axes";
import { colorOf, join, labelOf, Legend, titleOf, useChart, ValueTable, warn } from "./frame";
import { fit, formatNumber, formatShort, niceTicks, textWidth } from "./math";
import { Plot } from "./plot";
import { RangeBand, useRange } from "./range";
import { useTween } from "./tween";
import { plotPlaces, rowPlaces, usePlaces } from "./waiting";
import type { ChartBaseProps, ChartCategory, ChartPalette, ChartRange, ChartRangeProps, ChartSeries } from "./types";

/** 구간은 세운 막대에서만 고른다. */
export interface BarChartProps extends ChartBaseProps, ChartRangeProps {
  categories: readonly ChartCategory[];
  series: readonly ChartSeries[];
  /** 계열이 둘 이상일 때 나란히 놓거나 쌓는다. 기본 `grouped`. */
  layout?: "grouped" | "stacked";
  /** `horizontal`은 이름이 긴 목록에 쓴다. 높이는 항목 수가 정한다. */
  orientation?: "vertical" | "horizontal";
  /** 세운 막대의 높이. 기본 240. */
  height?: number;
  palette?: ChartPalette;
  formatAxis?: (value: number) => string;
}

const TOP = 12;
const BOTTOM = 28;
const GAP = 2;
const ROW_LABEL = 20;
const ROW_GAP = 14;

type End = "top" | "bottom" | "left" | "right" | null;

/** 값이 끝나는 쪽 모서리만 둥근 네모. */
function barPath(x: number, y: number, w: number, h: number, end: End) {
  if (w <= 0 || h <= 0) return "";
  const r = Math.min(4, end === "left" || end === "right" ? Math.min(w, h / 2) : Math.min(h, w / 2));
  const [tl, tr, br, bl] = [
    end === "top" || end === "left" ? r : 0,
    end === "top" || end === "right" ? r : 0,
    end === "bottom" || end === "right" ? r : 0,
    end === "bottom" || end === "left" ? r : 0,
  ];
  return `M${x + tl},${y}H${x + w - tr}q${tr},0 ${tr},${tr}V${y + h - br}q0,${br} ${-br},${br}H${x + bl}q${-bl},0 ${-bl},${-bl}V${y + tl}q0,${-tl} ${tl},${-tl}Z`;
}

interface Segment {
  series: number;
  from: number;
  to: number;
  /** 쌓은 것의 끝이거나 혼자 선 막대라 끝을 둥글린다. */
  tip: boolean;
}

/** 한 항목의 막대들. 쌓을 때 음수는 0 아래로 따로 쌓는다. */
function segmentsOf(values: readonly number[], stacked: boolean): Segment[] {
  if (!stacked) return values.map((value, series) => ({ series, from: 0, to: value, tip: true }));
  const sums = { up: 0, down: 0 };
  const segments = values.map((value, series) => {
    const side = value < 0 ? "down" : "up";
    const from = sums[side];
    sums[side] += value;
    return { series, from, to: sums[side], tip: false };
  });
  for (const total of [sums.up, sums.down]) {
    const last = segments.filter((segment) => segment.from !== segment.to && segment.to === total).at(-1);
    if (last) last.tip = true;
  }
  return segments;
}

/** 항목끼리 견주는 값. */
export const BarChart = React.forwardRef<HTMLDivElement, BarChartProps>(
  ({ label, view, messages, loading, categories, series, layout = "grouped", orientation = "vertical", height = 240, palette, format = formatNumber, formatAxis = formatShort, range, onRangeChange, className, ...props }, ref) => {
    const { name, asTable, text } = useChart({ label, view, messages });
    const count = categories.length;
    const stacked = layout === "stacked" && series.length > 1;
    const flat = orientation === "horizontal";
    const colors = series.map((item, index) => colorOf(index, item.color, palette));
    const show = (value: number | null | undefined) => (value == null ? "–" : format(value));
    const totalOf = (index: number) => series.reduce((sum, item) => sum + (item.values[index] ?? 0), 0);

    const segmentRows = (values: readonly (readonly (number | null)[])[]) => categories.map((_, index) => segmentsOf(values.map((item) => item[index] ?? 0), stacked));
    const rows = segmentRows(series.map((item) => item.values));
    const drawn = segmentRows(useTween(series.map((item) => item.values.slice(0, count)), JSON.stringify([asTable, flat, stacked, count, series.map((item) => item.name)])));
    const chosen = useRange({ range, onRangeChange: flat ? undefined : onRangeChange }, count);
    if (flat && onRangeChange) warn("[Chart] `onRangeChange` works only on vertical bars.");
    const ends = rows.flat().map((segment) => segment.to);
    const [min, max] = [Math.min(0, ...ends), Math.max(0, ...ends)];
    const lanes = stacked ? 1 : series.length;

    const readRows = (index: number) => [
      ...series.map((item, at) => ({ name: item.name, value: show(item.values[index]), color: colors[at]!, mark: "rect" as const })),
      ...(stacked ? [{ name: text.total, value: format(totalOf(index)) }] : []),
    ];

    /** 막대 하나. `at`은 막대가 놓인 자리(굵기 방향), `scale`은 값이 뻗는 방향이다. */
    const bar = (segment: Segment, index: number, at: number, size: number, scale: (value: number) => number, active: number | null, part: ChartRange | null = null) => {
      const [a, b] = [scale(segment.from), scale(segment.to)];
      // 쌓은 조각 사이는 배경색 틈으로 나눈다. 틈보다 얇은 조각은 그대로 둔다.
      const gap = segment.from !== 0 && Math.abs(b - a) > GAP * 2 ? GAP : 0;
      const start = a + Math.sign(b - a) * gap;
      const up = segment.to >= segment.from;
      const [edge, length] = [Math.min(start, b), Math.abs(b - start)];
      const end: End = !segment.tip ? null : flat ? (up ? "right" : "left") : up ? "top" : "bottom";
      return (
        <path
          key={`${index}-${segment.series}`}
          className="dds-chart__bar"
          data-on={active === index || undefined}
          data-outside={(part && (index < part.start || index > part.end)) || undefined}
          data-grow={flat ? (up ? "right" : "left") : up ? "up" : "down"}
          style={{ fill: colors[segment.series], "--_index": index } as React.CSSProperties}
          d={flat ? barPath(edge, at, length, size, end) : barPath(at, edge, size, length, end)}
        />
      );
    };

    const vertical = () => {
      const ticks = niceTicks(min, max);
      const [low, high] = [ticks[0]!, ticks.at(-1)!];
      // 눈금은 바로 새 값이라, 움직이는 동안의 앞 값이 그림 밖으로 나가지 않게 막는다.
      const y = (value: number) => height - BOTTOM - ((Math.max(low, Math.min(high, value)) - low) / (high - low)) * (height - BOTTOM - TOP);
      const x0 = axisWidth(ticks, formatAxis);
      const bandOf = (width: number) => (width - 12 - x0) / count;
      return {
        height,
        pick: (x: number, _y: number, width: number) => {
          const index = Math.floor((x - x0) / bandOf(width));
          return index >= 0 && index < count ? index : null;
        },
        at: (index: number, width: number) => ({ x: x0 + bandOf(width) * (index + 0.5), y: y(Math.max(0, ...rows[index]!.map((segment) => segment.to))) }),
        draw: (width: number, active: number | null, part: ChartRange | null) => {
          const band = bandOf(width);
          const size = Math.max(1, Math.min(stacked ? 24 : lanes > 1 ? 18 : 24, (band * 0.76 - GAP * (lanes - 1)) / lanes));
          const group = lanes * size + GAP * (lanes - 1);
          const center = (index: number) => x0 + band * (index + 0.5);
          return (
            <>
              <YAxis ticks={ticks} y={y} x0={x0} x1={width - 12} format={formatAxis} />
              <XLabels labels={categories.map(labelOf)} x={center} y={height - 8} />
              {part ? <RangeBand left={x0 + band * part.start} right={x0 + band * (part.end + 1)} top={TOP} bottom={height - BOTTOM} /> : null}
              {drawn.map((segments, index) =>
                segments.map((segment) => bar(segment, index, center(index) - group / 2 + (stacked ? 0 : segment.series * (size + GAP)), size, y, active, part)),
              )}
            </>
          );
        },
      };
    };

    const horizontal = () => {
      const size = lanes > 1 ? 10 : 14;
      const row = ROW_LABEL + thick + ROW_GAP;
      // 나란한 막대에 값을 모두 적으면 숫자만 보인다. 값 풍선과 표에 맡긴다.
      const tips = lanes === 1 ? categories.map((_, index) => stacked ? format(totalOf(index)) : show(series[0]?.values[index])) : [];
      const room = tips.length ? Math.max(...tips.map(textWidth)) * 1.1 + 10 : 0;
      const scaleOf = (width: number) => (value: number) => (max === min ? 0 : ((Math.max(min, Math.min(max, value)) - min) / (max - min)) * Math.max(0, width - room));
      const top = (index: number) => index * row + ROW_LABEL;
      return {
        height: count * row - ROW_GAP,
        pick: (_x: number, y: number) => {
          const index = Math.floor(y / row);
          return index >= 0 && index < count ? index : null;
        },
        at: (index: number, width: number) => ({ x: Math.min(width * 0.6, scaleOf(width)(Math.max(0, ...rows[index]!.map((segment) => segment.to)))), y: top(index) + thick / 2 }),
        draw: (width: number, active: number | null) => {
          const scale = scaleOf(width);
          return drawn.map((segments, index) => (
            <g key={index}>
              <text className="dds-chart__axis" x={0} y={top(index) - 7}>{fit(labelOf(categories[index]!), width)}</text>
              {segments.map((segment) => bar(segment, index, top(index) + (stacked ? 0 : segment.series * (size + GAP)), size, scale, active))}
              {tips[index] ? (
                <text className="dds-chart__value" x={scale(Math.max(0, ...segments.map((segment) => segment.to))) + 8} y={top(index) + thick / 2} dy="0.34em">{tips[index]}</text>
              ) : null}
            </g>
          ));
        },
      };
    };

    const filled = count > 0 && series.length > 0;
    const thick = lanes * (lanes > 1 ? 10 : 14) + GAP * (lanes - 1);
    const { isWaiting, places } = usePlaces(Boolean(loading) && !series.some((item) => item.values.some((value) => value != null)), text.loading(name), () =>
      flat ? rowPlaces(count || 5, thick, false) : plotPlaces(height, "bars"),
    );
    const shape = filled && !asTable ? (flat ? horizontal() : vertical()) : null;
    return (
      <div ref={ref} {...props} className={join("dds-chart", className)}>
        {series.length > 1 && !asTable ? <Legend items={series.map((item, index) => ({ name: item.name, color: colors[index]!, mark: "rect" }))} /> : null}
        {places}
        {isWaiting ? null : shape ? (
          <Plot
            name={name}
            hint={!flat && onRangeChange ? `${text.hint} ${text.rangeHint}` : text.hint}
            select={flat || !onRangeChange ? undefined : { ...chosen, endHint: text.rangeEnd, say: ({ start, end }) => text.range(titleOf(categories[start]!), titleOf(categories[end]!)) }}
            height={shape.height}
            count={count}
            pick={shape.pick}
            read={(index, width) => ({ title: titleOf(categories[index]!), rows: readRows(index), ...shape.at(index, width) })}
          >
            {shape.draw}
          </Plot>
        ) : filled ? (
          <ValueTable
            name={name}
            range={chosen.range}
            head={[...series.map((item) => item.name), ...(stacked ? [text.total] : [])]}
            rows={categories.map((category, index) => [titleOf(category), ...readRows(index).map((row) => row.value)])}
          />
        ) : (
          <p className="dds-chart__empty">{text.empty}</p>
        )}
      </div>
    );
  },
);
BarChart.displayName = "BarChart";
