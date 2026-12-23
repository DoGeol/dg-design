import "../internal/overlay-motion.css";
import "./sheet.css";

import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import clsx from "clsx";
import * as React from "react";
import { createPortal } from "react-dom";

import { FieldContext } from "../field/field-context";
import { mergeRefs } from "../internal/merge-refs";
import { createPanelParts } from "../internal/panel-parts";
import { useDragDismiss } from "../internal/use-drag-dismiss";
import { useModalRoot, type ModalRootOptions } from "../internal/use-modal-root";
import { SheetContext, useSheetContext, type SheetContextValue, type SheetSide } from "./sheet-context";

/** 스냅백 길이·곡선. WAAPI는 CSS 변수를 못 읽어 토큰과 같은 값을 적는다(base / easing-out). */
const SNAP_BACK_MS = 200;
const EASING = "cubic-bezier(0, 0, 0.2, 1)";

/** side마다 끌리는 축과 닫히는 쪽이 다르다 — 끌린 거리는 항상 닫히는 쪽이 양수다. */
const DRAG_BY_SIDE = {
  bottom: { axis: "y", towards: 1, at: (px: number) => `translateY(${px}px)`, out: "translateY(100%)" },
  top: { axis: "y", towards: -1, at: (px: number) => `translateY(${-px}px)`, out: "translateY(-100%)" },
  right: { axis: "x", towards: 1, at: (px: number) => `translateX(${px}px)`, out: "translateX(100%)" },
  left: { axis: "x", towards: -1, at: (px: number) => `translateX(${-px}px)`, out: "translateX(-100%)" },
} as const;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}

const content = cva("dds-sheet__content", {
  variants: {
    side: {
      left: "dds-sheet--side_left",
      right: "dds-sheet--side_right",
      top: "dds-sheet--side_top",
      bottom: "dds-sheet--side_bottom",
    },
    size: {
      default: "",
      fit: "dds-sheet--size_fit",
      tall: "dds-sheet--size_tall",
      full: "dds-sheet--size_full",
    },
  },
  defaultVariants: { size: "default" },
});

export interface SheetRootProps extends ModalRootOptions {
  /** 슬라이드해 들어오는 방향. 기본 `"right"`. */
  side?: SheetSide;
  children?: React.ReactNode;
}

/** 배선은 Dialog.Root와 같은 훅이고 `side`만 더한다. 컨텍스트는 나눠 Dialog가 side를 몰라도 되게 한다. */
export function SheetRoot({ side = "right", children, ...options }: SheetRootProps) {
  const root = useModalRoot(options);
  const value = React.useMemo<SheetContextValue>(() => ({ ...root, side }), [root, side]);
  return <SheetContext.Provider value={value}>{children}</SheetContext.Provider>;
}
SheetRoot.displayName = "Sheet.Root";

export interface SheetTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** 자식 요소에 동작만 얹는다 (예: DDS Button을 트리거로). */
  asChild?: boolean;
}

export const SheetTrigger = React.forwardRef<HTMLButtonElement, SheetTriggerProps>(
  ({ asChild, onClick, ...props }, ref) => {
    const context = useSheetContext("Sheet.Trigger");
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : "button"}
        aria-haspopup="dialog"
        aria-expanded={context.open}
        onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
          context.triggerRef.current = event.currentTarget;
          onClick?.(event);
          if (!event.defaultPrevented) context.setOpen(true);
        }}
        {...props}
      />
    );
  },
);
SheetTrigger.displayName = "Sheet.Trigger";

export interface SheetOverlayProps extends React.HTMLAttributes<HTMLDivElement> {}

export const SheetOverlay = React.forwardRef<HTMLDivElement, SheetOverlayProps>(
  ({ className, onPointerDown, onMouseDown, onClick, ...props }, ref) => {
    const context = useSheetContext("Sheet.Overlay");
    if (!context.present || !context.container) return null;

    return createPortal(
      <div
        ref={ref}
        data-state={context.open ? "open" : "closed"}
        className={clsx("dds-sheet__overlay", className)}
        onPointerDown={(event) => {
          onPointerDown?.(event);
          context.onOverlayPointerDown();
        }}
        onMouseDown={(event) => {
          onMouseDown?.(event);
          context.onOverlayMouseDown(event);
        }}
        onClick={(event) => {
          onClick?.(event);
          if (!event.defaultPrevented) context.onOverlayClick();
        }}
        {...props}
      />,
      context.container,
    );
  },
);
SheetOverlay.displayName = "Sheet.Overlay";

export interface SheetContentProps extends React.HTMLAttributes<HTMLDivElement>, Pick<VariantProps<typeof content>, "size"> {}

/**
 * `size`는 상하 Sheet의 높이다: default(20rem) · fit(내용 높이, 최대 90dvh) · tall(90dvh) · full(화면 전체).
 * 간단 → 상세 → 전체 단계 전환은 소비자가 size를 바꾸는 것으로 한다 — 같은 요소라 값·포커스가 남는다.
 * 좌우 Sheet에서는 무시한다.
 */
export const SheetContent = React.forwardRef<HTMLDivElement, SheetContentProps>(
  ({ className, size, ...props }, ref) => {
    const context = useSheetContext("Sheet.Content");
    const setRef = React.useMemo(
      () => mergeRefs(ref, context.contentRef as React.RefObject<HTMLDivElement | null>),
      [ref, context.contentRef],
    );
    if (!context.present || !context.container) return null;

    return createPortal(
      // 바깥 Field 안에서 열려도 안쪽 입력은 그 Field의 컨트롤이 아니다 — 라벨·필수·오류를 물려받지 않게 끊는다.
      <FieldContext.Provider value={undefined}>
        <div
          ref={setRef}
          role="dialog"
          aria-modal="true"
          tabIndex={-1}
          aria-labelledby={context.labelledBy}
          aria-describedby={context.describedBy}
          data-state={context.open ? "open" : "closed"}
          data-side={context.side}
          className={clsx(content({ side: context.side, size }), className)}
          {...props}
        />
      </FieldContext.Provider>,
      context.container,
    );
  },
);
SheetContent.displayName = "Sheet.Content";

export interface SheetTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {}

export const SheetTitle = React.forwardRef<HTMLHeadingElement, SheetTitleProps>(
  ({ className, id, ...props }, ref) => {
    const context = useSheetContext("Sheet.Title");
    const resolvedId = id ?? context.titleId;
    const register = context.register;

    React.useEffect(() => register("title", resolvedId), [register, resolvedId]);

    return (
      <h2 ref={ref} id={resolvedId} className={clsx("dds-sheet__title", className)} {...props} />
    );
  },
);
SheetTitle.displayName = "Sheet.Title";

export interface SheetDescriptionProps extends React.HTMLAttributes<HTMLParagraphElement> {}

export const SheetDescription = React.forwardRef<HTMLParagraphElement, SheetDescriptionProps>(
  ({ className, id, ...props }, ref) => {
    const context = useSheetContext("Sheet.Description");
    const resolvedId = id ?? context.descriptionId;
    const register = context.register;

    React.useEffect(() => register("description", resolvedId), [register, resolvedId]);

    return (
      <p
        ref={ref}
        id={resolvedId}
        className={clsx("dds-sheet__description", className)}
        {...props}
      />
    );
  },
);
SheetDescription.displayName = "Sheet.Description";

export interface SheetCloseProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
}

export const SheetClose = React.forwardRef<HTMLButtonElement, SheetCloseProps>(
  ({ asChild, onClick, ...props }, ref) => {
    const context = useSheetContext("Sheet.Close");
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
SheetClose.displayName = "Sheet.Close";

export interface SheetHandleProps extends React.HTMLAttributes<HTMLDivElement> {}

/**
 * 끌어서 닫는 손잡이. Content 안에 둔다.
 *
 * 끌기를 손잡이로 한정한 이유는 Content 어디서나 끌리면 시트 안의 스크롤 영역·버튼과 싸우기
 * 때문이다. 장식이라 `aria-hidden` 고정 — 키보드·보조기기는 ESC와 닫기 버튼으로 닫는다.
 */
export const SheetHandle = React.forwardRef<HTMLDivElement, SheetHandleProps>(
  ({ className, ...props }, ref) => {
    const context = useSheetContext("Sheet.Handle");
    const spec = DRAG_BY_SIDE[context.side];

    const { dragging, handlers } = useDragDismiss({
      axis: spec.axis,
      towards: spec.towards,
      // 임계 거리는 손잡이가 아니라 시트 크기로 잰다.
      sizeRef: context.contentRef,
      // 손잡이는 20px 남짓이라 문턱(4px)을 넘기도 전에 포인터가 밖으로 나간다.
      captureImmediately: true,
      onMove: (offset) => {
        const node = context.contentRef.current;
        if (node) node.style.transform = spec.at(offset);
      },
      onEnd: ({ dismissed, offset }) => {
        const node = context.contentRef.current;
        if (!node) return;
        const from = node.style.transform;
        node.style.transform = "";

        if (dismissed) {
          // 퇴장 keyframes가 멈춘 자리에서 시작하게 두 끝값을 넘긴다.
          node.style.setProperty("--dds-sheet-drag-from", spec.at(offset));
          node.style.setProperty("--dds-sheet-drag-to", spec.out);
          node.setAttribute("data-drag-out", "");
          context.setOpen(false);
          return;
        }

        // reduce에서는 되돌아가는 것도 이동이라 즉시 제자리다.
        if (prefersReducedMotion() || !from) return;
        node.animate([{ transform: from }, { transform: "none" }], {
          duration: SNAP_BACK_MS,
          easing: EASING,
        });
      },
    });

    // controlled 쪽이 닫기를 거절하면 열린 채로 남는다 — 퇴장 표시를 떼야 다음 닫기가
    // 묵은 끝값에서 시작하지 않는다. 손을 뗀 렌더와 setOpen은 한 번에 커밋된다.
    React.useEffect(() => {
      const node = context.contentRef.current;
      if (dragging || !context.open || !node?.hasAttribute("data-drag-out")) return;
      node.removeAttribute("data-drag-out");
      node.style.removeProperty("--dds-sheet-drag-from");
      node.style.removeProperty("--dds-sheet-drag-to");
    }, [dragging, context.open, context.contentRef]);

    return (
      <div
        ref={ref}
        aria-hidden="true"
        data-dragging={dragging ? "" : undefined}
        className={clsx("dds-sheet__handle", className)}
        {...props}
        {...handlers}
      />
    );
  },
);
SheetHandle.displayName = "Sheet.Handle";

const parts = createPanelParts("Sheet");
export const SheetToolbar = parts.Toolbar;
export const SheetBody = parts.Body;
export const SheetAside = parts.Aside;
export const SheetFooter = parts.Footer;

/**
 * compound: Sheet.Root/Trigger/Overlay/Content/Title/Description/Close + 작업형 Toolbar/Body/Aside/Footer.
 * Dialog와 대칭 — 차이는 `side`에 따라 슬라이드하는 방향뿐이고 모달 스택·presence·
 * 포커스 정책은 전부 동일 로직을 그대로 가져다 쓴다.
 */
export const Sheet = {
  Root: SheetRoot,
  Trigger: SheetTrigger,
  Overlay: SheetOverlay,
  Content: SheetContent,
  Handle: SheetHandle,
  Title: SheetTitle,
  Description: SheetDescription,
  Close: SheetClose,
  Toolbar: SheetToolbar,
  Body: SheetBody,
  Aside: SheetAside,
  Footer: SheetFooter,
};
