import "./notification-badge.css";

import { cva } from "class-variance-authority";
import clsx from "clsx";
import * as React from "react";

const notificationBadge = cva("dds-notification-badge", {
  variants: {
    intent: {
      critical: "dds-notification-badge--intent_critical",
      brand: "dds-notification-badge--intent_brand",
    },
    shape: {
      dot: "dds-notification-badge--dot",
      pill: "dds-notification-badge--pill",
    },
  },
});

export interface NotificationBadgeProps
  extends Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> {
  /** 알림 개수. 생략하면 라벨 없는 dot으로 렌더된다. */
  count?: number;
  /** 이 값을 넘으면 "{max}+"로 표시한다. */
  max?: number;
  /** count === 0일 때도 "0"을 표시할지 여부. 기본은 미렌더(전체 컴포넌트가 null). */
  isShowEmpty?: boolean;
  intent?: "critical" | "brand";
}

export const NotificationBadge = React.forwardRef<HTMLSpanElement, NotificationBadgeProps>(
  (
    { className, count, max = 99, isShowEmpty = false, intent = "critical", ...props },
    ref,
  ) => {
    // 낙관적 갱신의 -1이나 아직 없는 집계(NaN)는 0으로 본다. 생략(undefined)만 dot이다.
    const isDot = count === undefined;
    const safeCount = isDot ? undefined : Math.max(0, count) || 0;
    // count === 0 && !isShowEmpty는 컴포넌트 전체를 렌더하지 않는다(빈 span도 아님).
    if (safeCount === 0 && !isShowEmpty) return null;

    const label = safeCount === undefined || safeCount <= max ? safeCount : `${max}+`;

    return (
      <span
        ref={ref}
        className={clsx(notificationBadge({ intent, shape: isDot ? "dot" : "pill" }), className)}
        {...props}
      >
        {label}
      </span>
    );
  },
);
NotificationBadge.displayName = "NotificationBadge";
