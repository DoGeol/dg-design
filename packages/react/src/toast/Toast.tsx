import "../internal/overlay-motion.css";

import { cva, type VariantProps } from "class-variance-authority";
import clsx from "clsx";
import * as React from "react";
import { createPortal } from "react-dom";

import { CriticalIcon } from "../icon/critical-icon";
import { InfoIcon } from "../icon/info-icon";
import { PositiveIcon } from "../icon/positive-icon";
import { WarningIcon } from "../icon/warning-icon";
import { registerNotificationLayer } from "../internal/dialog-stack";
import { IconSwap } from "../internal/icon-swap";
import { prefersReducedMotion, springTiming } from "../internal/motion-tokens";
import { useDragDismiss } from "../internal/use-drag-dismiss";
import { usePresence } from "../internal/use-presence";
import { useReorderFlip } from "../internal/use-reorder-flip";
import { useMobileDensity } from "../internal/use-sheet-presentation";
import { Spinner } from "../spinner/Spinner";

import "./toast.css";

const toastItem = cva("dds-toast", {
  variants: {
    intent: {
      brand: "dds-toast--intent_brand",
      neutral: "dds-toast--intent_neutral",
      critical: "dds-toast--intent_critical",
      positive: "dds-toast--intent_positive",
      warning: "dds-toast--intent_warning",
      informative: "dds-toast--intent_informative",
    },
  },
  defaultVariants: { intent: "neutral" },
});

export type ToastIntent = NonNullable<VariantProps<typeof toastItem>["intent"]>;

/** 색만으로는 적록색약에서 갈리지 않는 상태 4종. brand·neutral은 상태가 아니라 아이콘이 없다. */
const STATUS_ICON: Partial<Record<ToastIntent, React.ReactNode>> = {
  critical: <CriticalIcon />,
  positive: <PositiveIcon />,
  warning: <WarningIcon />,
  informative: <InfoIcon />,
};

export interface ToastOptions {
  intent?: ToastIntent;
  /**
   * 제목 앞 아이콘. 생략하면 상태 intent(critical·positive·warning·informative)의 아이콘, `null`이면 없다.
   * 장식이라 스크린리더는 읽지 않는다.
   */
  icon?: React.ReactNode;
  /**
   * 아이콘 자리에 `Spinner`를 보이고 자동으로 닫지 않는다. `icon`보다 우선한다.
   * 끝나면 `toast()`가 돌려준 `update`나 `close`를 꼭 부른다 — 부르지 않으면 남는다.
   */
  loading?: boolean;
  title: string;
  description?: string;
  /**
   * 본문 아래 글자 버튼(예: 되돌리기). 누르면 `onClick` 뒤 그 토스트를 닫는다.
   * 토스트는 5초 뒤 사라지므로 같은 일을 하는 다른 경로가 화면에 있어야 한다(WCAG 2.2.1).
   */
  action?: { label: string; onClick: () => void };
}

/** `toast()`가 돌려주는 손잡이. 그 호출이 띄운 토스트를 가리킨다. */
export interface ToastHandle {
  /**
   * 내용을 통째로 바꾸고 5초를 처음부터 다시 센다 — 앞 옵션과 합치지 않는다.
   * 이미 닫혔으면 새 토스트로 띄우고, `loading`이면 무시한다.
   */
  update(options: ToastOptions): void;
  /** 닫는다. 이미 닫혔으면 아무 일도 없다. */
  close(): void;
}

/**
 * 자동 닫힘까지의 시간. 짧은 제목 한 줄을 읽고 닫기 버튼까지 옮겨갈 여유(WCAG 2.2.1의
 * 권고 하한과 흔한 구현값이 겹치는 구간)로 5초. hover·포커스 중에는 흐르지 않는다.
 */
const DURATION_MS = 5000;
/** 포인터나 포커스가 떠난 뒤 다시 겹치기까지. 다음 토스트로 옮기는 사이에 접혔다 펴지지 않게 한다. */
const COLLAPSE_DELAY_MS = 100;
/** `max`의 기본값. 이보다 많으면 화면 한쪽이 목록이 되고 아래쪽이 잘린다. */
const DEFAULT_MAX = 3;

function subscribeVisibility(onChange: () => void): () => void {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

/** 닫기 전부터 누르고 있던 Enter의 반복 입력을 새로 누를 때까지 버린다. */
function ignoreKeyRepeat(event: KeyboardEvent) {
  if (event.repeat) {
    event.preventDefault();
    event.stopPropagation();
  } else {
    document.removeEventListener("keydown", ignoreKeyRepeat, true);
  }
}

/** Tabs는 포커스만 받아도 탭을 바꾼다 — 떠난 탭이 더는 선택이 아니면 지금 선택된 탭으로 간다. */
function selectedTabOr(target: HTMLElement | null): HTMLElement | null | undefined {
  if (!target?.matches('[role="tab"][aria-selected="false"]')) return target;
  return target.closest('[role="tablist"]')?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
}

interface ToastEntry extends ToastOptions {
  id: number;
  /** 이 항목을 다루는 손잡이. 닫힌 뒤 다시 띄우면 id는 새로 받고 이 값은 그대로다. */
  handle: number;
  /** false면 논리적으로 닫힌 상태 — 퇴장 애니메이션이 끝날 때까지만 배열에 남는다. */
  open: boolean;
}

let nextId = 0;

function addEntry(prev: ToastEntry[], entry: ToastEntry, max: number, held: Set<number>): ToastEntry[] {
  const next = [...prev, entry];
  const open = next.filter((e) => e.open);
  const excess = open.length - max;
  if (excess <= 0) return next;
  // 초과분은 오래된 것부터 밀어낸다. 즉시 제거하지 않는 이유는 퇴장 애니메이션을 태우기 위함.
  // 나머지가 모두 붙잡혀 있어도 방금 온 것은 남긴다 — 한 번도 못 본 채 사라지면 안 된다.
  const evictable = open.filter((e) => e.id !== entry.id && !held.has(e.id));
  const doomed = new Set(evictable.slice(0, excess).map((e) => e.id));
  return next.map((e) => (doomed.has(e.id) ? { ...e, open: false } : e));
}

const ToastContext = React.createContext<((options: ToastOptions) => ToastHandle) | undefined>(undefined);

/** Provider 안에서 토스트를 띄우는 함수를 돌려준다. 그 함수는 띄운 토스트의 손잡이를 돌려준다. */
export function useToast(): (options: ToastOptions) => ToastHandle {
  const toast = React.useContext(ToastContext);
  if (!toast) throw new Error("useToast는 Toast.Provider 안에서만 쓸 수 있다.");
  return toast;
}

export interface ToastProviderProps {
  /** 닫기 버튼의 접근 이름. 앱 언어에 맞춰 한 번만 지정한다. */
  closeLabel?: string;
  /**
   * 동시에 보일 최대 개수. 넘치면 오래된 것부터 밀려난다. 포인터나 포커스가 올라간 토스트는
   * 건너뛰므로 그동안은 이보다 많이 보일 수 있다.
   */
  max?: number;
  /**
   * 뜨는 자리. `top`은 위쪽 가운데, `auto`는 루트의 모바일 밀도에서만 `top`이다. 휴대폰에서는 토스트가 폭을 거의
   * 다 차지해 아래에 고정한 버튼을 가린다. 기본은 `bottom-end`(오른쪽 아래)다.
   */
  placement?: "bottom-end" | "top" | "auto";
  children?: React.ReactNode;
}

export function ToastProvider({ closeLabel = "닫기", max = DEFAULT_MAX, placement = "bottom-end", children }: ToastProviderProps) {
  const [entries, setEntries] = React.useState<ToastEntry[]>([]);
  const [viewport, setViewport] = React.useState<HTMLElement | null>(null);
  /** 사용자가 붙잡고 있는(hover·포커스·끌기) 토스트. 개수 초과로 밀어내지 않는다. */
  const heldRef = React.useRef(new Set<number>());
  /** 토스트로 들어오기 전에 포커스가 있던 요소. 포커스가 토스트를 떠나면 비운다. */
  const returnFocusRef = React.useRef<HTMLElement | null>(null);

  // 다른 오버레이 6곳은 "열릴 때 만들고 닫히면 없앤다"지만 viewport는 마운트 시 1회만 만든다 —
  // 토스트가 0개인 순간에 사라지면 다음 토스트가 새 컨테이너를 얻어 스택이 끊긴다.
  // 알림 레이어로 등록해 모달이 열려 있어도 inert에서 면제받는다.
  React.useEffect(() => {
    const element = document.createElement("div");
    element.className = "dds-toast__viewport";
    document.body.appendChild(element);
    const unregister = registerNotificationLayer(element);
    setViewport(element);
    return () => {
      unregister();
      element.remove();
      setViewport(null);
    };
  }, []);

  const mobile = useMobileDensity(placement === "auto");
  const top = placement === "top" || mobile;
  React.useEffect(() => {
    viewport?.toggleAttribute("data-top", top);
  }, [viewport, top]);

  /** 펼쳐 달라는(마우스·포커스) 토스트들. */
  const expandingRef = React.useRef(new Set<number>());
  const collapseTimerRef = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const [expanding, setExpanding] = React.useState(false);
  /** 손가락은 떠남이 없다. 두드리면 펼치고 바깥을 누르면 접는다. */
  const [tapped, setTapped] = React.useState(false);

  const setExpandedBy = React.useCallback((id: number, on: boolean) => {
    const ids = expandingRef.current;
    if (on) {
      ids.add(id);
      clearTimeout(collapseTimerRef.current);
      setExpanding(true);
    } else if (ids.delete(id) && ids.size === 0) {
      clearTimeout(collapseTimerRef.current);
      collapseTimerRef.current = setTimeout(() => setExpanding(false), COLLAPSE_DELAY_MS);
    }
  }, []);
  // 사라질 때는 여기가 토스트들의 정리보다 먼저 돈다. 비워 두어야 뒤이은 정리가 타이머를 새로 걸지 않는다.
  React.useEffect(() => {
    const ids = expandingRef.current;
    return () => {
      clearTimeout(collapseTimerRef.current);
      ids.clear();
    };
  }, []);

  // 버튼이 있거나 실패를 알리는 토스트는 가리지 않는다. 퇴장 중인 것도 세어, 앞의 것이 닫히는 동안 뒤의 것이 튀지 않게 한다.
  const stackable = entries.length > 1 && !entries.some((e) => e.action || e.intent === "critical");
  const expanded = expanding || tapped;
  const stacked = stackable && !expanded;
  const openIds = entries.filter((e) => e.open).map((e) => e.id);

  React.useEffect(() => {
    if (!tapped) return;
    if (!stackable) {
      setTapped(false);
      return;
    }
    const outside = (event: PointerEvent) => {
      if (!viewport?.contains(event.target as Node)) setTapped(false);
    };
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, [tapped, stackable, viewport]);

  // 가운데 항목이 사라지거나 겹침이 바뀌면 나머지가 즉시 점프한다 — 옮겨진 거리만큼 되감아 제자리로 보낸다.
  const layoutKey = React.useMemo(() => ({}), [entries, stacked]);
  useReorderFlip(viewport, layoutKey);

  const close = React.useCallback((id: number) => {
    setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, open: false } : e)));
  }, []);

  const remove = React.useCallback((id: number) => {
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const toast = React.useCallback((options: ToastOptions): ToastHandle => {
    const handle = nextId++;
    setEntries((prev) => addEntry(prev, { ...options, id: handle, handle, open: true }, max, heldRef.current));
    return {
      update(next) {
        // 다시 띄울 때 쓸 id. updater는 StrictMode에서 두 번 불려 그 안에서 받지 않는다.
        const id = nextId++;
        setEntries((prev) => {
          const current = prev.find((e) => e.handle === handle && e.open);
          if (current) {
            return prev.map((e) => (e === current ? { ...next, id: current.id, handle, open: true } : e));
          }
          // 사용자가 닫은 뒤의 중간 경과는 되살리지 않고, 결과만 새로 알린다.
          if (next.loading) return prev;
          return addEntry(prev, { ...next, id, handle, open: true }, max, heldRef.current);
        });
      },
      close() {
        setEntries((prev) => prev.map((e) => (e.handle === handle ? { ...e, open: false } : e)));
      },
    };
  }, [max]);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      {viewport &&
        createPortal(
          entries.map((entry) => (
            <ToastItem
              key={entry.id}
              entry={entry}
              depth={stacked ? openIds.filter((id) => id > entry.id).length : undefined}
              behind={openIds.length > 0}
              unfolded={stackable && expanded}
              onExpand={setExpandedBy}
              onTap={setTapped}
              closeLabel={closeLabel}
              heldRef={heldRef}
              returnFocusRef={returnFocusRef}
              onClose={close}
              onExited={remove}
            />
          )),
          viewport,
        )}
    </ToastContext.Provider>
  );
}
ToastProvider.displayName = "Toast.Provider";

interface ToastItemProps {
  entry: ToastEntry;
  /** 겹쳤을 때 앞에 있는 토스트 수. 0이 맨 앞이다. 겹치지 않았으면 undefined. */
  depth: number | undefined;
  /** 이 토스트가 닫히는 중이면, 그 자리를 이어받을 열린 토스트가 있는지. */
  behind: boolean;
  /** 겹칠 수 있는 토스트들을 펼쳐 놓았다. */
  unfolded: boolean;
  onExpand: (id: number, on: boolean) => void;
  onTap: (on: true) => void;
  closeLabel: string;
  heldRef: React.RefObject<Set<number>>;
  returnFocusRef: React.RefObject<HTMLElement | null>;
  onClose: (id: number) => void;
  onExited: (id: number) => void;
}

function ToastItem({ entry, depth, behind, unfolded, onExpand, onTap, closeLabel, heldRef, returnFocusRef, onClose, onExited }: ToastItemProps) {
  const { present, ref } = usePresence(entry.open);
  const [hovered, setHovered] = React.useState<false | "touch" | "mouse">(false);
  const [focused, setFocused] = React.useState(false);
  /** 끌어서 해제했는지. 퇴장이 끌 때 남긴 인라인 위치·투명도에서 이어진다. */
  const [swipedOut, setSwipedOut] = React.useState(false);
  /** action은 한 번만. 퇴장하는 동안에도 버튼이 남아 있어 더블클릭이 두 번 들어온다. */
  const actedRef = React.useRef(false);
  const pressRef = React.useRef<React.PointerEvent>(null);
  const pageHidden = React.useSyncExternalStore(
    subscribeVisibility,
    () => document.hidden,
    () => false,
  );

  // 끄는 동안 위치는 React 상태가 아니라 인라인 스타일로 쓴다 — 포인터마다 다시 렌더하지 않는다.
  const paint = (offset: number) => {
    const node = ref.current;
    if (!node) return;
    node.style.transform = `translateX(${offset}px)`;
    // 끌수록 옅어져 "놓으면 사라진다"가 보인다. 0.3 아래로는 글자를 못 읽어 더 내리지 않는다.
    node.style.opacity = String(Math.max(0.3, 1 - Math.max(0, offset) / (node.offsetWidth || 1)));
  };

  const { dragging, handlers } = useDragDismiss({
    axis: "x",
    // 입장과 같은 축 — 오른쪽에서 들어와 오른쪽으로 나간다.
    towards: 1,
    onMove: paint,
    onEnd: ({ dismissed }) => {
      const node = ref.current;
      if (!node) return;
      if (dismissed) {
        setSwipedOut(true);
        onClose(entry.id);
        return;
      }
      const from = { transform: node.style.transform, opacity: node.style.opacity || "1" };
      node.style.transform = "";
      node.style.opacity = "";
      // reduce에서는 되돌아가는 것도 이동이라 즉시 제자리다.
      if (prefersReducedMotion()) return;
      node.animate([from, { transform: "none", opacity: "1" }], springTiming(node, "spring"));
    },
  });

  const held = hovered !== false || focused || dragging;
  // 다른 탭을 보는 동안에도 멈춘다. held와 나눈 이유는 그 사이 쌓인 토스트는 밀려나야 하기 때문이다.
  const paused = held || pageHidden || unfolded;

  const expands = hovered === "mouse" || focused;
  React.useEffect(() => {
    if (!expands) return;
    onExpand(entry.id, true);
    return () => onExpand(entry.id, false);
  }, [expands, entry.id, onExpand]);

  // 닫히는 동안에는 닫히기 직전의 깊이를 지킨다. 여럿이 함께 닫힐 때 뒤의 것이 앞으로 튀어나오지 않는다.
  const [lastDepth, setLastDepth] = React.useState(depth);
  if (entry.open && lastDepth !== depth) setLastDepth(depth);
  const layer = entry.open ? depth : depth === undefined ? undefined : lastDepth ?? 0;
  const covered = layer !== undefined && layer > 0;
  const stack = unfolded ? "open" : layer === undefined ? undefined : covered ? "covered" : entry.open || !behind ? "front" : "leaving";

  React.useEffect(() => {
    if (!held) return;
    const ids = heldRef.current;
    ids.add(entry.id);
    return () => void ids.delete(entry.id);
  }, [held, entry.id, heldRef]);

  // 키보드로 닫으면 포커스가 body로 떨어져 위치를 잃는다. 마우스는 옮기지 않는다 —
  // 포커스를 받은 요소의 툴팁·스크롤이 엉뚱한 때에 일어나고, 남은 토스트는 자동 닫힘이 멈춘다.
  React.useEffect(() => {
    const node = ref.current;
    const active = document.activeElement;
    if (entry.open || !active || !node?.contains(active)) return;
    if (!active.matches(":focus-visible")) {
      returnFocusRef.current = null;
      return;
    }
    document.addEventListener("keydown", ignoreKeyRepeat, true);
    const sibling = node.parentElement?.querySelector<HTMLElement>('[data-state="open"] > .dds-toast__close');
    if (sibling) {
      sibling.focus();
      return;
    }
    const target = selectedTabOr(returnFocusRef.current);
    returnFocusRef.current = null;
    // action이 화면을 옮겼을 수 있다 — 되돌아가는 포커스가 그 스크롤을 되감으면 안 된다.
    target?.focus({ preventScroll: actedRef.current });
  }, [entry.open, ref, returnFocusRef]);

  // 갱신으로 포커스가 있던 action 버튼이 사라지면 blur가 오지 않아 `focused`가 켜진 채 남는다 —
  // 그냥 두면 포커스는 body로 떨어지고 토스트는 닫히지 않는다. 같은 때 앱이 옮긴 포커스는 빼앗지 않는다.
  React.useEffect(() => {
    const node = ref.current;
    const active = document.activeElement;
    if (!entry.open || !focused || !node || node.contains(active)) return;
    if (!active || active === document.body) {
      node.querySelector<HTMLElement>(".dds-toast__close")?.focus();
      return;
    }
    setFocused(false);
    returnFocusRef.current = null;
  }, [entry, focused, ref, returnFocusRef]);

  // 포인터 아래 있던 글이 갱신으로 바뀐 직후 토스트를 벗어나면 Chrome은 pointerout 없이 pointerleave만
  // 보낸다. React의 onPointerLeave는 pointerout으로 만들어져 놓치므로 직접 듣는다.
  React.useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const leave = () => setHovered(false);
    node.addEventListener("pointerleave", leave);
    return () => node.removeEventListener("pointerleave", leave);
  }, [ref]);

  React.useEffect(() => {
    if (!present) onExited(entry.id);
  }, [present, entry.id, onExited]);

  React.useEffect(() => {
    if (!entry.open || entry.loading || paused) return;
    // 갱신되거나(entry가 바뀐다) 일시정지가 풀리면 남은 시간이 아니라 전체 지속시간을 다시 센다 — 방금 읽던 항목을
    // 손을 떼자마자 지우지 않기 위한 의도적 선택.
    const timer = setTimeout(() => onClose(entry.id), DURATION_MS);
    return () => clearTimeout(timer);
  }, [entry, paused, onClose]);

  if (!present) return null;

  const icon = entry.loading ? <Spinner /> : entry.icon === undefined ? STATUS_ICON[entry.intent ?? "neutral"] : entry.icon;
  return (
    <ToastView
      ref={ref as React.RefObject<HTMLDivElement | null>}
      data-state={entry.open ? "open" : "closed"}
      data-dragging={dragging ? "" : undefined}
      data-swipe-out={swipedOut ? "" : undefined}
      data-stack={stack}
      // 셋째부터는 같은 자리에 숨는다.
      style={covered ? ({ "--_depth": Math.min(layer, 2) } as React.CSSProperties) : undefined}
      {...handlers}
      onPointerUp={(event) => {
        handlers.onPointerUp(event);
        const button = event.target instanceof Element && event.target.closest("button");
        if (event.pointerType === "touch" && layer !== undefined && !dragging && !button) onTap(true);
      }}
      onPointerDown={(event) => {
        // 가려진 토스트를 밀어 닫으면 무엇을 닫았는지 모른다.
        if (covered) return;
        // 누른 글이 critical 갱신으로 새로 만들어지면 pointerup이 토스트에 오지 않아 다음 끌기가 막힌다 —
        // 새로 눌렀으면 앞 누름은 끝난 것이다.
        if (event.isPrimary) {
          if (pressRef.current) handlers.onPointerCancel(pressRef.current);
          pressRef.current = event;
        }
        handlers.onPointerDown(event);
      }}
      intent={entry.intent}
      icon={icon && <IconSwap name={entry.loading ? "loading" : (entry.intent ?? "neutral")}>{icon}</IconSwap>}
      title={entry.title}
      description={entry.description}
      action={
        entry.action ? (
          <button
            type="button"
            className="dds-toast__action-button"
            onClick={() => {
              if (actedRef.current) return;
              entry.action?.onClick();
              // 예외로 끝났으면 토스트가 남으므로 다시 누를 수 있어야 한다.
              actedRef.current = true;
              onClose(entry.id);
            }}
          >
            {entry.action.label}
          </button>
        ) : undefined
      }
      closeLabel={closeLabel}
      onClose={() => onClose(entry.id)}
      // 마우스 이벤트가 아닌 이유: 터치 탭은 mouseenter만 흉내 내고 mouseleave를 안 보내 멈춘 채 남는다.
      onPointerEnter={(event) => setHovered(event.pointerType === "touch" ? "touch" : "mouse")}
      onFocus={(event) => {
        setFocused(true);
        const from = event.relatedTarget as HTMLElement | null;
        if (from && !event.currentTarget.parentElement?.contains(from)) returnFocusRef.current = from;
      }}
      onBlur={(event) => {
        // 창을 바꿀 때도 blur가 오지만 그때는 activeElement가 그대로다 — 돌아와 이어서 쓰므로 포커스가 있는 채로 둔다.
        // 그사이 닫히거나 누르던 버튼이 갱신으로 사라지면 돌아왔을 때 위치를 잃는다.
        if (event.target === document.activeElement) return;
        setFocused(false);
        if (!event.currentTarget.parentElement?.contains(event.relatedTarget)) returnFocusRef.current = null;
      }}
    />
  );
}

export interface ToastViewProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  intent?: ToastIntent;
  /**
   * 제목 앞 아이콘. 생략하면 상태 intent(critical·positive·warning·informative)의 아이콘, `null`이면 없다.
   * 장식이라 스크린리더는 읽지 않는다.
   */
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** 본문 아래에 놓이는 액션 슬롯(링크·버튼). */
  action?: React.ReactNode;
  /** 있을 때만 닫기 버튼을 그린다. */
  onClose?: () => void;
  closeLabel?: string;
  /** false면 role을 달지 않는다 — 문서·시안처럼 정적으로 늘어놓을 때 live region이 읽히지 않게. */
  live?: boolean;
}

/**
 * 타이머·presence 없는 순수 표시. Provider가 띄우는 항목과 마크업을 공유하므로
 * 정적 한 장도 실제 토스트와 같게 그려진다.
 */
export const ToastView = React.forwardRef<HTMLDivElement, ToastViewProps>(
  (
    {
      intent = "neutral",
      icon = STATUS_ICON[intent],
      title,
      description,
      action,
      onClose,
      closeLabel = "닫기",
      live = true,
      className,
      ...props
    },
    ref,
  ) => {
    // critical만 assertive(role="alert"), 나머지는 polite(role="status").
    // aria-live는 따로 얹지 않는다 — role이 politeness를 이미 갖는다.
    // 소비자가 준 role은 바깥 요소에 그대로 두고 이 role을 대신한다.
    const liveRole = live && props.role === undefined ? (intent === "critical" ? "alert" : "status") : undefined;
    return (
      <div
        ref={ref}
        {...props}
        className={clsx(toastItem({ intent }), className)}
      >
        {icon ? (
          <span className="dds-toast__icon" aria-hidden="true">
            {icon}
          </span>
        ) : null}
        {/* role은 요소가 사는 동안 바뀔 수 없다(ARIA 1.2) — 글 영역만 새로 만들어 실패를 바로 알리고,
            끌기·포인터·닫기 버튼은 남는 바깥 요소가 갖는다. */}
        <div key={liveRole} className="dds-toast__body" role={liveRole}>
          <p className="dds-toast__title">{title}</p>
          {description ? <p className="dds-toast__description">{description}</p> : null}
          {action ? <div className="dds-toast__action">{action}</div> : null}
        </div>
        {onClose ? (
          <button type="button" className="dds-toast__close" aria-label={closeLabel} onClick={onClose}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M4 4l8 8M12 4l-8 8"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
        ) : null}
      </div>
    );
  },
);
ToastView.displayName = "Toast.View";

/** 트리거가 없는 유일한 컴포넌트 — compound 대신 Provider + `useToast()` 훅이다. */
export const Toast = {
  Provider: ToastProvider,
  View: ToastView,
};
