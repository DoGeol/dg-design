import "../internal/overlay-motion.css";
import "./dialog.css";

import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import clsx from "clsx";
import * as React from "react";
import { createPortal } from "react-dom";

import { FieldContext } from "../field/field-context";
import { mergeRefs } from "../internal/merge-refs";
import { createPanelParts } from "../internal/panel-parts";
import { useModalRoot, type ModalRootOptions } from "../internal/use-modal-root";
import { DialogContext, useDialogContext } from "./dialog-context";

export interface DialogRootProps extends ModalRootOptions {
  children?: React.ReactNode;
}

export function DialogRoot({ children, ...options }: DialogRootProps) {
  return <DialogContext.Provider value={useModalRoot(options)}>{children}</DialogContext.Provider>;
}
DialogRoot.displayName = "Dialog.Root";

export interface DialogTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** 자식 요소에 동작만 얹는다 (예: DDS Button을 트리거로). */
  asChild?: boolean;
}

export const DialogTrigger = React.forwardRef<HTMLButtonElement, DialogTriggerProps>(
  ({ asChild, onClick, ...props }, ref) => {
    const context = useDialogContext("Dialog.Trigger");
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
DialogTrigger.displayName = "Dialog.Trigger";

export interface DialogOverlayProps extends React.HTMLAttributes<HTMLDivElement> {}

export const DialogOverlay = React.forwardRef<HTMLDivElement, DialogOverlayProps>(
  ({ className, onPointerDown, onMouseDown, onClick, ...props }, ref) => {
    const context = useDialogContext("Dialog.Overlay");
    if (!context.present || !context.container) return null;

    return createPortal(
      <div
        ref={ref}
        data-state={context.open ? "open" : "closed"}
        className={clsx("dds-dialog__overlay", className)}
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
DialogOverlay.displayName = "Dialog.Overlay";

const content = cva("dds-dialog__content", {
  variants: {
    size: {
      default: "",
      large: "dds-dialog__content--size_large",
      full: "dds-dialog__content--size_full",
    },
  },
  defaultVariants: { size: "default" },
});

export interface DialogContentProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof content> {}

/**
 * `size`: default(확인형 32rem) · large(작업형 48rem, 최대 90dvh) · full(화면 전체).
 * 크기를 바꿔도 같은 요소라 입력값·포커스가 남는다.
 */
export const DialogContent = React.forwardRef<HTMLDivElement, DialogContentProps>(
  ({ className, size, ...props }, ref) => {
    const context = useDialogContext("Dialog.Content");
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
          className={clsx(content({ size }), className)}
          {...props}
        />
      </FieldContext.Provider>,
      context.container,
    );
  },
);
DialogContent.displayName = "Dialog.Content";

export interface DialogTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {}

export const DialogTitle = React.forwardRef<HTMLHeadingElement, DialogTitleProps>(
  ({ className, id, ...props }, ref) => {
    const context = useDialogContext("Dialog.Title");
    const resolvedId = id ?? context.titleId;
    const register = context.register;

    React.useEffect(() => register("title", resolvedId), [register, resolvedId]);

    return (
      <h2 ref={ref} id={resolvedId} className={clsx("dds-dialog__title", className)} {...props} />
    );
  },
);
DialogTitle.displayName = "Dialog.Title";

export interface DialogDescriptionProps extends React.HTMLAttributes<HTMLParagraphElement> {}

export const DialogDescription = React.forwardRef<HTMLParagraphElement, DialogDescriptionProps>(
  ({ className, id, ...props }, ref) => {
    const context = useDialogContext("Dialog.Description");
    const resolvedId = id ?? context.descriptionId;
    const register = context.register;

    React.useEffect(() => register("description", resolvedId), [register, resolvedId]);

    return (
      <p
        ref={ref}
        id={resolvedId}
        className={clsx("dds-dialog__description", className)}
        {...props}
      />
    );
  },
);
DialogDescription.displayName = "Dialog.Description";

export interface DialogCloseProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
}

export const DialogClose = React.forwardRef<HTMLButtonElement, DialogCloseProps>(
  ({ asChild, onClick, ...props }, ref) => {
    const context = useDialogContext("Dialog.Close");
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
DialogClose.displayName = "Dialog.Close";

export interface DialogActionsProps extends React.HTMLAttributes<HTMLDivElement> {}

/** 짧은 확인 창의 버튼 줄. Footer와 달리 Content를 작업형 배치로 바꾸지 않는다. */
export const DialogActions = React.forwardRef<HTMLDivElement, DialogActionsProps>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={clsx("dds-dialog__actions", className)} {...props} />
  ),
);
DialogActions.displayName = "Dialog.Actions";

const parts = createPanelParts("Dialog");
export const DialogToolbar = parts.Toolbar;
export const DialogBody = parts.Body;
export const DialogAside = parts.Aside;
export const DialogFooter = parts.Footer;

/**
 * compound: Dialog.Root/Trigger/Overlay/Content/Title/Description/Actions/Close + 작업형 Toolbar/Body/Aside/Footer.
 * 로직(상태·presence·스택·inert·포커스)은 Sheet와 공유하는 `internal/use-modal-root`에 있고 여기는 조립과 스타일만 맡는다.
 */
export const Dialog = {
  Root: DialogRoot,
  Trigger: DialogTrigger,
  Overlay: DialogOverlay,
  Content: DialogContent,
  Title: DialogTitle,
  Description: DialogDescription,
  Actions: DialogActions,
  Close: DialogClose,
  Toolbar: DialogToolbar,
  Body: DialogBody,
  Aside: DialogAside,
  Footer: DialogFooter,
};
