
import clsx from "clsx";
import * as React from "react";

import { Button, type ButtonProps } from "../button/Button";
import { ChevronDownIcon } from "../icon/chevron-down-icon";
import { ChevronUpIcon } from "../icon/chevron-up-icon";
import { DragHandleIcon } from "../icon/drag-handle-icon";
import { devWarn } from "../internal/dev-warning";
import { useWatchList } from "../internal/list-motion";
import { mergeRefs } from "../internal/merge-refs";
import { itemsOf, sameItems, useSortable } from "./use-sortable";
import { listName, useSortableGroup, type SortablePosition } from "./use-sortable-group";
// button.css 뒤에 실려야 손잡이의 커서가 이긴다.
import "./sortable.css";

export { moveBetween, moveItem } from "./move-item";
export type { SortablePosition } from "./use-sortable-group";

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
  /** `Sortable.Group` 안에서 쓰는 손잡이의 설명. */
  groupHint: string;
  /** 다른 목록으로 옮긴 뒤 스크린리더에 알리는 말. */
  movedTo: (label: string, list: string, position: number, total: number) => string;
  /** `useSortableMoves`가 돌려주는 메뉴 항목의 이름. */
  moveUp: string;
  moveDown: string;
  moveTo: (list: string) => string;
}

const DEFAULT_MESSAGES: SortableMessages = {
  handle: (label) => `${label} 순서 변경`,
  hint: "위아래 화살표 키로 옮깁니다.",
  up: (label) => `${label} 위로 이동`,
  down: (label) => `${label} 아래로 이동`,
  moved: (label, position, total) => `${label}, ${total}개 중 ${position}번째로 옮겼습니다.`,
  groupHint: "화살표 키로 옮깁니다. 위아래는 순서를, 왼쪽과 오른쪽은 목록을 바꿉니다.",
  movedTo: (label, list, position, total) => `${label}, ${list} ${total}개 중 ${position}번째로 옮겼습니다.`,
  moveUp: "위로 이동",
  moveDown: "아래로 이동",
  moveTo: (list) => `‘${list}’ 목록으로 이동`,
};

const mergeMessages = (base: SortableMessages, custom: Partial<SortableMessages> | undefined): SortableMessages => ({
  ...base,
  ...Object.fromEntries(Object.entries(custom ?? {}).filter(([, value]) => value !== undefined)),
});

interface GroupContextValue extends ReturnType<typeof useSortableGroup> {
  messages: SortableMessages;
  hintId: string;
}
const GroupContext = React.createContext<GroupContextValue | null>(null);

interface SortableContextValue {
  disabled: boolean;
  messages: SortableMessages;
  hintId: string;
  order: readonly HTMLElement[];
  step: (item: HTMLElement | null, label: string, by: -1 | 1) => void;
  /** 다른 목록으로도 옮길 수 있으면 그 묶음. */
  group: GroupContextValue | null;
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

export interface SortableGroupProps {
  /**
   * 옮겨 달라는 요청. 이 안에서 바로 상태를 바꾼다: `setBoard(moveBetween(board, from, to))`.
   * `to.index`는 옮길 항목을 뺀 뒤의 자리다.
   */
  onMove: (from: SortablePosition, to: SortablePosition) => void;
  /** 스크린리더 문구를 바꾼다. 준 항목만 바뀌고, 안의 목록들이 물려받는다. */
  messages?: Partial<SortableMessages>;
  children?: React.ReactNode;
}

/**
 * 목록 사이로도 옮기게 묶는다(칸반 보드). 안의 `Sortable.Root`마다 `list`로 이름을 준다. 요소는 만들지 않으므로 배치는 앱이 한다.
 * 마우스는 카드 어디든, 손가락은 손잡이로 끈다. 손가락으로 카드 전체를 끌게 하면 화면을 넘기다 카드가 움직인다.
 */
export function SortableGroup({ onMove, messages: custom, children }: SortableGroupProps) {
  const messages = mergeMessages(DEFAULT_MESSAGES, custom);
  const hintId = React.useId();
  const [announcement, setAnnouncement] = React.useState("");
  const { engine, version } = useSortableGroup(onMove, (label, list, position, total, crossed) =>
    setAnnouncement(crossed ? messages.movedTo(label, listName(list), position, total) : messages.moved(label, position, total)),
  );
  return (
    <GroupContext.Provider value={{ engine, version, messages, hintId }}>
      {children}
      <span id={hintId} hidden>
        {messages.groupHint}
      </span>
      <span role="status" className="dds-sortable__sr-only">
        {announcement}
      </span>
    </GroupContext.Provider>
  );
}
SortableGroup.displayName = "Sortable.Group";

export interface SortableRootProps extends React.HTMLAttributes<HTMLUListElement> {
  /**
   * 순서를 바꿔 달라는 요청. 둘 다 0부터 센다. 이 안에서 바로 상태를 바꾼다: `setItems(moveItem(items, from, to))`.
   * 끌던 것을 놓거나, 화살표·버튼을 누를 때마다 한 번 부른다. `list`를 주면 `Sortable.Group`의 `onMove`가 대신한다.
   */
  onMove?: (from: number, to: number) => void;
  /** `Sortable.Group` 안에서 이 목록을 가리키는 값. `onMove`의 `from.list`와 `to.list`로 온다. */
  list?: string;
  disabled?: boolean;
  /** "auto"면 항목이 늘고 줄 때 나머지가 새 자리로 옮겨 간다. 순서를 바꿀 때의 움직임은 늘 있다. 기본값은 "none". */
  motion?: "auto" | "none";
  /** 스크린리더 문구를 바꾼다. 준 항목만 바뀐다. */
  messages?: Partial<SortableMessages>;
}

/** 순서를 바꾸는 세로 목록. 항목은 React `key`로 이어져야 끌던 것이 제자리로 간다. */
export const SortableRoot = React.forwardRef<HTMLUListElement, SortableRootProps>(
  ({ onMove, list, disabled = false, motion = "none", messages: custom, className, ...props }, ref) => {
    const outer = React.useContext(GroupContext);
    const group = list === undefined ? null : outer;
    if (list !== undefined && !group) throw new Error("Sortable.Root의 list는 Sortable.Group 안에서만 쓸 수 있다.");
    React.useEffect(() => {
      if (list === undefined && !onMove) devWarn("Sortable.Root에 onMove가 없어 순서가 바뀌지 않는다. Sortable.Group 안의 목록이면 list를 준다.");
    }, [list, onMove]);

    const listRef = React.useRef<HTMLUListElement>(null);
    const setRef = React.useMemo(() => mergeRefs(ref, listRef), [ref]);
    const ownHintId = React.useId();
    const hintId = group?.hintId ?? ownHintId;
    const [order, setOrder] = React.useState<readonly HTMLElement[]>([]);
    const [announcement, setAnnouncement] = React.useState("");
    const sortable = useSortable(listRef, (from, to) => onMove?.(from, to));
    const engine = group?.engine;
    useWatchList(listRef, motion === "auto");
    const messages = mergeMessages(group?.messages ?? DEFAULT_MESSAGES, custom);

    useIsomorphicLayoutEffect(() => {
      if (list === undefined || !listRef.current) return;
      return engine?.register(list, listRef.current);
    }, [engine, list]);

    // 의존성 없이 매 렌더 뒤에 읽는다 — 순서는 앱이 자식을 다시 그릴 때 바뀐다.
    useIsomorphicLayoutEffect(() => {
      const items = itemsOf(listRef.current);
      sortable.checkItems(items);
      engine?.check();
      if (!sameItems(order, items)) setOrder(items);
    });

    const announce = (label: string, to: number, total: number) => setAnnouncement(messages.moved(label, to + 1, total));

    const context: SortableContextValue = {
      disabled,
      messages,
      hintId,
      order,
      group,
      step(item, label, by) {
        if (engine) return engine.step(item, label, by);
        const items = itemsOf(listRef.current);
        const from = item ? items.indexOf(item) : -1;
        const to = from + by;
        if (!item || disabled || sortable.dragging() || from < 0 || !items[to]) return;
        if (!sortable.move(item, from, to)) return;
        item.scrollIntoView?.({ block: "nearest" });
        announce(label, to, items.length);
      },
      handlers: (label) => {
        const own = sortable.handlers(disabled, (to, total) => announce(label, to, total));
        if (!engine) return own;
        // 카드가 목록 밖으로 나가므로 묶음이 창에서 직접 듣는다.
        return { ...own, onPointerDown: (event) => engine.start(event, event.currentTarget.closest<HTMLElement>("[data-dds-sortable-item]"), label) };
      },
    };

    return (
      <SortableContext.Provider value={context}>
        {/* list-style: none이면 Safari가 목록 의미를 지워서 role을 다시 단다. */}
        <ul
          ref={setRef}
          role="list"
          data-dds-sortable=""
          data-disabled={group && disabled ? "" : undefined}
          className={clsx("dds-sortable", group && "dds-sortable--grouped", className)}
          {...props}
        />
        {group ? null : (
          <>
            <span id={hintId} hidden>
              {messages.hint}
            </span>
            <span role="status" className="dds-sortable__sr-only">
              {announcement}
            </span>
          </>
        )}
      </SortableContext.Provider>
    );
  },
);
SortableRoot.displayName = "Sortable.Root";

export interface SortableItemProps extends React.LiHTMLAttributes<HTMLLIElement> {
  /** 항목의 이름. 손잡이와 이동 버튼의 이름, 옮긴 뒤의 안내에 쓴다. */
  label: string;
}

/** 누른 채 움직이는 것이 제 일인 요소. 여기서 시작하면 카드를 끌지 않는다. */
const OWN_DRAG = "input, textarea, select, [contenteditable]:not([contenteditable=false]), [role=slider], [role=separator]";

export const SortableItem = React.forwardRef<HTMLLIElement, SortableItemProps>(({ label, className, onPointerDown, onDragStart, ...props }, ref) => {
  const engine = React.useContext(SortableContext)?.group?.engine;
  const [element, setElement] = React.useState<HTMLLIElement | null>(null);
  const setRef = React.useMemo(() => mergeRefs<HTMLLIElement>(ref, setElement as React.RefCallback<HTMLLIElement>), [ref]);
  const context = React.useMemo(() => ({ label, element }), [label, element]);
  return (
    <ItemContext.Provider value={context}>
      <li
        ref={setRef}
        data-dds-sortable-item=""
        className={clsx("dds-sortable__item", className)}
        onPointerDown={(event) => {
          onPointerDown?.(event);
          const target = event.target as Element;
          // 카드에서 연 메뉴나 창의 이벤트도 React 트리를 타고 온다. 그것과 안에 든 다른 목록의 항목은 뺀다.
          if (!engine || event.defaultPrevented || event.pointerType !== "mouse" || target.closest("[data-dds-sortable-item]") !== event.currentTarget) return;
          if (!target.closest(OWN_DRAG)) engine.start(event, event.currentTarget, label);
        }}
        onDragStart={(event) => {
          onDragStart?.(event);
          // 링크와 그림은 브라우저가 따로 끈다. 그러면 pointercancel이 와서 카드를 끌 수 없다.
          if (engine) event.preventDefault();
        }}
        {...props}
      />
    </ItemContext.Provider>
  );
});
SortableItem.displayName = "Sortable.Item";

export type SortableHandleProps = Omit<ButtonProps, "asChild" | "loading" | "iconOnly" | "children">;

/** 끄는 손잡이. 마우스와 손가락으로 끌고, 포커스가 있으면 위아래 화살표로 옮긴다. */
export const SortableHandle = React.forwardRef<HTMLButtonElement, SortableHandleProps>(
  ({ className, onKeyDown, onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onLostPointerCapture, ...props }, ref) => {
    const { label, element, messages, hintId, disabled, step, group, handlers } = useSortableItem("Handle");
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
        data-dds-sortable-handle=""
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
          const across = event.key === "ArrowLeft" || event.key === "ArrowRight";
          if (event.defaultPrevented || !(event.key === "ArrowUp" || event.key === "ArrowDown" || (group && across))) return;
          event.preventDefault();
          if (across) group?.engine.stepList(element, label, event.key === "ArrowLeft" ? -1 : 1);
          else step(element, label, event.key === "ArrowUp" ? -1 : 1);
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

export interface SortableMove {
  key: string;
  label: string;
  disabled: boolean;
  move: () => void;
}

/**
 * 항목의 "더 보기" 메뉴에 넣을 이동 목록. 위로·아래로와, `Sortable.Group` 안이면 다른 목록마다 하나씩(그 목록의 끝으로).
 * `Sortable.Item` 안에서 부른다. 끌기가 어렵거나 스크린리더를 쓰는 사람의 길이라, `MoveButtons`가 없으면 꼭 둔다.
 */
export function useSortableMoves(): SortableMove[] {
  const { label, element, messages, disabled, order, step, group } = useSortableItem("Item");
  const index = element ? order.indexOf(element) : -1;
  const list = element?.closest<HTMLElement>("[data-dds-sortable]");
  return [
    { key: "up", label: messages.moveUp, disabled: disabled || index <= 0, move: () => step(element, label, -1) },
    { key: "down", label: messages.moveDown, disabled: disabled || index === order.length - 1, move: () => step(element, label, 1) },
    ...(group?.engine.lists() ?? [])
      .filter((other) => other !== list)
      .map((other, index) => ({
        key: `list-${index}`,
        label: messages.moveTo(listName(other)),
        disabled: disabled || !group!.engine.accepts(other),
        move: () => group!.engine.send(element, label, other),
      })),
  ];
}

export const Sortable = {
  Group: SortableGroup,
  Root: SortableRoot,
  Item: SortableItem,
  Handle: SortableHandle,
  MoveButtons: SortableMoveButtons,
};
