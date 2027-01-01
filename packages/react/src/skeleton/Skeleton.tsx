import "../internal/sr-only.css";
import "./skeleton.css";

import { cva } from "class-variance-authority";
import clsx from "clsx";
import * as React from "react";

import { useLoadingPhase, useSkeletonWave } from "../internal/skeleton-loading";

const skeleton = cva("dds-skeleton", {
  variants: {
    radius: {
      none: "dds-skeleton--radius_none",
      small: "dds-skeleton--radius_small",
      medium: "dds-skeleton--radius_medium",
      full: "dds-skeleton--radius_full",
    },
  },
  defaultVariants: {
    radius: "medium",
  },
});

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  radius?: "none" | "small" | "medium" | "full";
}

export const Skeleton = React.forwardRef<HTMLDivElement, SkeletonProps>(
  ({ className, radius, "aria-hidden": ariaHidden, ...props }, ref) => (
    <div
      ref={ref}
      aria-hidden={ariaHidden ?? true}
      className={clsx(skeleton({ radius }), className)}
      {...props}
    />
  ),
);
Skeleton.displayName = "Skeleton";

export interface SkeletonTextProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> {
  /** 줄 수. 둘 이상이면 마지막 줄이 짧다. 기본 1. */
  lines?: number;
}

/** 글이 올 자리. 놓인 곳의 글자 크기와 줄 높이를 그대로 따라, 내용이 와도 아래가 밀리지 않는다. */
export const SkeletonText = React.forwardRef<HTMLSpanElement, SkeletonTextProps>(({ lines = 1, className, ...props }, ref) => (
  <span ref={ref} aria-hidden="true" className={clsx("dds-skeleton-text", className)} {...props}>
    {Array.from({ length: lines }, (_, index) => (
      <span key={index} className="dds-skeleton-text__line"><span className="dds-skeleton" /></span>
    ))}
  </span>
));
SkeletonText.displayName = "SkeletonText";

export interface SkeletonGroupProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
  loading: boolean;
  /** 불러오는 동안 보일 자리. `Skeleton`과 `SkeletonText`로 내용과 같은 모양을 만든다. 읽히지 않는다. */
  fallback: React.ReactNode;
  /** 자리가 보이면 화면 낭독기가 읽는 말. 예: "주문 목록을 불러오는 중입니다". */
  label: string;
  /**
   * 빛의 움직임. 주지 않으면 바깥의 `data-dds-skeleton`을 따르고, 그것도 없으면 `wave`다.
   * - `wave`: 묶음 전체를 빛 한 줄기가 지나간다.
   * - `pulse`: 모두 함께 옅어졌다 돌아온다.
   * - `shimmer`: 칸마다 제 폭만큼 빛이 지나간다.
   */
  animation?: "wave" | "pulse" | "shimmer";
  /** 내용. 처음 불러오는 동안에는 그리지 않는다. */
  children?: React.ReactNode;
}

/** 불러오는 영역 하나. 금방 끝나면 자리를 보이지 않고, 보였으면 겹쳐 옅어지며 내용으로 바뀐다. */
export const SkeletonGroup = React.forwardRef<HTMLDivElement, SkeletonGroupProps>(
  ({ loading, fallback, label, animation, className, children, ...props }, ref) => {
    const { phase, isFirst } = useLoadingPhase(loading);
    // 다시 불러올 때는 앞의 내용을 잠깐 더 둔다. 바로 비우면 금방 끝나도 화면이 번쩍인다.
    const last = React.useRef(children);
    React.useEffect(() => { if (!loading) last.current = children; });
    const kept = phase === "hidden" && !isFirst;
    const isWaiting = phase === "shown" || (phase === "hidden" && !kept);
    const fallbackRef = React.useRef<HTMLDivElement>(null);
    useSkeletonWave(fallbackRef, isWaiting);
    return (
      <div ref={ref} data-dds-skeleton={animation} {...props} data-phase={phase} className={clsx("dds-skeleton-group", className)}>
        {/* 내용이 바뀌기 전부터 있어야 읽힌다. */}
        <span role="status" className="dds-sr-only">{phase === "shown" ? label : null}</span>
        {isWaiting || phase === "leaving" ? (
          <div ref={fallbackRef} aria-hidden="true" data-late={isFirst || undefined} className="dds-skeleton-group__fallback">{fallback}</div>
        ) : null}
        {isWaiting ? null : <div className="dds-skeleton-group__content">{kept ? last.current : children}</div>}
      </div>
    );
  },
);
SkeletonGroup.displayName = "SkeletonGroup";
