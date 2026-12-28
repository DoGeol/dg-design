
import clsx from "clsx";
import * as React from "react";

import { Button, type ButtonProps } from "../button/Button";
import { ChevronDownIcon } from "../icon/chevron-down-icon";
import { ChevronUpIcon } from "../icon/chevron-up-icon";
import { DragHandleIcon } from "../icon/drag-handle-icon";
import { useWatchList } from "../internal/list-motion";
import { mergeRefs } from "../internal/merge-refs";
import { itemsOf, sameItems, useSortable } from "./use-sortable";
// button.css 뒤에 실려야 손잡이의 커서가 이긴다.
import "./sortable.css";

export { moveItem } from "./move-item";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

export interface SortableMessages {
  /** 손잡이의 이름. */
  handle: (label: string) => string;
  /** 손잡이의 설명. 키보드로 옮기는 법. */
  hint: string;
  up: (label: string) => string;
  down: (label: string) => string;
  /** 옮긴 뒤 스크린리더에 알리는 말. `position`은 1부터 센다. */
  moved: (label: string, position: number, total: number) => string;
}

const DEFAULT_MESSAGES: SortableMessages = {
  handle: (label) => `${label} 순서 변경`,
  hint: "위아래 화살표 키로 옮깁니다.",
  up: (label) => `${label} 위로 이동`,
  down: (label) => `${label} 아래로 이동`,
  moved: (label, position, total) => `${label}, ${total}개 중 ${position}번째로 옮겼습니다.`,
};

interface SortableContextValue {
  disabled: boolean;
  messages: SortableMessages;
  hintId: string;
  order: readonly HTMLElement[];
  step: (item: HTMLElement | null, label: string, by: -1 | 1) => void;
  handlers: (label: string) => ReturnType<ReturnType<typeof useSortable>["handlers"]>;
}
const SortableContext = React.createContext<SortableContextValue | null>(null);
const ItemContext = React.createContext<{ label: string; element: HTMLElement | null } | null>(null);

function useSortableItem(part: string) {
  const root = React.useContext(SortableContext);
  const item = React.useContext(ItemContext);
  if (!root || !item) throw new Error(`Sortable.${part} must be used within Sortable.Item`);
  return { ...root, ...item };
}

export interface SortableRootProps extends React.HTMLAttributes<HTMLUListElement> {
  /**
   * 순서를 바꿔 달라는 요청. 둘 다 0부터 센다. 이 안에서 바로 상태를 바꾼다: `setItems(moveItem(items, from, to))`.
   * 끌던 것을 놓거나, 화살표·버튼을 누를 때마다 한 번 부른다.
   */
  onMove: (from: number, to: number) => void;
  disabled?: boolean;
  /** "auto"면 항목이 늘고 줄 때 나머지가 새 자리로 옮겨 간다. 순서를 바꿀 때의 움직임은 늘 있다. 기본값은 "none". */
  motion?: "auto" | "none";
  /** 스크린리더 문구를 바꾼다. 준 항목만 바뀐다. */
  messages?: Partial<SortableMessages>;
}

/** 순서를 바꾸는 세로 목록. 항목은 React `key`로 이어져야 끌던 것이 제자리로 간다. */
export const SortableRoot = React.forwardRef<HTMLUListElement, SortableRootProps>(
  ({ onMove, disabled = false, motion = "none", messages: custom, className, ...props }, ref) => {
    const listRef = React.useRef<HTMLUListElement>(null);
    const setRef = React.useMemo(() => mergeRefs(ref, listRef), [ref]);
    const hintId = React.useId();
    const [order, setOrder] = React.useState<readonly HTMLElement[]>([]);
    const [announcement, setAnnouncement] = React.useState("");
    const sortable = useSortable(listRef, onMove);
    useWatchList(listRef, motion === "auto");
    const messages: SortableMessages = {
      ...DEFAULT_MESSAGES,
      ...Object.fromEntries(Object.entries(custom ?? {}).filter(([, value]) => value !== undefined)),
    };

    // 의존성 없이 매 렌더 뒤에 읽는다 — 순서는 앱이 자식을 다시 그릴 때 바뀐다.
    useIsomorphicLayoutEffect(() => {
      const items = itemsOf(listRef.current);
      sortable.checkItems(items);
      if (!sameItems(order, items)) setOrder(items);
    });

    const announce = (label: string, to: number, total: number) => setAnnouncement(messages.moved(label, to + 1, total));

    const context: SortableContextValue = {
      disabled,
      messages,
      hintId,
      order,
      step(item, label, by) {
        const items = itemsOf(listRef.current);
        const from = item ? items.indexOf(item) : -1;
        const to = from + by;
        if (!item || disabled || sortable.dragging() || from < 0 || !items[to]) return;
        if (!sortable.move(item, from, to)) return;
        item.scrollIntoView?.({ block: "nearest" });
        announce(label, to, items.length);
      },
      handlers: (label) => sortable.handlers(disabled, (to, total) => announce(label, to, total)),
    };

    return (
      <SortableContext.Provider value={context}>
        {/* list-style: none이면 Safari가 목록 의미를 지워서 role을 다시 단다. */}
        <ul ref={setRef} role="list" data-dds-sortable="" className={clsx("dds-sortable", className)} {...props} />
        <span id={hintId} hidden>
          {messages.hint}
        </span>
        <span role="status" className="dds-sortable__sr-only">
          {announcement}
        </span>
      </SortableContext.Provider>
    );
  },
);
SortableRoot.displayName = "Sortable.Root";

export interface SortableItemProps extends React.LiHTMLAttributes<HTMLLIElement> {
  /** 항목의 이름. 손잡이와 이동 버튼의 이름, 옮긴 뒤의 안내에 쓴다. */
  label: string;
}

export const SortableItem = React.forwardRef<HTMLLIElement, SortableItemProps>(({ label, className, ...props }, ref) => {
  const [element, setElement] = React.useState<HTMLLIElement | null>(null);
  const setRef = React.useMemo(() => mergeRefs<HTMLLIElement>(ref, setElement as React.RefCallback<HTMLLIElement>), [ref]);
  const context = React.useMemo(() => ({ label, element }), [label, element]);
  return (
    <ItemContext.Provider value={context}>
      <li ref={setRef} data-dds-sortable-item="" className={clsx("dds-sortable__item", className)} {...props} />
    </ItemContext.Provider>
  );
});
SortableItem.displayName = "Sortable.Item";

export type SortableHandleProps = Omit<ButtonProps, "asChild" | "loading" | "iconOnly" | "children">;

/** 끄는 손잡이. 마우스와 손가락으로 끌고, 포커스가 있으면 위아래 화살표로 옮긴다. */
export const SortableHandle = React.forwardRef<HTMLButtonElement, SortableHandleProps>(
  ({ className, onKeyDown, onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onLostPointerCapture, ...props }, ref) => {
    const { label, element, messages, hintId, disabled, step, handlers } = useSortableItem("Handle");
    const drag = handlers(label);
    return (
      <Button
        ref={ref}
        type="button"
        intent="neutral"
        variant="ghost"
        size="xsmall"
        aria-label={messages.handle(label)}
        aria-describedby={hintId}
        disabled={disabled}
        {...props}
        iconOnly
        className={clsx("dds-sortable__handle", className)}
        onPointerDown={(event) => {
          onPointerDown?.(event);
          if (!event.defaultPrevented) drag.onPointerDown(event);
        }}
        onPointerMove={(event) => {
          onPointerMove?.(event);
          drag.onPointerMove(event);
        }}
        onPointerUp={(event) => {
          onPointerUp?.(event);
          drag.onPointerUp(event);
        }}
        onPointerCancel={(event) => {
          onPointerCancel?.(event);
          drag.onPointerCancel();
        }}
        onLostPointerCapture={(event) => {
          onLostPointerCapture?.(event);
          drag.onLostPointerCapture();
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
          event.preventDefault();
          step(element, label, event.key === "ArrowUp" ? -1 : 1);
        }}
      >
        <DragHandleIcon size={16} />
      </Button>
    );
  },
);
SortableHandle.displayName = "Sortable.Handle";

/**
 * 위로·아래로 버튼. 스크린리더는 버튼 위에서 화살표 키를 넘겨주지 않고, 끌기가 어려운 사람도 있다 —
 * 앱에 같은 일을 하는 메뉴가 따로 없으면 손잡이와 함께 늘 둔다.
 */
export const SortableMoveButtons = React.forwardRef<HTMLSpanElement, React.HTMLAttributes<HTMLSpanElement>>(
  ({ className, ...props }, ref) => {
    const { label, element, messages, disabled, order, step } = useSortableItem("MoveButtons");
    const index = element ? order.indexOf(element) : -1;
    const button = (by: -1 | 1, name: string, icon: React.ReactNode) => {
      // 끝에 닿아도 포커스가 남아야 이어서 반대로 옮길 수 있다. 그래서 disabled가 아니라 누르기만 막는다.
      const atEnd = index >= 0 && (by === -1 ? index === 0 : index === order.length - 1);
      return (
        <Button
          type="button"
          intent="neutral"
          variant="ghost"
          size="xsmall"
          iconOnly
          aria-label={name}
          disabled={disabled}
          aria-disabled={atEnd || undefined}
          data-disabled={atEnd ? "" : undefined}
          onClick={() => step(element, label, by)}
        >
          {icon}
        </Button>
      );
    };
    return (
      <span ref={ref} className={clsx("dds-sortable__move", className)} {...props}>
        {button(-1, messages.up(label), <ChevronUpIcon size={16} />)}
        {button(1, messages.down(label), <ChevronDownIcon size={16} />)}
      </span>
    );
  },
);
SortableMoveButtons.displayName = "Sortable.MoveButtons";

export const Sortable = {
  Root: SortableRoot,
  Item: SortableItem,
  Handle: SortableHandle,
  MoveButtons: SortableMoveButtons,
};
