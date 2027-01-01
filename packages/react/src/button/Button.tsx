import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import clsx from "clsx";
import * as React from "react";

import { devWarn } from "../internal/dev-warning";
import type { NamedGroupProps } from "../internal/named-group-props";
import { Spinner } from "../spinner/Spinner";

import "./button.css";

const button = cva("dds-button", {
  variants: {
    intent: {
      brand: "dds-button--intent_brand",
      neutral: "dds-button--intent_neutral",
      /** 되돌릴 수 없는 파괴적 액션(삭제·탈퇴)에만. 경고 표시가 아니라 실행 버튼이다. */
      critical: "dds-button--intent_critical",
    },
    variant: {
      solid: "dds-button--variant_solid",
      weak: "dds-button--variant_weak",
      ghost: "dds-button--variant_ghost",
      /** 테두리만 있는 보조 버튼. weak 버튼이 묻히는 중성 weak 표면(StatePanel 등) 위에서 쓴다. */
      outline: "dds-button--variant_outline",
    },
    size: {
      xsmall: "dds-button--size_xsmall",
      small: "dds-button--size_small",
      medium: "dds-button--size_medium",
      large: "dds-button--size_large",
    },
    /** 아이콘만 있는 정사각 버튼. 접근 이름은 소비자가 aria-label로 준다. */
    iconOnly: {
      true: "dds-button--icon-only",
    },
  },
  defaultVariants: {
    intent: "brand",
    variant: "solid",
    size: "medium",
  },
});

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof button> {
  /** 자식 엘리먼트에 버튼 스타일만 입힌다 — 링크를 버튼처럼 보이게 할 때. */
  asChild?: boolean;
  /** true면 Spinner 표시 + aria-disabled + aria-busy를 함께 켜고 누르기를 막는다. 포커스는 남는다. asChild와는 배타적(asChild 우선, loading 무시 + 개발 환경 경고). */
  loading?: boolean;
  /** 기본값 "auto" — 로딩이 바뀔 때 라벨과 중앙 Spinner가 150ms 교차 페이드한다.
   * "none"이면 즉시 바뀐다(폭 안정화는 그대로). asChild 경로에는 해당 없음. */
  motion?: "auto" | "none";
}

// 캡처에서 막아야 소비자·자식의 onClick, 폼 제출, 링크 이동이 함께 멈춘다.
const blockPress = (event: React.SyntheticEvent) => {
  event.preventDefault();
  event.stopPropagation();
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      intent,
      variant,
      size,
      iconOnly,
      asChild,
      loading,
      motion = "auto",
      disabled,
      children,
      onTransitionEnd,
      ...props
    },
    ref,
  ) => {
    // asChild면 Slot이 자식 하나만 받아야 해서 Spinner를 얹을 자리가 없다 — loading은 무시한다.
    if (loading && asChild) {
      devWarn(
        "Button: `asChild`와 `loading`은 함께 쓸 수 없습니다. `asChild`가 우선하고 `loading`은 무시됩니다.",
      );
    }

    // asChild면 이름을 자식에 바로 적는 일이 흔하다.
    const named = asChild && React.isValidElement<typeof props>(children) ? { ...children.props, ...props } : props;
    if (iconOnly && !named["aria-label"] && !named["aria-labelledby"]) {
      devWarn("Button: `iconOnly`는 접근 이름이 필요합니다. `aria-label`(또는 `aria-labelledby`)을 주세요.");
    }

    const classes = clsx(button({ intent, variant, size, iconOnly }), className);
    const isLoading = Boolean(loading) && !asChild;

    // 사라지는 동안에도 같은 레이어가 남아야 opacity 전환이 현재 값에서 이어진다 — 전환이
    // 끝나면(또는 애초에 모션이 없으면) 내린다. 로딩을 한 번도 안 쓴 버튼에는 아무것도 안 붙는다.
    const [spinnerMounted, setSpinnerMounted] = React.useState(isLoading);
    if (isLoading && !spinnerMounted) setSpinnerMounted(true);
    if (!isLoading && spinnerMounted && motion === "none") setSpinnerMounted(false);

    if (asChild) {
      // asChild는 Slot 경로 그대로 — 래퍼도 레이어도 얹지 않는다. Slot은 자식이 하나여야 하는데
      // `{false}{children}` 형태도 배열 2개로 세어 Children.only가 실패한다.
      // Slot의 props 타입에는 disabled가 없다(자식으로 그대로 흘려보낼 뿐) — 예전처럼 느슨하게 넘긴다.
      const Comp = Slot as React.ElementType;
      // <a>에는 네이티브 disabled가 없다 — 의미와 누르기 차단을 직접 준다. 가운데 버튼은 auxclick으로 온다.
      const blocked = disabled
        ? { "aria-disabled": true, "data-disabled": "", onClickCapture: blockPress, onAuxClickCapture: blockPress }
        : undefined;
      return (
        <Comp
          ref={ref}
          className={classes}
          disabled={disabled}
          onTransitionEnd={onTransitionEnd}
          {...props}
          {...blocked}
        >
          {children}
        </Comp>
      );
    }

    return (
      <button
        ref={ref}
        className={classes}
        disabled={disabled}
        aria-busy={isLoading || undefined}
        data-loading={isLoading || undefined}
        data-motion={motion === "auto" ? "" : undefined}
        {...props}
        // 로딩에 네이티브 disabled를 쓰면 누른 버튼이 포커스를 잃는다. 대신 누르기만 막고,
        // 포커스가 남아 새로 들어오게 된 키 핸들러(메뉴 트리거의 방향키 등)도 쉬게 한다.
        aria-disabled={isLoading || props["aria-disabled"]}
        {...(isLoading && { onClickCapture: blockPress, onKeyDown: undefined })}
        onTransitionEnd={(event) => {
          onTransitionEnd?.(event);
          // 버튼 자신의 색·누름 전환은 레이어 교차와 끝나는 시점이 달라 거른다.
          if (!isLoading && event.target !== event.currentTarget) setSpinnerMounted(false);
        }}
      >
        {/* 래퍼가 children의 자리를 그대로 잡아 로딩 중에도 버튼 크기가 바뀌지 않는다.
            레이어는 클래스 없이 data 속성으로 구분한다 — 색 스냅샷은 dds- 클래스만 훑는다. */}
        <span data-layer="content">{children}</span>
        <span data-layer="spinner" aria-hidden="true">
          {spinnerMounted ? <Spinner className="dds-button__spinner" size={size === "xsmall" ? "small" : undefined} aria-hidden="true" /> : null}
        </span>
      </button>
    );
  },
);
Button.displayName = "Button";

/** 묶음 이름은 주 행동을 적는다("발행"). */
export type ButtonGroupProps = NamedGroupProps;

/** 주 행동과 그 변형처럼 한 덩어리로 붙인 버튼들. `variant`·`size`는 버튼마다 같은 값으로 적는다. */
export const ButtonGroup = React.forwardRef<HTMLDivElement, ButtonGroupProps>(({ className, ...props }, ref) => (
  <div ref={ref} role="group" className={clsx("dds-button-group", className)} {...props} />
));
ButtonGroup.displayName = "ButtonGroup";
