import "../internal/overlay-motion.css";
import "./popover.css";

import type { Placement } from "@floating-ui/dom";
import { Slot } from "@radix-ui/react-slot";
import clsx from "clsx";
import * as React from "react";
import { createPortal } from "react-dom";

import { FieldContext } from "../field/field-context";
import { mergeRefs } from "../internal/merge-refs";
import { enterPanelOnTab, leavePanelOnTab } from "../internal/overlay-tab";
import { PanelGuard } from "../internal/panel-guard";
import { useOverlay } from "../internal/use-overlay";
import { PopoverContext, usePopoverContext, type PopoverContextValue } from "./popover-context";

export interface PopoverRootProps {
  /** controlled 모드. 넘기면 `onOpenChange`로만 상태가 바뀐다. */
  open?: boolean;
  /** uncontrolled 모드의 초기값. */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** floating 배치. 공간이 부족하면 flip이 알아서 뒤집는다. */
  placement?: Placement;
  /**
   * 열릴 때 Content(tabIndex=-1)로 포커스를 옮기고 닫힐 때 트리거로 복귀할지 — Dialog 관례.
   * 안쪽에 `autoFocus` 요소가 있으면 그쪽이 받는다.
   * false면 포커스를 아예 건드리지 않는다(예: 입력 중이던 필드 옆에 뜨는 참조용 팝오버).
   */
  autoFocus?: boolean;
  /** `autoFocus`일 때 Content 대신 포커스할 요소 — Dialog·Sheet와 같은 이름·타입. */
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  /** ESC로 닫히는지. */
  closeOnEscape?: boolean;
  /** 바깥 클릭으로 닫히는지. false면 Tab으로 패널을 벗어나도 열려 있다. */
  closeOnOutsideClick?: boolean;
  children?: React.ReactNode;
}

export function PopoverRoot({
  open,
  defaultOpen = false,
  onOpenChange,
  placement = "bottom",
  autoFocus = true,
  initialFocusRef,
  closeOnEscape = true,
  closeOnOutsideClick = true,
  children,
}: PopoverRootProps) {
  const focusContent = React.useCallback(
    (content: HTMLElement) => {
      if (!autoFocus) return;
      if (!initialFocusRef?.current && content.contains(document.activeElement)) return;
      (initialFocusRef?.current ?? content).focus();
    },
    [autoFocus, initialFocusRef],
  );

  const overlay = useOverlay({
    open,
    defaultOpen,
    onOpenChange,
    placement,
    onOpenFocus: focusContent,
    closeOnEscape,
    closeOnOutsideClick,
  });
  const triggerId = React.useId();

  const value = React.useMemo<PopoverContextValue>(
    () => ({ ...overlay, triggerId, closeOnOutsideClick }),
    [overlay, triggerId, closeOnOutsideClick],
  );

  return <PopoverContext.Provider value={value}>{children}</PopoverContext.Provider>;
}
PopoverRoot.displayName = "Popover.Root";

export interface PopoverTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** 자식 요소에 동작만 얹는다 (예: DDS Button을 트리거로). */
  asChild?: boolean;
}

export const PopoverTrigger = React.forwardRef<HTMLButtonElement, PopoverTriggerProps>(
  ({ asChild, onClick, onKeyDown, ...props }, ref) => {
    const context = usePopoverContext("Popover.Trigger");
    const setRef = React.useMemo(
      () => mergeRefs(ref, context.setTriggerNode as React.Ref<HTMLButtonElement>),
      [ref, context.setTriggerNode],
    );
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={setRef}
        id={context.triggerId}
        type={asChild ? undefined : "button"}
        aria-expanded={context.open}
        aria-controls={context.open ? context.contentNode?.id : undefined}
        onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
          onClick?.(event);
          if (!event.defaultPrevented) context.setOpen(!context.open);
        }}
        onKeyDown={(event: React.KeyboardEvent<HTMLButtonElement>) => {
          onKeyDown?.(event);
          if (context.open) enterPanelOnTab(event, context.contentNode);
        }}
        {...props}
      />
    );
  },
);
PopoverTrigger.displayName = "Popover.Trigger";

export interface PopoverContentProps extends React.HTMLAttributes<HTMLDivElement> {}

export const PopoverContent = React.forwardRef<HTMLDivElement, PopoverContentProps>(
  ({ className, onKeyDown, ...props }, ref) => {
    const context = usePopoverContext("Popover.Content");
    const setRef = React.useMemo(
      () =>
        mergeRefs(
          ref,
          context.contentRef as React.RefObject<HTMLDivElement | null>,
          context.setContentNode as React.Ref<HTMLDivElement>,
        ),
      [ref, context.contentRef, context.setContentNode],
    );
    if (!context.present || !context.container) return null;

    const edge = {
      content: context.contentNode,
      trigger: context.triggerNode,
      close: context.closeOnOutsideClick ? () => context.setOpen(false) : undefined,
    };

    return createPortal(
      // 바깥 Field 안에서 열려도 안쪽 입력은 그 Field의 컨트롤이 아니다 — 라벨·필수·오류를 물려받지 않게 끊는다.
      <FieldContext.Provider value={undefined}>
        {context.open ? <PanelGuard side="start" {...edge} /> : null}
        <div
          ref={setRef}
          id={`${context.triggerId}-content`}
          role="group"
          // aria-labelledby가 aria-label을 이기므로 앱이 이름을 주면 비켜난다.
          aria-labelledby={props["aria-label"] ? undefined : context.triggerNode?.id}
          tabIndex={-1}
          data-state={context.open ? "open" : "closed"}
          className={clsx("dds-popover__content", className)}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            leavePanelOnTab(event, edge);
          }}
          {...props}
        />
        {context.open ? <PanelGuard side="end" {...edge} /> : null}
      </FieldContext.Provider>,
      context.container,
    );
  },
);
PopoverContent.displayName = "Popover.Content";

export interface PopoverArrowProps extends React.HTMLAttributes<HTMLDivElement> {}

export const PopoverArrow = React.forwardRef<HTMLDivElement, PopoverArrowProps>(
  ({ className, ...props }, ref) => {
    const context = usePopoverContext("Popover.Arrow");
    const setRef = React.useMemo(
      () => mergeRefs(ref, context.setArrowNode as React.Ref<HTMLDivElement>),
      [ref, context.setArrowNode],
    );
    return (
      <div
        ref={setRef}
        aria-hidden="true"
        className={clsx("dds-popover__arrow", className)}
        {...props}
      />
    );
  },
);
PopoverArrow.displayName = "Popover.Arrow";

export interface PopoverCloseProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
}

export const PopoverClose = React.forwardRef<HTMLButtonElement, PopoverCloseProps>(
  ({ asChild, onClick, ...props }, ref) => {
    const context = usePopoverContext("Popover.Close");
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : "button"}
        onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
          onClick?.(event);
          if (!event.defaultPrevented) context.setOpen(false);
        }}
        {...props}
      />
    );
  },
);
PopoverClose.displayName = "Popover.Close";

/**
 * compound: Popover.Root/Trigger/Content/Arrow/Close.
 * 로직(상태·presence·비모달 스택·floating 배치·단일 열림)은 DropdownMenu·Select와 공유하는
 * `internal/use-overlay`에 있고 여기는 조립과 스타일만 맡는다. Content의 role은 기본 "group" —
 * dialog는 쓰지 않는다(모달 아님, 별도 초점 관리 없음). 소비자가 props로 덮어쓸 수 있다.
 */
export const Popover = {
  Root: PopoverRoot,
  Trigger: PopoverTrigger,
  Content: PopoverContent,
  Arrow: PopoverArrow,
  Close: PopoverClose,
};
