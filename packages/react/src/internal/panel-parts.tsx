import { Slot } from "@radix-ui/react-slot";
import clsx from "clsx";
import * as React from "react";

import { CloseIcon } from "../icon/close-icon";

import "./panel-parts.css";
import "./scroll-fade.css";

/** 포커스 링(2px + 간격 2px)까지 보이게 두는 여유. */
const RING = 4;
/** 아래쪽 흐린 띠(scroll-fade.css)까지 비켜 갈 때 더 스크롤할 폭. */
const FADE = 48 - RING;

/**
 * 한 열 배치에서 고정된 Toolbar·Footer·손잡이에 덮인 자리도 브라우저에는 스크롤 영역 안이라, 포커스가 그 뒤에
 * 멈춘다 — 드러날 만큼만 더 스크롤한다. scroll-margin은 이미 다 보이는 요소로 포커스가 돌아올 때도 본문을 민다.
 */
function revealFocus({ currentTarget: part, target }: React.FocusEvent<HTMLElement>): void {
  const content = part.parentElement;
  // 누르는 도중 본문이 움직이면 클릭이 빗나간다. 안에서 연 오버레이의 포커스도 React 트리를 타고 온다.
  if (!content || target === part || !part.contains(target)) return;
  if (!target.matches(":focus-visible") || content.querySelector(":active")) return;

  const view = content.getBoundingClientRect();
  let { top, bottom } = view;
  for (const child of content.children) {
    if (getComputedStyle(child).position !== "sticky") continue;
    const bar = child.getBoundingClientRect();
    if (bar.top + bar.bottom < view.top + view.bottom) top = Math.max(top, bar.bottom);
    else bottom = Math.min(bottom, bar.top);
  }

  const box = target.getBoundingClientRect();
  const above = top + RING - box.top;
  const below = box.bottom + RING - bottom;
  // 둘 다 넘치면 보이는 폭보다 큰 요소다 — 어느 쪽을 맞춰도 반대쪽이 가려져 그대로 둔다.
  if (above > 0 && below < 0) content.scrollTop -= Math.min(above, -below);
  else if (below > 0 && above < 0) content.scrollTop += Math.min(below + FADE, -above);
}

/**
 * 작업형 패널 부품 — Dialog·Sheet Content 직속에 둔다. 하나라도 있으면 Content가 작업형 배치
 * (위 Toolbar · 가운데 Body|Aside · 아래 Footer, Body만 스크롤)로 바뀌고, 없으면 확인형 그대로다.
 * Dialog와 Sheet가 같은 클래스를 쓰고 이름만 각자 붙인다.
 */
export function createPanelParts(owner: string) {
  const Toolbar = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, ...props }, ref) => (
    <div ref={ref} className={clsx("dds-panel__toolbar", className)} {...props} />
  ));
  Toolbar.displayName = `${owner}.Toolbar`;

  const Body = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, onFocus, ...props }, ref) => (
    <div
      ref={ref}
      className={clsx("dds-panel__body", className)}
      onFocus={(event) => {
        onFocus?.(event);
        revealFocus(event);
      }}
      {...props}
    />
  ));
  Body.displayName = `${owner}.Body`;

  /** 판단 자료·활동 같은 보조 구역. 넓으면 Body 옆, 좁으면 Body 뒤에 온다. */
  const Aside = React.forwardRef<HTMLElement, React.HTMLAttributes<HTMLElement>>(({ className, onFocus, ...props }, ref) => (
    <aside
      ref={ref}
      className={clsx("dds-panel__aside", className)}
      onFocus={(event) => {
        onFocus?.(event);
        revealFocus(event);
      }}
      {...props}
    />
  ));
  Aside.displayName = `${owner}.Aside`;

  /** 행동 줄. Body 열 아래에만 붙는다 — Aside 밑으로 이어지지 않는다. */
  const Footer = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, ...props }, ref) => (
    <div ref={ref} className={clsx("dds-panel__footer", className)} {...props} />
  ));
  Footer.displayName = `${owner}.Footer`;

  return { Toolbar, Body, Aside, Footer };
}

export interface PanelCloseProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** 자식 요소에 닫는 동작만 얹는다(예: DDS Button). */
  asChild?: boolean;
}

/** 내용을 주지 않으면 X 하나인 단추(이름 "닫기")를 그린다. 내용이나 asChild를 주면 동작만 얹고 모양은 앱이 정한다. */
export function createPanelClose(name: string, usePanel: (component: string) => { setOpen: (open: boolean) => void }) {
  const Close = React.forwardRef<HTMLButtonElement, PanelCloseProps>(({ asChild, className, children, onClick, ...props }, ref) => {
    const { setOpen } = usePanel(name);
    const isIcon = !asChild && children == null;
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : "button"}
        className={isIcon ? clsx("dds-panel__close", className) : className}
        aria-label={isIcon && !props["aria-labelledby"] ? "닫기" : undefined}
        onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
          onClick?.(event);
          if (!event.defaultPrevented) setOpen(false);
        }}
        {...props}
      >
        {isIcon ? <CloseIcon size={16} /> : children}
      </Comp>
    );
  });
  Close.displayName = name;
  return Close;
}
