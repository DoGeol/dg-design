import "../internal/sr-only.css";
// 외관은 ghost/weak Button과 동형 계열(스펙) — 새 CSS를 쓰는 대신 button.css의 검증된
// 클래스를 그대로 얹는다. MultiSelect가 select.css를 재사용하는 것과 같은 방식.
import "../button/button.css";

import { Slot, Slottable } from "@radix-ui/react-slot";
import clsx from "clsx";
import * as React from "react";

import "./pagination.css";

type PaginationSize = "xsmall" | "small" | "medium";

/** Root의 size를 Link·Previous·Next가 Button size 클래스로 읽는다. */
const PaginationSizeContext = React.createContext<PaginationSize>("medium");

/** Link·Previous·Next가 공유하는 외관 클래스 계산. 활성은 중성 weak + 경계(pagination.css), 나머지는 ghost. */
function usePaginationLinkClass(isActive: boolean | undefined, className: string | undefined) {
  const size = React.useContext(PaginationSizeContext);
  return clsx(
    "dds-pagination__link",
    "dds-button",
    `dds-button--size_${size}`,
    isActive
      ? "dds-button--intent_neutral dds-button--variant_weak"
      : "dds-button--intent_neutral dds-button--variant_ghost",
    className,
  );
}

// 앵커엔 네이티브 disabled가 없다 — href를 떼 탐색을 막고, aria-disabled·data-disabled로
// 의미와 button.css 비활성 외관을 켜며, 클릭은 핸들러 호출 전에 막는다.
function anchorDisabledProps(
  disabled: boolean | undefined,
  { href, onClick, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement>,
): React.AnchorHTMLAttributes<HTMLAnchorElement> & { "data-disabled"?: "" } {
  if (!disabled) return { href, onClick, ...rest };
  // href가 없는 <a>는 generic role이라 aria-label·aria-disabled가 금지된다(ARIA 1.2) — 링크 역할을 명시해 둘 다 유효하게 둔다.
  return {
    ...rest,
    role: "link",
    "aria-disabled": true,
    tabIndex: -1,
    onClick: (event) => event.preventDefault(),
    "data-disabled": "",
  };
}

export interface PaginationRootProps extends React.HTMLAttributes<HTMLElement> {
  /** 쪽 번호 크기. Button의 같은 이름 size(28·36·40)다. 모바일 밀도에서는 셋 다 44 이상이다. */
  size?: PaginationSize;
}

export const PaginationRoot = React.forwardRef<HTMLElement, PaginationRootProps>(
  ({ className, size = "medium", ...props }, ref) => (
    <PaginationSizeContext.Provider value={size}>
      <nav
        ref={ref}
        aria-label="페이지네이션"
        className={clsx("dds-pagination", size !== "medium" && `dds-pagination--size_${size}`, className)}
        {...props}
      />
    </PaginationSizeContext.Provider>
  ),
);
PaginationRoot.displayName = "Pagination.Root";

export interface PaginationListProps extends React.HTMLAttributes<HTMLUListElement> {}

export const PaginationList = React.forwardRef<HTMLUListElement, PaginationListProps>(
  ({ className, ...props }, ref) => (
    <ul ref={ref} className={clsx("dds-pagination__list", className)} {...props} />
  ),
);
PaginationList.displayName = "Pagination.List";

export interface PaginationItemProps extends React.HTMLAttributes<HTMLLIElement> {}

export const PaginationItem = React.forwardRef<HTMLLIElement, PaginationItemProps>(
  ({ className, ...props }, ref) => (
    <li ref={ref} className={clsx("dds-pagination__item", className)} {...props} />
  ),
);
PaginationItem.displayName = "Pagination.Item";

export interface PaginationLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  /** 현재 페이지인지. true면 aria-current="page" + 활성 외관(중성 weak + 경계)을 함께 켠다. */
  isActive?: boolean;
  /** 자식 엘리먼트에 링크 스타일만 입힌다 — 라우터 Link로 교체할 때. */
  asChild?: boolean;
}

export const PaginationLink = React.forwardRef<HTMLAnchorElement, PaginationLinkProps>(
  ({ className, isActive, asChild, ...props }, ref) => {
    const Comp = asChild ? Slot : "a";
    return (
      <Comp
        ref={ref}
        aria-current={isActive ? "page" : undefined}
        className={usePaginationLinkClass(isActive, className)}
        {...props}
      />
    );
  },
);
PaginationLink.displayName = "Pagination.Link";

/** 저장소에 아이콘 모듈이 없다(Alert 선례) — Previous/Next 전용 방향 아이콘을 로컬로 둔다. */
function ChevronLeftIcon() {
  return (
    <svg className="dds-pagination__chevron" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M10 4l-4 4 4 4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg className="dds-pagination__chevron" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M6 4l4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface PaginationStepProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  /** 첫/마지막 쪽 등에서 이동을 막는다. aria-disabled·data-disabled가 붙고 href는 제거된다. */
  disabled?: boolean;
  /** 자식 엘리먼트에 모양·이름만 입힌다 — 라우터 Link나 button으로 교체할 때. 자식이 비어 있으면 기본 화살표가 들어간다. */
  asChild?: boolean;
}

// 자식(라우터 Link)의 href는 뗄 수 없다 — 자식 핸들러와 이동보다 먼저 capture에서 클릭을 막는다.
const childDisabledProps = {
  "aria-disabled": true,
  tabIndex: -1,
  "data-disabled": "",
  onClickCapture: (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
  },
};

/** Previous·Next 공통 몸통. */
const PaginationStep = React.forwardRef<
  HTMLAnchorElement,
  PaginationStepProps & { icon: React.ReactNode }
>(({ className, disabled, asChild, icon, children, ...props }, ref) => {
  const linkClass = usePaginationLinkClass(false, className);
  if (asChild) {
    return (
      <Slot ref={ref} className={linkClass} {...props} {...(disabled && childDisabledProps)}>
        <Slottable child={children}>{(content) => content ?? icon}</Slottable>
      </Slot>
    );
  }
  return (
    <a ref={ref} className={linkClass} {...anchorDisabledProps(disabled, props)}>
      {children ?? icon}
    </a>
  );
});
PaginationStep.displayName = "Pagination.Step";

export interface PaginationPreviousProps extends PaginationStepProps {
  /** 접근 이름. 기본값 "이전 페이지" — 앱 언어에 맞춰 교체(i18n 관례는 Toast closeLabel 참고). */
  label?: string;
}

export const PaginationPrevious = React.forwardRef<HTMLAnchorElement, PaginationPreviousProps>(
  ({ label = "이전 페이지", ...props }, ref) => (
    <PaginationStep ref={ref} aria-label={label} icon={<ChevronLeftIcon />} {...props} />
  ),
);
PaginationPrevious.displayName = "Pagination.Previous";

export interface PaginationNextProps extends PaginationStepProps {
  /** 접근 이름. 기본값 "다음 페이지". */
  label?: string;
}

export const PaginationNext = React.forwardRef<HTMLAnchorElement, PaginationNextProps>(
  ({ label = "다음 페이지", ...props }, ref) => (
    <PaginationStep ref={ref} aria-label={label} icon={<ChevronRightIcon />} {...props} />
  ),
);
PaginationNext.displayName = "Pagination.Next";

function DotsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <circle cx="3.5" cy="8" r="1.25" />
      <circle cx="8" cy="8" r="1.25" />
      <circle cx="12.5" cy="8" r="1.25" />
    </svg>
  );
}

export interface PaginationEllipsisProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** sr 전용 텍스트. 기본값 "더 많은 페이지". */
  label?: string;
}

export const PaginationEllipsis = React.forwardRef<HTMLSpanElement, PaginationEllipsisProps>(
  ({ className, label = "더 많은 페이지", children, ...props }, ref) => (
    <span ref={ref} className={clsx("dds-pagination__ellipsis", className)} {...props}>
      <span aria-hidden="true">{children ?? <DotsIcon />}</span>
      <span className="dds-sr-only">{label}</span>
    </span>
  ),
);
PaginationEllipsis.displayName = "Pagination.Ellipsis";

/**
 * compound: Pagination.Root/List/Item/Link/Previous/Next/Ellipsis.
 * 생략 계산·페이지 상태는 없다 — List 안에 Item을 몇 개 어떻게 나열할지는 소비자 몫이다.
 */
export const Pagination = {
  Root: PaginationRoot,
  List: PaginationList,
  Item: PaginationItem,
  Link: PaginationLink,
  Previous: PaginationPrevious,
  Next: PaginationNext,
  Ellipsis: PaginationEllipsis,
};
