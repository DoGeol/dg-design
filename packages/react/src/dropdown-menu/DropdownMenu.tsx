import "../internal/overlay-motion.css";

import type { Placement } from "@floating-ui/dom";
import { Slot } from "@radix-ui/react-slot";
import clsx from "clsx";
import * as React from "react";
import { createPortal } from "react-dom";

import { mergeRefs } from "../internal/merge-refs";
import { focusItem, getItems, moveFocus } from "../internal/roving-focus";
import { closeOnTab } from "../internal/select-core";
import { useOverlay } from "../internal/use-overlay";
import {
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  MENU_ITEM_ROLES,
} from "./menu-choice-items";
import { ignoreWhileClosing, MenuItem, type MenuItemProps } from "./menu-item";
import { DropdownMenuSubContent, DropdownMenuSubTrigger, MenuSub } from "./menu-sub";
import {
  DropdownMenuContext,
  useDropdownMenuContext,
  type DropdownMenuContextValue,
} from "./dropdown-menu-context";

import "./dropdown-menu.css";

export interface DropdownMenuRootProps {
  /** controlled 모드. 넘기면 `onOpenChange`로만 상태가 바뀐다. */
  open?: boolean;
  /** uncontrolled 모드의 초기값. */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** floating 배치. 공간이 부족하면 flip이 알아서 뒤집는다. */
  placement?: Placement;
  /** ESC로 닫히는지. */
  closeOnEscape?: boolean;
  /** 바깥 클릭으로 닫히는지. */
  closeOnOutsideClick?: boolean;
  children?: React.ReactNode;
}

export function DropdownMenuRoot({
  open,
  defaultOpen = false,
  onOpenChange,
  placement = "bottom-start",
  closeOnEscape = true,
  closeOnOutsideClick = true,
  children,
}: DropdownMenuRootProps) {
  // 초기 포커스는 Content가 아니라 첫 활성 항목 — APG menu button 표준.
  // 단 ArrowUp으로 열었을 때는 마지막 항목이다(같은 표준).
  const openToLastRef = React.useRef(false);
  const focusInitialItem = React.useCallback((content: HTMLElement) => {
    const items = getItems(content, MENU_ITEM_ROLES);
    focusItem(items, openToLastRef.current ? items.length - 1 : 0);
    openToLastRef.current = false;
  }, []);

  const overlay = useOverlay({
    open,
    defaultOpen,
    onOpenChange,
    placement,
    closeOnEscape,
    closeOnOutsideClick,
    onOpenFocus: focusInitialItem,
  });
  const triggerId = React.useId();
  const contentId = `${triggerId}-content`;

  const value = React.useMemo<DropdownMenuContextValue>(
    () => ({ ...overlay, triggerId, contentId, placement, openToLastRef }),
    [overlay, triggerId, contentId, placement],
  );

  return <DropdownMenuContext.Provider value={value}>{children}</DropdownMenuContext.Provider>;
}
DropdownMenuRoot.displayName = "DropdownMenu.Root";

export interface DropdownMenuTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** 자식 요소에 동작만 얹는다 (예: DDS Button을 트리거로). */
  asChild?: boolean;
}

export const DropdownMenuTrigger = React.forwardRef<HTMLButtonElement, DropdownMenuTriggerProps>(
  ({ asChild, onClick, onKeyDown, ...props }, ref) => {
    const context = useDropdownMenuContext("DropdownMenu.Trigger");
    // 매 렌더 새 콜백 ref를 넘기면 React가 null→node로 다시 호출해 상태가 왕복한다.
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
        aria-haspopup="menu"
        aria-controls={context.open ? context.contentId : undefined}
        aria-expanded={context.open}
        onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
          onClick?.(event);
          if (!event.defaultPrevented) context.setOpen(!context.open);
        }}
        onKeyDown={(event: React.KeyboardEvent<HTMLButtonElement>) => {
          onKeyDown?.(event);
          if (event.defaultPrevented) return;
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            // APG menu button: ArrowDown은 첫 항목, ArrowUp은 마지막 항목으로 연다.
            context.openToLastRef.current = event.key === "ArrowUp";
            context.setOpen(true);
          }
        }}
        {...props}
      />
    );
  },
);
DropdownMenuTrigger.displayName = "DropdownMenu.Trigger";

export interface DropdownMenuContentProps extends React.HTMLAttributes<HTMLDivElement> {}

export const DropdownMenuContent = React.forwardRef<HTMLDivElement, DropdownMenuContentProps>(
  ({ className, onKeyDown, ...props }, ref) => {
    const context = useDropdownMenuContext("DropdownMenu.Content");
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

    return createPortal(
      <div
        ref={setRef}
        id={context.contentId}
        role="menu"
        // Trigger에 id를 직접 주면 context.triggerId인 요소는 문서에 없다.
        aria-labelledby={context.triggerNode?.id || context.triggerId}
        data-state={context.open ? "open" : "closed"}
        className={clsx("dds-dropdown-menu__content", className)}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          // 메뉴 안에서 연 Popover·Dialog의 키도 React 트리를 타고 온다.
          if (event.defaultPrevented || !event.currentTarget.contains(event.target as Node)) return;
          closeOnTab(event, context.setOpen);
          if (moveFocus(context.contentRef.current, MENU_ITEM_ROLES, event.key)) event.preventDefault();
        }}
        {...props}
        {...ignoreWhileClosing(context.open, props)}
      />,
      context.container,
    );
  },
);
DropdownMenuContent.displayName = "DropdownMenu.Content";

export interface DropdownMenuItemProps extends MenuItemProps {}

export const DropdownMenuItem = React.forwardRef<HTMLButtonElement, DropdownMenuItemProps>((props, ref) => {
  const context = useDropdownMenuContext("DropdownMenu.Item");
  return <MenuItem ref={ref} {...props} close={() => context.setOpen(false)} />;
});
DropdownMenuItem.displayName = "DropdownMenu.Item";

export interface DropdownMenuSeparatorProps extends React.HTMLAttributes<HTMLDivElement> {}

export const DropdownMenuSeparator = React.forwardRef<HTMLDivElement, DropdownMenuSeparatorProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      role="separator"
      className={clsx("dds-dropdown-menu__separator", className)}
      {...props}
    />
  ),
);
DropdownMenuSeparator.displayName = "DropdownMenu.Separator";

export interface DropdownMenuLabelProps extends React.HTMLAttributes<HTMLDivElement> {}

export const DropdownMenuLabel = React.forwardRef<HTMLDivElement, DropdownMenuLabelProps>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={clsx("dds-dropdown-menu__label", className)} {...props} />
  ),
);
DropdownMenuLabel.displayName = "DropdownMenu.Label";

export interface DropdownMenuShortcutProps extends React.HTMLAttributes<HTMLSpanElement> {}

export const DropdownMenuShortcut = React.forwardRef<HTMLSpanElement, DropdownMenuShortcutProps>(
  ({ className, ...props }, ref) => (
    <span ref={ref} className={clsx("dds-dropdown-menu__shortcut", className)} {...props} />
  ),
);
DropdownMenuShortcut.displayName = "DropdownMenu.Shortcut";

export interface DropdownMenuItemIconProps extends React.HTMLAttributes<HTMLSpanElement> {}

/** 항목 앞 아이콘 자리. 장식이라 aria-hidden이고, 안의 아이콘 size와 무관하게 16으로 맞춘다. */
export const DropdownMenuItemIcon = React.forwardRef<HTMLSpanElement, DropdownMenuItemIconProps>(
  ({ className, ...props }, ref) => (
    <span
      ref={ref}
      aria-hidden="true"
      className={clsx("dds-dropdown-menu__item-icon", className)}
      {...props}
    />
  ),
);
DropdownMenuItemIcon.displayName = "DropdownMenu.ItemIcon";

export interface DropdownMenuSubProps {
  children?: React.ReactNode;
}

/** 항목에서 여는 하위 메뉴. 여닫힘만 갖고 DOM은 만들지 않는다. */
export function DropdownMenuSub({ children }: DropdownMenuSubProps) {
  return <MenuSub menu={useDropdownMenuContext("DropdownMenu.Sub")}>{children}</MenuSub>;
}
DropdownMenuSub.displayName = "DropdownMenu.Sub";

export { DropdownMenuCheckboxItem, DropdownMenuRadioGroup, DropdownMenuRadioItem };
export { DropdownMenuSubContent, DropdownMenuSubTrigger };
export type { DropdownMenuSubContentProps, DropdownMenuSubTriggerProps } from "./menu-sub";
export type {
  DropdownMenuCheckboxItemProps,
  DropdownMenuRadioGroupProps,
  DropdownMenuRadioItemProps,
} from "./menu-choice-items";

/**
 * compound: DropdownMenu.Root/Trigger/Content/Item/ItemIcon/CheckboxItem/RadioGroup/RadioItem/Sub/SubTrigger/SubContent/Separator/Label/Shortcut.
 * 로직(상태·presence·비모달 스택·roving·floating 배치)은 Select와 공유하는
 * `internal/use-overlay`·`internal/roving-focus`에 있고 여기는 조립과 스타일만 맡는다.
 */
export const DropdownMenu = {
  Root: DropdownMenuRoot,
  Trigger: DropdownMenuTrigger,
  Content: DropdownMenuContent,
  Item: DropdownMenuItem,
  ItemIcon: DropdownMenuItemIcon,
  CheckboxItem: DropdownMenuCheckboxItem,
  RadioGroup: DropdownMenuRadioGroup,
  RadioItem: DropdownMenuRadioItem,
  Sub: DropdownMenuSub,
  SubTrigger: DropdownMenuSubTrigger,
  SubContent: DropdownMenuSubContent,
  Separator: DropdownMenuSeparator,
  Label: DropdownMenuLabel,
  Shortcut: DropdownMenuShortcut,
};
