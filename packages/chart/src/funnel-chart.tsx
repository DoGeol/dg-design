import "./chart.css";

import * as React from "react";

import { join, useChart, ValueTable } from "./frame";
import { formatNumber, formatPercent } from "./math";
import { useTween } from "./tween";
import { rowPlaces, usePlaces } from "./waiting";
import type { ChartBaseProps, ChartItem } from "./types";

export interface FunnelChartProps extends ChartBaseProps {
  /** 앞 단계부터. 막대의 길이는 첫 단계에 견준 것이다. */
  steps: readonly Omit<ChartItem, "color">[];
  /** 값의 이름. 표에 쓴다. 예: "회원". */
  valueName: string;
}

/** 단계마다 얼마나 남는지. 값이 늘 보여 값 풍선이 없다. */
export const FunnelChart = React.forwardRef<HTMLDivElement, FunnelChartProps>(
  ({ label, view, messages, loading, steps, valueName, format = formatNumber, className, ...props }, ref) => {
    const { name, asTable, text } = useChart({ label, view, messages });
    const drawn = useTween([steps.map((step) => step.value)], JSON.stringify([asTable, steps.map((step) => step.label)]))[0]!.map((value) => value ?? 0);
    const first = drawn[0] ?? 0;
    const kept = steps.map((step, index) => (index === 0 ? "" : text.ofPrevious(formatPercent(step.value, steps[index - 1]!.value))));
    const { isWaiting, places } = usePlaces(Boolean(loading) && !steps.some((step) => step.value), text.loading(name), () => rowPlaces(steps.length || 4, 14, true));
    return (
      <div ref={ref} {...props} className={join("dds-chart", className)}>
        {places}
        {isWaiting ? null : steps.length === 0 ? (
          <p className="dds-chart__empty">{text.empty}</p>
        ) : asTable ? (
          <ValueTable name={name} head={[valueName, text.share]} rows={steps.map((step, index) => [step.label, format(step.value), kept[index] || "–"])} />
        ) : (
          <ol className="dds-chart__funnel" aria-label={name}>
            {steps.map((step, index) => (
              <li key={index}>
                <span>{step.label}</span>
                <span className="dds-chart__funnel-value">
                  {kept[index] ? <small>{kept[index]}</small> : null}
                  {format(step.value)}
                </span>
                <span aria-hidden="true" className="dds-chart__funnel-track">
                  <span style={{ inlineSize: `${first > 0 ? Math.min(100, Math.max(0, (drawn[index]! / first) * 100)) : 0}%`, "--_index": index } as React.CSSProperties} />
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    );
  },
);
FunnelChart.displayName = "FunnelChart";
