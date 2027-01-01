import "../internal/sr-only.css";
import "./stat.css";

import clsx from "clsx";
import * as React from "react";

export interface StatMessages {
  /** 화살표 대신 읽는 말. */
  up: string;
  down: string;
}

const MESSAGES: StatMessages = { up: "증가", down: "감소" };

export interface StatProps extends React.HTMLAttributes<HTMLDivElement> {
  label: React.ReactNode;
  /** 단위까지 적은 값(`"9,824만 원"`). */
  value: React.ReactNode;
  /** 앞 기간과의 차이(`"12.4%"`). */
  change?: React.ReactNode;
  /** 차이의 방향. 화살표를 붙인다. */
  trend?: "up" | "down";
  /** 차이가 좋은지 나쁜지. 늘어서 나쁜 값도 있어 방향으로 정하지 않는다. 기본은 `neutral`이다. */
  intent?: "positive" | "critical" | "neutral";
  /** 무엇과 견준 차이인지(`"앞 30일보다"`). */
  description?: React.ReactNode;
  messages?: Partial<StatMessages>;
  /** 아래에 그릴 추세선. */
  children?: React.ReactNode;
}

/** 지표 하나 — 이름, 값, 앞 기간과의 차이. 면은 없다(`Card`에 넣는다). */
export const Stat = React.forwardRef<HTMLDivElement, StatProps>(
  ({ label, value, change, trend, intent = "neutral", description, messages, className, children, ...props }, ref) => (
    <div ref={ref} className={clsx("dds-stat", className)} {...props}>
      <dl className="dds-stat__list">
        <dt className="dds-stat__label">{label}</dt>
        <dd className="dds-stat__value">{value}</dd>
        {(change != null || description != null) && (
          <dd className="dds-stat__note">
            {change != null && (
              <span className={`dds-stat__change dds-stat__change--intent_${intent}`}>
                {trend && <span aria-hidden="true">{trend === "up" ? "↑" : "↓"} </span>}
                {change}
                {trend && <span className="dds-sr-only"> {messages?.[trend] ?? MESSAGES[trend]}</span>}
              </span>
            )}
            {description != null && <span>{description}</span>}
          </dd>
        )}
      </dl>
      {children}
    </div>
  ),
);
Stat.displayName = "Stat";
