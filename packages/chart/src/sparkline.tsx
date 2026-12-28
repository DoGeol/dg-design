import "./chart.css";

import * as React from "react";

import { join } from "./frame";

export interface SparklineProps extends Omit<React.SVGAttributes<SVGSVGElement>, "values" | "children"> {
  values: readonly number[];
  /** 없으면 꾸밈으로 보고 읽지 않는다. 옆에 숫자가 없을 때만 적는다. */
  label?: string;
}

const [WIDTH, HEIGHT, PAD] = [100, 32, 5];

/** 숫자 옆에 두는 작은 추세선. 축도 값 풍선도 없다. */
export const Sparkline = React.forwardRef<SVGSVGElement, SparklineProps>(({ values, label, className, ...props }, ref) => {
  if (values.length < 2) return null;
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const x = (index: number) => (index / (values.length - 1)) * WIDTH;
  // 값이 모두 같으면 가운데에 곧은 선을 긋는다.
  const y = (value: number) => (high === low ? HEIGHT / 2 : HEIGHT - PAD - ((value - low) / (high - low)) * (HEIGHT - PAD * 2));
  const path = values.map((value, index) => `${index ? "L" : "M"}${x(index).toFixed(1)},${y(value).toFixed(1)}`).join("");
  const last = values.length - 1;
  const end = `M${WIDTH},${y(values[last]!).toFixed(1)}h0`;
  return (
    <svg ref={ref} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} {...props} className={join("dds-chart dds-chart--spark", className)}>
      <path className="dds-chart__area" style={{ fill: "var(--dds-chart-1)" }} d={`${path}L${x(last)},${HEIGHT}L${x(0)},${HEIGHT}Z`} />
      <path className="dds-chart__line" style={{ stroke: "var(--dds-chart-1)" }} d={path} />
      {/* 가로로만 늘어나는 그림이라 원은 찌그러진다. 길이 없는 선의 둥근 끝으로 점을 찍는다. */}
      <path className="dds-chart__spark-ring" d={end} />
      <path className="dds-chart__spark-dot" style={{ stroke: "var(--dds-chart-1)" }} d={end} />
    </svg>
  );
});
Sparkline.displayName = "Sparkline";
