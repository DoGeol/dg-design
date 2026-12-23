import clsx from "clsx";
import * as React from "react";
import { createPortal } from "react-dom";

import { useHoverCardSchedule } from "../hover-card/use-hover-card-schedule";
import { ChevronRightIcon } from "../icon/chevron-right-icon";
import { mergeRefs } from "../internal/merge-refs";
import { focusItem, getItems, moveFocus } from "../internal/roving-focus";
import { closeOnTab } from "../internal/select-core";
import { useOverlay, type Overlay } from "../internal/use-overlay";
import { MENU_ITEM_ROLES } from "./menu-choice-items";
import { MenuItem, type MenuItemProps } from "./menu-item";

const OPEN_DELAY = 200;
/** 하위 메뉴로 비스듬히 가는 동안 부모의 다른 항목을 지나도 닫지 않는 시간. */
const CLOSE_DELAY = 300;

interface MenuSubContextValue extends Overlay {
  triggerRef: React.RefObject<HTMLElement | null>;
  triggerId: string;
  contentId: string;
  rtl: boolean;
  /** 첫 항목으로 들어간다. 닫혀 있으면 연다. */
  enter: () => void;
  scheduleOpen: () => void;
  scheduleClose: () => void;
  cancelClose: () => void;
  /** 하위 메뉴가 아니라 메뉴 전체를 닫는다. */
  closeMenu: () => void;
}

const MenuSubContext = React.createContext<MenuSubContextValue | undefined>(undefined);

function useMenuSubContext(component: string): MenuSubContextValue {
  const context = React.useContext(MenuSubContext);
  if (!context) throw new Error(`${component}은 DropdownMenu.Sub·ContextMenu.Sub 안에서만 쓸 수 있다.`);
  return context;
}

/** DropdownMenu.Sub와 ContextMenu.Sub가 함께 쓴다. 각자의 메뉴 context만 넘긴다. */
export function MenuSub({
  menu,
  children,
}: {
  menu: { open: boolean; setOpen: (next: boolean) => void };
  children?: React.ReactNode;
}) {
  const parentSub = React.useContext(MenuSubContext);
  const parentOpen = menu.open && (parentSub?.open ?? true);

  const [wanted, setWanted] = React.useState(false);
  const [rtl, setRtl] = React.useState(false);
  const triggerRef = React.useRef<HTMLElement | null>(null);
  const enterRef = React.useRef(false);

  const change = React.useCallback((next: boolean) => {
    const trigger = triggerRef.current;
    if (next && trigger) {
      setRtl(getComputedStyle(trigger).direction === "rtl");
      // Safari는 버튼을 눌러도 포커스를 주지 않는다. 열기 전에 옮겨야 형제 하위 메뉴가 닫히며 포커스를 가져가지 않는다.
      trigger.focus({ preventScroll: true });
    }
    // 이벤트 없이 닫히면 포인터가 건 예약이다. 포커스를 여기서 옮겨 두지 않으면 닫힘 뒤의 포커스 복귀가
    // 부모 목록을 SubTrigger로 되감아 포인터 밑의 항목이 바뀐다. 키로 닫을 때는 SubTrigger가 보여야 한다.
    if (!next && trigger && !window.event) {
      const focusedMenu = document.activeElement?.closest('[role="menu"]');
      if (focusedMenu && !focusedMenu.contains(trigger)) trigger.focus({ preventScroll: true });
    }
    setWanted(next);
  }, []);
  // shortcut: 이동 경로를 재지 않아 바로 옆 SubTrigger에 200ms 넘게 머물면 그쪽이 열린다. 사용처에서 문제가 되면 이동 경로 삼각형을 더한다.
  const { scheduleOpen, scheduleClose, cancelClose, closeImmediate } = useHoverCardSchedule(
    wanted,
    change,
    OPEN_DELAY,
    CLOSE_DELAY,
  );

  const focusFirst = (content: HTMLElement) => {
    if (enterRef.current) focusItem(getItems(content, MENU_ITEM_ROLES), 0);
    enterRef.current = false;
  };
  const overlay = useOverlay({
    // 부모와 같은 커밋에 닫혀야 포커스가 안쪽부터 차례로 바깥 트리거까지 돌아간다.
    open: parentOpen && wanted,
    defaultOpen: false,
    onOpenChange: (next) => (next ? change(true) : closeImmediate()),
    placement: rtl ? "left-start" : "right-start",
    onOpenFocus: focusFirst,
  });

  // 부모가 퇴장하는 동안에는 언마운트되지 않는다 — 그 사이 다시 열려도 닫힌 상태로 시작한다.
  React.useEffect(() => {
    if (!parentOpen) closeImmediate();
  }, [parentOpen, closeImmediate]);

  // 부모의 다른 항목에 포커스가 가면 바로, 포인터가 가면 잠시 뒤 닫는다.
  const { triggerNode } = overlay;
  React.useEffect(() => {
    const parent = triggerNode?.closest<HTMLElement>('[role="menu"]');
    if (!parent) return;
    const otherItem = (event: Event) => {
      const item = (event.target as Element).closest('[role^="menuitem"]');
      return item === triggerNode ? null : item;
    };
    const onFocusIn = (event: FocusEvent) => {
      if (otherItem(event)) closeImmediate();
    };
    // 키보드 스크롤로 항목이 멈춘 포인터 밑에 와도 mouseover가 온다 — 이어서 움직였을 때만 센다.
    let entered = false;
    const onMouseOver = (event: MouseEvent) => {
      // 같은 항목 안에서 글자와 아이콘 사이를 오가는 것까지 세면 영영 닫히지 않는다.
      const item = otherItem(event);
      if (!item) entered = false;
      else if (!item.contains(event.relatedTarget as Node | null)) entered = true;
    };
    const onMouseMove = () => {
      if (entered) scheduleClose();
      entered = false;
    };
    parent.addEventListener("focusin", onFocusIn);
    parent.addEventListener("mouseover", onMouseOver);
    parent.addEventListener("mousemove", onMouseMove);
    return () => {
      parent.removeEventListener("focusin", onFocusIn);
      parent.removeEventListener("mouseover", onMouseOver);
      parent.removeEventListener("mousemove", onMouseMove);
    };
  }, [triggerNode, closeImmediate, scheduleClose]);

  const triggerId = React.useId();
  const enter = () => {
    enterRef.current = true;
    if (overlay.open) {
      cancelClose();
      if (overlay.contentNode) focusFirst(overlay.contentNode);
    } else {
      // 포인터가 남긴 열기·닫기 예약이 방금 연 것을 뒤집지 않게 지운다.
      closeImmediate();
      change(true);
    }
  };

  return (
    <MenuSubContext.Provider
      value={{
        ...overlay,
        triggerRef,
        triggerId,
        contentId: `${triggerId}-content`,
        rtl,
        enter,
        scheduleOpen,
        scheduleClose,
        cancelClose,
        closeMenu: () => menu.setOpen(false),
      }}
    >
      {children}
    </MenuSubContext.Provider>
  );
}

export interface DropdownMenuSubTriggerProps extends Omit<MenuItemProps, "asChild" | "onSelect" | "intent"> {}

/** 하위 메뉴를 여는 항목. 끝의 `>` 표시는 자동으로 붙는다. */
export const DropdownMenuSubTrigger = React.forwardRef<HTMLButtonElement, DropdownMenuSubTriggerProps>(
  ({ className, children, onPointerEnter, onMouseEnter, onMouseMove, onMouseLeave, onKeyDown, ...props }, ref) => {
    const context = useMenuSubContext("DropdownMenu.SubTrigger");
    const setRef = React.useMemo(
      () =>
        mergeRefs(
          ref,
          context.triggerRef as React.RefObject<HTMLButtonElement | null>,
          context.setTriggerNode as React.Ref<HTMLButtonElement>,
        ),
      [ref, context.triggerRef, context.setTriggerNode],
    );
    // 브라우저는 탭 뒤에도 mouseenter를 흉내 내 보낸다 — 앞서 온 pointerenter로 터치를 가려낸다.
    const touchRef = React.useRef(false);
    // 메뉴가 열리거나 스크롤돼 멈춘 포인터 밑에 와도 mouseenter가 온다. 그때 열면 키보드 포커스를 빼앗으므로
    // 들어온 뒤 실제로 움직였을 때 한 번만 예약한다. 움직일 때마다 예약하면 Escape로 닫은 것이 다시 열린다.
    const enteredRef = React.useRef(false);
    return (
      <MenuItem
        ref={setRef}
        id={context.triggerId}
        aria-haspopup="menu"
        aria-expanded={context.open}
        aria-controls={context.open ? context.contentNode?.id || context.contentId : undefined}
        {...props}
        className={clsx("dds-dropdown-menu__sub-trigger", className)}
        onPointerEnter={(event) => {
          onPointerEnter?.(event);
          touchRef.current = event.pointerType === "touch";
        }}
        onMouseEnter={(event) => {
          onMouseEnter?.(event);
          enteredRef.current = !event.defaultPrevented && !touchRef.current;
        }}
        onMouseMove={(event) => {
          onMouseMove?.(event);
          if (enteredRef.current && !event.defaultPrevented) context.scheduleOpen();
          enteredRef.current = false;
        }}
        onMouseLeave={(event) => {
          onMouseLeave?.(event);
          if (!event.defaultPrevented && !touchRef.current) context.scheduleClose();
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          // 터치한 뒤 키보드로 누른 Enter는 닫지 않고 안으로 들어간다.
          touchRef.current = false;
          if (event.defaultPrevented) return;
          const { direction } = getComputedStyle(event.currentTarget);
          if (event.key !== (direction === "rtl" ? "ArrowLeft" : "ArrowRight")) return;
          event.preventDefault();
          context.enter();
        }}
        // 아래로 열린 하위 메뉴가 부모 항목을 덮어, 터치에서는 다시 누르는 것이 돌아가는 길이다.
        close={() => (touchRef.current && context.open ? context.setOpen(false) : context.enter())}
      >
        {children}
        <ChevronRightIcon size={16} className="dds-dropdown-menu__sub-chevron" />
      </MenuItem>
    );
  },
);
DropdownMenuSubTrigger.displayName = "DropdownMenu.SubTrigger";

export interface DropdownMenuSubContentProps extends React.HTMLAttributes<HTMLDivElement> {}

export const DropdownMenuSubContent = React.forwardRef<HTMLDivElement, DropdownMenuSubContentProps>(
  ({ className, onKeyDown, onMouseEnter, ...props }, ref) => {
    const context = useMenuSubContext("DropdownMenu.SubContent");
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
        aria-labelledby={props["aria-label"] ? undefined : context.triggerNode?.id || context.triggerId}
        // body에 붙어 트리거의 방향을 물려받지 못한다.
        dir={context.rtl ? "rtl" : "ltr"}
        data-state={context.open ? "open" : "closed"}
        className={clsx("dds-dropdown-menu__content", className)}
        onMouseEnter={(event) => {
          onMouseEnter?.(event);
          if (!event.defaultPrevented) context.cancelClose();
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          // 더 안쪽 하위 메뉴의 키도 React 트리를 타고 온다.
          if (event.defaultPrevented || !event.currentTarget.contains(event.target as Node)) return;
          closeOnTab(event, context.closeMenu);
          if (event.key === (context.rtl ? "ArrowRight" : "ArrowLeft")) {
            event.preventDefault();
            context.setOpen(false);
          } else if (moveFocus(context.contentRef.current, MENU_ITEM_ROLES, event.key)) event.preventDefault();
        }}
        {...props}
      />,
      context.container,
    );
  },
);
DropdownMenuSubContent.displayName = "DropdownMenu.SubContent";
