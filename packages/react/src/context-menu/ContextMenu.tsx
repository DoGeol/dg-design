import "../internal/overlay-motion.css";
import "../dropdown-menu/dropdown-menu.css";

import type { VirtualElement } from "@floating-ui/dom";
import { Slot } from "@radix-ui/react-slot";
import clsx from "clsx";
import * as React from "react";
import { createPortal } from "react-dom";

import { pushDialog } from "../internal/dialog-stack";
import { mergeRefs } from "../internal/merge-refs";
import { focusItem, getItems, moveFocus } from "../internal/roving-focus";
import { closeOnTab } from "../internal/select-core";
import { useControllableState } from "../internal/use-controllable-state";
import { useNodeRef } from "../internal/use-node-ref";
import { useOutsidePress } from "../internal/use-outside-press";
import { useOverlayPosition } from "../internal/use-overlay-position";
import { usePortalContainer } from "../internal/use-portal-container";
import { usePresence } from "../internal/use-presence";
import {
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  MENU_ITEM_ROLES,
} from "../dropdown-menu/menu-choice-items";
import { ignoreWhileClosing, MenuItem, type MenuItemProps } from "../dropdown-menu/menu-item";
import { DropdownMenuSubContent, DropdownMenuSubTrigger, MenuSub } from "../dropdown-menu/menu-sub";
import {
  ContextMenuContext,
  useContextMenuContext,
  type ContextMenuContextValue,
} from "./context-menu-context";

/**
 * 트리거가 실제 DOM 요소가 아니라 우클릭 지점이라 `useOverlay`(클릭 토글·트리거 기준
 * 배치 전제)를 못 쓴다 — HoverCard가 hover 시맨틱 때문에 primitive를 직접 조립한 것과
 * 같은 이유로, 여기서도 `use-overlay-position`·`use-presence`·`dialog-stack`·
 * `use-controllable-state`를 직접 배선한다.
 */
export interface ContextMenuRootProps {
  /** controlled 모드. 넘기면 `onOpenChange`로만 상태가 바뀐다. */
  open?: boolean;
  /** uncontrolled 모드의 초기값. */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: React.ReactNode;
}

export function ContextMenuRoot({ open, defaultOpen = false, onOpenChange, children }: ContextMenuRootProps) {
  const [isOpen, setOpen] = useControllableState({
    value: open,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });
  const { present, ref: contentRef } = usePresence(isOpen);

  const [triggerNode, setTriggerNode, triggerRef] = useNodeRef();
  const [contentNode, setContentNode] = React.useState<HTMLElement | null>(null);
  const [virtualRef, setVirtualRef] = React.useState<VirtualElement | null>(null);

  const container = usePortalContainer(present, triggerRef);

  // 퇴장이 끝나면 마지막 커서 좌표를 버린다 — 남기면 다음에 좌표 없이 열릴 때(controlled open) 옛 위치로 뜬다.
  React.useEffect(() => {
    if (!present) setVirtualRef(null);
  }, [present]);

  // 좌표 없이 열리면(defaultOpen·controlled open) 트리거의 왼쪽 위를 기준으로 삼는다. 중앙이 아닌 이유:
  // 큰 트리거는 중앙이 화면 밖일 수 있고, 키보드로 여는 네이티브 컨텍스트 메뉴도 요소 모서리에서 뜬다.
  const anchor = React.useMemo<VirtualElement | null>(() => {
    if (virtualRef) return virtualRef;
    if (!triggerNode) return null;
    return {
      contextElement: triggerNode,
      getBoundingClientRect: () => {
        const { left, top } = triggerNode.getBoundingClientRect();
        return { x: left, y: top, width: 0, height: 0, top, left, right: left, bottom: top } as DOMRect;
      },
    };
  }, [virtualRef, triggerNode]);

  // 커서 좌표 기준 배치. bottom-start 계열 고정(스펙) — flip·shift는 훅 내부 미들웨어가 처리.
  useOverlayPosition(anchor, contentNode, isOpen, "bottom-start");

  const openAt = React.useCallback(
    (virtualElement: VirtualElement) => {
      setVirtualRef(virtualElement);
      setOpen(true);
    },
    [setOpen],
  );

  // 열리면 첫 항목으로 포커스, 닫히면(포커스가 아직 패널 안이면) 트리거로 돌려준다.
  // DropdownMenu의 onOpenFocus와 같은 idiom.
  React.useEffect(() => {
    if (!isOpen || !contentNode) return;
    focusItem(getItems(contentNode, MENU_ITEM_ROLES), 0);
    return () => {
      if (!triggerNode || !contentNode.contains(document.activeElement)) return;
      // 스크롤로 닫힌 경우 포커스가 화면을 도로 끌고 가지 않게 한다.
      triggerNode.focus({ preventScroll: true });
      if (document.activeElement === triggerNode || triggerNode.hasAttribute("tabindex")) return;
      // div나 href 없는 a처럼 포커스를 못 받는 트리거만 -1을 준다. 처음부터 주면 asChild 링크·버튼이 Tab 순서에서 빠진다.
      triggerNode.tabIndex = -1;
      triggerNode.focus({ preventScroll: true });
      // 비활성이거나 숨은 버튼은 그래도 못 받는다 — 남겨 두면 되살아난 뒤 Tab 순서에서 빠진다.
      if (document.activeElement !== triggerNode) triggerNode.removeAttribute("tabindex");
    };
  }, [isOpen, contentNode, triggerNode]);

  // 커서 좌표에 뜬 메뉴는 대상을 따라가지 못한다. 우클릭한 요소가 스크롤로 움직이면 닫는다 —
  // 움직임으로 판정해야 다른 영역의 스크롤이나 열기 직전 스크롤의 늦은 이벤트에 닫히지 않는다.
  React.useEffect(() => {
    const target = virtualRef?.contextElement;
    if (!isOpen || !target) return;
    const start = target.getBoundingClientRect();
    const onScroll = () => {
      const { left, top } = target.getBoundingClientRect();
      if (left !== start.left || top !== start.top) setOpen(false);
    };
    document.addEventListener("scroll", onScroll, true);
    return () => document.removeEventListener("scroll", onScroll, true);
  }, [isOpen, virtualRef, setOpen]);

  // 비모달 스택 등록 — ESC 라우팅만, 배경 inert·스크롤 잠금 없음(DropdownMenu와 동일).
  React.useEffect(() => {
    if (!isOpen || !container) return;
    return pushDialog({ container, onEscape: () => setOpen(false), modal: false });
  }, [isOpen, container, setOpen]);

  // 바깥 클릭 닫힘. 트리거를 다시 우클릭하면 mousedown이 먼저 여기로 잡혀 닫고,
  // 뒤이은 contextmenu가 새 좌표로 다시 연다 — 스펙이 명시적으로 허용한 "닫고 다시 열기".
  useOutsidePress({
    enabled: isOpen,
    container,
    isInside: (target) => !!contentRef.current?.contains(target),
    onOutside: () => setOpen(false),
  });

  const value = React.useMemo<ContextMenuContextValue>(
    () => ({
      open: isOpen,
      present,
      container,
      contentRef,
      triggerNode,
      setTriggerNode,
      setContentNode,
      setOpen,
      openAt,
    }),
    [isOpen, present, container, contentRef, triggerNode, setOpen, openAt],
  );

  return <ContextMenuContext.Provider value={value}>{children}</ContextMenuContext.Provider>;
}
ContextMenuRoot.displayName = "ContextMenu.Root";

export interface ContextMenuTriggerProps extends React.HTMLAttributes<HTMLDivElement> {
  /** 자식 요소에 동작만 얹는다 (예: 이미 렌더된 카드·리스트 행). */
  asChild?: boolean;
}

/**
 * **마우스 전용**: `contextmenu` 이벤트로만 연다. Shift+F10·메뉴 키·터치 long-press를 따로
 * 구현하지 않는다 — 브라우저가 그 입력에 `contextmenu`를 내면 열리지만(메뉴 키 등) 보장하지
 * 않는다. 보조 경로이므로 같은 동작을 화면의 다른 UI(더 보기 DropdownMenu 등)로도 제공한다.
 */
export const ContextMenuTrigger = React.forwardRef<HTMLDivElement, ContextMenuTriggerProps>(
  ({ asChild, onContextMenu, ...props }, ref) => {
    const context = useContextMenuContext("ContextMenu.Trigger");
    const setRef = React.useMemo(
      () => mergeRefs(ref, context.setTriggerNode as React.Ref<HTMLDivElement>),
      [ref, context.setTriggerNode],
    );
    const Comp = asChild ? Slot : "div";
    return (
      <Comp
        ref={setRef}
        onContextMenu={(event: React.MouseEvent<HTMLDivElement>) => {
          onContextMenu?.(event);
          if (event.defaultPrevented) return;
          event.preventDefault();
          const x = event.clientX;
          const y = event.clientY;
          context.openAt({
            contextElement: event.target as Element,
            getBoundingClientRect: () =>
              ({
                x,
                y,
                width: 0,
                height: 0,
                top: y,
                left: x,
                right: x,
                bottom: y,
              }) as DOMRect,
          });
        }}
        {...props}
      />
    );
  },
);
ContextMenuTrigger.displayName = "ContextMenu.Trigger";

export interface ContextMenuContentProps extends React.HTMLAttributes<HTMLDivElement> {}

export const ContextMenuContent = React.forwardRef<HTMLDivElement, ContextMenuContentProps>(
  ({ className, onKeyDown, "aria-label": ariaLabel = "메뉴", ...props }, ref) => {
    const context = useContextMenuContext("ContextMenu.Content");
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
        role="menu"
        aria-label={ariaLabel}
        data-state={context.open ? "open" : "closed"}
        // 패널·항목 CSS는 DropdownMenu 계열 재사용 — 신규 클래스·토큰 없음.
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
ContextMenuContent.displayName = "ContextMenu.Content";

export interface ContextMenuItemProps extends MenuItemProps {}

export const ContextMenuItem = React.forwardRef<HTMLButtonElement, ContextMenuItemProps>((props, ref) => {
  const context = useContextMenuContext("ContextMenu.Item");
  return <MenuItem ref={ref} {...props} close={() => context.setOpen(false)} />;
});
ContextMenuItem.displayName = "ContextMenu.Item";

export interface ContextMenuSeparatorProps extends React.HTMLAttributes<HTMLDivElement> {}

export const ContextMenuSeparator = React.forwardRef<HTMLDivElement, ContextMenuSeparatorProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      role="separator"
      className={clsx("dds-dropdown-menu__separator", className)}
      {...props}
    />
  ),
);
ContextMenuSeparator.displayName = "ContextMenu.Separator";

export interface ContextMenuLabelProps extends React.HTMLAttributes<HTMLDivElement> {}

export const ContextMenuLabel = React.forwardRef<HTMLDivElement, ContextMenuLabelProps>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={clsx("dds-dropdown-menu__label", className)} {...props} />
  ),
);
ContextMenuLabel.displayName = "ContextMenu.Label";

export interface ContextMenuShortcutProps extends React.HTMLAttributes<HTMLSpanElement> {}

export const ContextMenuShortcut = React.forwardRef<HTMLSpanElement, ContextMenuShortcutProps>(
  ({ className, ...props }, ref) => (
    <span ref={ref} className={clsx("dds-dropdown-menu__shortcut", className)} {...props} />
  ),
);
ContextMenuShortcut.displayName = "ContextMenu.Shortcut";

/** 체크·라디오 항목은 메뉴 context가 필요 없어 DropdownMenu의 것을 그대로 쓴다. */
export const ContextMenuCheckboxItem = DropdownMenuCheckboxItem;
export const ContextMenuRadioGroup = DropdownMenuRadioGroup;
export const ContextMenuRadioItem = DropdownMenuRadioItem;

export interface ContextMenuSubProps {
  children?: React.ReactNode;
}

/** 항목에서 여는 하위 메뉴. 여닫힘만 갖고 DOM은 만들지 않는다. */
export function ContextMenuSub({ children }: ContextMenuSubProps) {
  return <MenuSub menu={useContextMenuContext("ContextMenu.Sub")}>{children}</MenuSub>;
}
ContextMenuSub.displayName = "ContextMenu.Sub";

/** 여닫힘은 Sub가 넘긴 메뉴 context로 정해져 DropdownMenu의 것을 그대로 쓴다. */
export const ContextMenuSubTrigger = DropdownMenuSubTrigger;
export const ContextMenuSubContent = DropdownMenuSubContent;
export type {
  DropdownMenuSubContentProps as ContextMenuSubContentProps,
  DropdownMenuSubTriggerProps as ContextMenuSubTriggerProps,
} from "../dropdown-menu/menu-sub";

/**
 * compound: ContextMenu.Root/Trigger(asChild)/Content/Item/CheckboxItem/RadioGroup/RadioItem/Sub/SubTrigger/SubContent/Separator/Label/Shortcut — DropdownMenu 대칭.
 * 여는 경로만 마우스 우클릭 전용이고, 연 뒤 키보드(roving 화살표·Enter·ESC)는 DropdownMenu와
 * 동일한 `internal/roving-focus`·`internal/dialog-stack`을 그대로 쓴다. 패널·항목 CSS도
 * dropdown-menu.css를 그대로 재사용해 신규 토큰이 없다.
 */
export const ContextMenu = {
  Root: ContextMenuRoot,
  Trigger: ContextMenuTrigger,
  Content: ContextMenuContent,
  Item: ContextMenuItem,
  CheckboxItem: ContextMenuCheckboxItem,
  RadioGroup: ContextMenuRadioGroup,
  RadioItem: ContextMenuRadioItem,
  Sub: ContextMenuSub,
  SubTrigger: ContextMenuSubTrigger,
  SubContent: ContextMenuSubContent,
  Separator: ContextMenuSeparator,
  Label: ContextMenuLabel,
  Shortcut: ContextMenuShortcut,
};
