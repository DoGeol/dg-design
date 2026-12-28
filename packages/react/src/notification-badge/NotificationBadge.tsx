import "./notification-badge.css";

import { cva } from "class-variance-authority";
import clsx from "clsx";
import * as React from "react";

import { mergeRefs } from "../internal/merge-refs";
import { prefersReducedMotion, springTiming, tokenTiming } from "../internal/motion-tokens";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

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
  /** 알림 개수. 생략하면 라벨 없는 dot으로 렌더된다. 늘어나면 한 번 튀어나온다. */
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

    const nodeRef = React.useRef<HTMLSpanElement>(null);
    const setRef = React.useMemo(() => mergeRefs(ref, nodeRef), [ref]);
    // "99+"처럼 보이는 글이 그대로면 움직이지 않는다.
    const shown = safeCount === undefined ? undefined : Math.min(safeCount, max + 1);
    const lastRef = React.useRef(shown);
    useIsomorphicLayoutEffect(() => {
      const last = lastRef.current;
      lastRef.current = shown;
      const node = nodeRef.current;
      if (!node?.animate || shown === undefined || last === undefined || shown <= last) return;
      const isNew = last === 0 && !isShowEmpty;
      if (isNew) node.animate({ opacity: [0, 1] }, tokenTiming(node, "fast"));
      // 앱이 자리를 잡는 데 쓴 transform과 겹치지 않게 scale을 따로 쓴다.
      if (!prefersReducedMotion()) node.animate({ scale: [isNew ? 0.5 : 0.75, 1] }, springTiming(node, "spring"));
    }, [shown, isShowEmpty]);

    // count === 0 && !isShowEmpty는 컴포넌트 전체를 렌더하지 않는다(빈 span도 아님).
    if (safeCount === 0 && !isShowEmpty) return null;

    const label = safeCount === undefined || safeCount <= max ? safeCount : `${max}+`;

    return (
      <span
        ref={setRef}
        className={clsx(notificationBadge({ intent, shape: isDot ? "dot" : "pill" }), className)}
        {...props}
      >
        {label}
      </span>
    );
  },
);
NotificationBadge.displayName = "NotificationBadge";
