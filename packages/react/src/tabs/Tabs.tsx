import "../internal/scroll-fade.css";
import "./tabs.css";

import clsx from "clsx";
import * as React from "react";

import { mergeRefs } from "../internal/merge-refs";
import { tokenTiming } from "../internal/motion-tokens";
import { moveFocus } from "../internal/roving-focus";
import { useControllableState } from "../internal/use-controllable-state";
import { useSelectionIndicator } from "../internal/use-selection-indicator";
import { contentId, TabsContext, triggerId, useTabsContext } from "./tabs-context";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

/** 항목의 role — roving 조회와 aria가 같은 값을 쓴다. */
const TAB_ROLE = "tab";

/** 선택한 탭 옆으로 남겨 보이는 이웃 탭 폭(px) — 가로 휠이 없는 마우스로도 다음 탭을 누를 수 있다. */
const PEEK = 48;

/** roving-focus는 세로 축 키를 받는다 — 가로 고정인 탭은 좌우를 그 키로 옮겨 재사용한다. */
const KEY_ALIAS: Record<string, string | undefined> = {
  ArrowRight: "ArrowDown",
  ArrowLeft: "ArrowUp",
  Home: "Home",
  End: "End",
};
const RTL_KEY_ALIAS: typeof KEY_ALIAS = { ...KEY_ALIAS, ArrowRight: "ArrowUp", ArrowLeft: "ArrowDown" };

export interface TabsRootProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  /** controlled 값. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** px 단위 브레이크포인트. 지정 시 이상에서 List 숨김 및 Content 전체 표시.
   * 숨은 탭 이름을 대신할 것이 없으니 제목을 각 Content 안에 직접 넣는다. */
  responsive?: number;
  /** 기본값 "auto" — 포인터로 고른 탭에서만 활성 밑줄이 옮겨 가고 새 내용이 옅게 나타난다.
   * 키보드·프로그램 선택·초기 렌더·resize는 언제나 즉시. */
  motion?: "auto" | "none";
  /** small은 데스크톱 32. 모바일 밀도에서는 medium으로 그린다. */
  size?: "small" | "medium";
  /** 처음 열 때 그 탭의 내용을 그린다. 한 번 연 탭은 그대로 남아 입력하던 것을 지킨다. 기본은 모두 미리 그린다. */
  lazy?: boolean;
  /** Trigger `count`의 모양. badge(기본)는 회색 바탕, text는 옅은 숫자만. */
  countVariant?: "badge" | "text";
}

export const TabsRoot = React.forwardRef<HTMLDivElement, TabsRootProps>((props, ref) => {
  const { className, value, defaultValue, onValueChange, responsive, motion = "auto", size, lazy, countVariant, children, style, ...rest } =
    props;

  const handleChange = React.useCallback(
    (next: string | undefined) => {
      if (next !== undefined) onValueChange?.(next);
    },
    [onValueChange],
  );
  // `undefined`가 "선택 없음"이라 값이 아니라 prop 존재 여부로 controlled를 가른다.
  const [current, setCurrent] = useControllableState<string | undefined>({
    value,
    controlled: "value" in props,
    defaultValue,
    onChange: handleChange,
  });

  const [isWide, setIsWide] = React.useState(false);

  React.useEffect(() => {
    if (responsive === undefined || typeof window === "undefined" || !window.matchMedia) {
      setIsWide(false);
      return;
    }

    const mql = window.matchMedia(`(min-width: ${responsive}px)`);
    setIsWide(mql.matches);

    const handler = (event: MediaQueryListEvent) => {
      setIsWide(event.matches);
    };

    if (mql.addEventListener) {
      mql.addEventListener("change", handler);
      return () => mql.removeEventListener("change", handler);
    } else {
      mql.addListener(handler);
      return () => mql.removeListener(handler);
    }
  }, [responsive]);

  // automatic 활성화는 focus에서 일어나 click보다 이르다 — 입력 방식은 pointerdown에서 기록해야
  // 늦지 않는다. 실제 값이 바뀌는 순간에만 찍고 배치 직후 지우므로, 늦게 온 controlled 변경이나
  // 선택이 안 바뀌는 클릭에는 번지지 않는다.
  const pointerIntentRef = React.useRef<{ requested?: string } | null>(null);
  const animateNextRef = React.useRef(false);
  // 마지막으로 요청한 값. controlled 부모가 늦게 반영하는 동안 원래 탭으로 되돌아가면
  // 현재 값과 같아도 알려야 한다.
  const requestedRef = React.useRef(current);
  useIsomorphicLayoutEffect(() => {
    requestedRef.current = current;
  }, [current]);
  const selectValue = React.useCallback(
    (next: string) => {
      if (next === current && next === requestedRef.current) return;
      const press = pointerIntentRef.current;
      animateNextRef.current = press !== null && motion === "auto";
      // 한 번 누르면 focus와 click이 잇달아 온다 — 부모가 아직 반영하지 않았거나 거부해도 한 번만 알린다.
      if (press?.requested === next) return;
      if (press) press.requested = next;
      requestedRef.current = next;
      setCurrent(next);
    },
    [current, motion, setCurrent],
  );

  const indicator = useSelectionIndicator<HTMLDivElement>({
    // wide에서는 List가 display:none이라 잴 수도, 보일 수도 없다.
    enabled: !isWide,
    value: current,
    animateNextRef,
    axis: "horizontal",
  });

  const baseId = React.useId();
  const [fallbackTabStopId, setFallbackTabStopId] = React.useState<string>();
  const indicatorWiring = React.useMemo(
    () => ({
      listRef: indicator.containerRef,
      elementRef: indicator.indicatorRef,
      registerTrigger: indicator.registerItem,
      active: indicator.measured && !isWide,
    }),
    [indicator.containerRef, indicator.indicatorRef, indicator.registerItem, indicator.measured, isWide],
  );
  const context = React.useMemo(
    () => ({
      value: current,
      setValue: selectValue,
      baseId,
      responsive,
      isWide,
      size,
      lazy,
      countVariant,
      pointerIntentRef,
      animateNextRef,
      requestedRef,
      fallbackTabStopId,
      setFallbackTabStopId,
      indicator: indicatorWiring,
    }),
    [current, selectValue, baseId, responsive, isWide, size, lazy, countVariant, fallbackTabStopId, indicatorWiring],
  );

  const rootStyle: React.CSSProperties = {
    ...style,
    ...(responsive !== undefined ? { ["--dds-tabs-breakpoint" as string]: `${responsive}px` } : {}),
  };

  return (
    <TabsContext.Provider value={context}>
      <div
        {...rest}
        ref={ref}
        data-responsive={responsive !== undefined ? "" : undefined}
        data-wide={isWide ? "" : undefined}
        style={rootStyle}
        className={clsx("dds-tabs", className)}
      >
        {children}
      </div>
    </TabsContext.Provider>
  );
});
TabsRoot.displayName = "Tabs.Root";

export interface TabsListProps extends React.HTMLAttributes<HTMLDivElement> {}

export const TabsList = React.forwardRef<HTMLDivElement, TabsListProps>(
  (
    { className, onKeyDown, onPointerDown, onPointerCancel, onClick, onBlur, children, ...props },
    ref,
  ) => {
    // Root 밖에서도 죽지 않게 직접 읽는다 — 밑줄 배선은 전부 선택적이다.
    const context = React.useContext(TabsContext);
    const listRef = React.useRef<HTMLDivElement | null>(null);
    const indicator = context?.indicator;
    const setRef = React.useMemo(
      () => mergeRefs(ref, listRef, indicator?.listRef),
      [ref, indicator?.listRef],
    );
    const pointerIntentRef = context?.pointerIntentRef;

    // 값이 어느 Trigger와도 안 맞거나 선택된 Trigger가 disabled면 tab stop이 사라진다 —
    // 그때는 첫 활성 Trigger가 맡는다. Trigger끼리는 서로를 모르니 렌더 뒤 DOM으로 판단한다.
    const setFallbackTabStopId = context?.setFallbackTabStopId;
    useIsomorphicLayoutEffect(() => {
      if (!setFallbackTabStopId || !listRef.current) return;
      const enabled = Array.from(
        listRef.current.querySelectorAll<HTMLButtonElement>(`[role="${TAB_ROLE}"]`),
      ).filter((node) => !node.disabled);
      const hasStop = enabled.some((node) => node.getAttribute("aria-selected") === "true");
      setFallbackTabStopId(hasStop ? undefined : enabled[0]?.id);
    });

    // 선택된 탭(automatic이라 포커스된 탭이기도 하다)을 보이게 한다. scrollIntoView는 바깥
    // 페이지까지 세로로 움직여서 목록의 가로 위치만 직접 맞춘다.
    useIsomorphicLayoutEffect(() => {
      const list = listRef.current;
      if (!list) return;
      // offset 계열로 잰다 — Dialog가 확대되며 열리는 중의 rect는 축소된 값이다.
      const reveal = () => {
        const tab = list.querySelector<HTMLElement>(`[role="${TAB_ROLE}"][aria-selected="true"]`);
        if (!tab) return;
        const start = tab.offsetLeft - PEEK;
        const end = tab.offsetLeft + tab.offsetWidth + PEEK;
        if (start < list.scrollLeft) list.scrollLeft = start;
        else if (end > list.scrollLeft + list.clientWidth) list.scrollLeft = Math.min(start, end - list.clientWidth);
      };
      reveal();
      if (typeof ResizeObserver === "undefined") return;
      const observer = new ResizeObserver(reveal);
      observer.observe(list);
      return () => observer.disconnect();
    }, [context?.value, context?.isWide]);

    return (
      <div
        {...props}
        ref={setRef}
        role="tablist"
        aria-orientation="horizontal"
        data-indicator={indicator?.active ? "" : undefined}
        className={clsx("dds-tabs__list", className)}
        onKeyDown={(event) => {
          // 키보드가 시작되는 순간 포인터 의도를 내린다 — moveFocus가 부르는 automatic
          // 활성화보다 먼저 지워야 화살표 이동이 애니메이션을 얻지 않는다.
          if (pointerIntentRef) pointerIntentRef.current = null;
          onKeyDown?.(event);
          if (event.defaultPrevented) return;
          // locale이 아니라 실제 배치 방향을 읽는다 — 아랍어 브라우저로 LTR 화면을 열어도 보이는 쪽으로 간다.
          const { direction } = getComputedStyle(event.currentTarget);
          const aliased = (direction === "rtl" ? RTL_KEY_ALIAS : KEY_ALIAS)[event.key];
          // 포커스만 옮기면 된다 — 활성화는 Trigger의 focus 핸들러가 맡는다(automatic).
          if (aliased && moveFocus(listRef.current, TAB_ROLE, aliased)) event.preventDefault();
        }}
        onPointerDown={(event) => {
          if (pointerIntentRef) {
            pointerIntentRef.current = {};
            // 목록 밖에서 떼면 click이 오지 않는다 — 남은 의도가 다음 focus()·click()을 삼키지 않게 내린다.
            const list = event.currentTarget;
            list.ownerDocument.addEventListener(
              "pointerup",
              (up) => {
                if (!list.contains(up.target as Node)) pointerIntentRef.current = null;
              },
              { once: true, capture: true },
            );
          }
          onPointerDown?.(event);
        }}
        // click은 focus 활성화(그리고 Safari의 click 활성화)보다 뒤라 여기서 정리해도 늦지 않는다.
        onClick={(event) => {
          onClick?.(event);
          if (pointerIntentRef) pointerIntentRef.current = null;
        }}
        onPointerCancel={(event) => {
          if (pointerIntentRef) pointerIntentRef.current = null;
          onPointerCancel?.(event);
        }}
        onBlur={(event) => {
          onBlur?.(event);
          if (!context || event.currentTarget.contains(event.relatedTarget)) return;
          // moveFocus는 tabIndex를 DOM에 직접 쓴다 — 부모가 변경을 거부하면 React가 되돌리지 않으니
          // 목록을 떠날 때 렌더 값으로 맞춰 선택된 탭으로 다시 들어오게 한다.
          for (const tab of event.currentTarget.querySelectorAll<HTMLElement>(`[role="${TAB_ROLE}"]`)) {
            const stop = tab.getAttribute("aria-selected") === "true" || tab.id === context.fallbackTabStopId;
            tab.tabIndex = stop ? 0 : -1;
          }
        }}
      >
        {/* 자리를 잡기 전에는 숨어 있고, 그동안은 활성 Trigger의 border-bottom이 fallback이다. */}
        {indicator ? (
          <span className="dds-tabs__indicator" aria-hidden="true" ref={indicator.elementRef} />
        ) : null}
        {children}
      </div>
    );
  },
);
TabsList.displayName = "Tabs.List";

export interface TabsTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** 같은 값의 Tabs.Content와 짝지어진다. */
  value: string;
  /**
   * 이름 뒤에 보일 건수. 100부터는 `99+`다. 0이면 숨기지만 자리는 남겨, 생기고 사라질 때 옆 탭이 밀리지 않는다.
   * 모양은 Root의 `countVariant`가 정한다.
   */
  count?: number;
}

export const TabsTrigger = React.forwardRef<HTMLButtonElement, TabsTriggerProps>(
  ({ className, value, count, disabled, onClick, onFocus, children, ...props }, ref) => {
    const context = useTabsContext("Tabs.Trigger");
    const selected = context.value === value;
    const id = triggerId(context.baseId, value);

    // 밑줄이 따라갈 대상. value가 바뀌면 콜백 정체성이 바뀌어 옛 등록이 먼저 해제된다.
    const registerTrigger = context.indicator?.registerTrigger;
    const registerRef = React.useCallback(
      (node: HTMLButtonElement | null) => registerTrigger?.(value, node),
      [registerTrigger, value],
    );
    const setRef = React.useMemo(() => mergeRefs(ref, registerRef), [ref, registerRef]);

    return (
      <button
        {...props}
        ref={setRef}
        type="button"
        role="tab"
        id={id}
        aria-selected={selected}
        aria-controls={contentId(context.baseId, value)}
        disabled={disabled}
        // 선택된 활성 탭이 없으면 List가 고른 첫 활성 탭이 tab stop이다 — 포커스되는 순간
        // automatic 활성화로 선택이 생긴다.
        tabIndex={selected || context.fallbackTabStopId === id ? 0 : -1}
        data-state={selected ? "active" : "inactive"}
        className={clsx("dds-tabs__trigger", context.size === "small" && "dds-tabs__trigger--size_small", className)}
        onFocus={(event) => {
          onFocus?.(event);
          if (event.defaultPrevented) return;
          // 누르지 않고 목록 밖에서 들어온 포커스(Tab, Dialog가 돌려준 포커스)는 새로 고른 것이 아니다 —
          // 이미 선택됐거나 이미 요청한 탭이면 다시 알리지 않는다.
          const entering =
            !context.pointerIntentRef.current &&
            !event.currentTarget.closest('[role="tablist"]')?.contains(event.relatedTarget);
          if (entering && (selected || context.requestedRef.current === value)) return;
          // automatic 활성화: 포커스가 닿는 것이 곧 활성화다(화살표·Home/End·클릭 공통).
          context.setValue(value);
        }}
        onClick={(event) => {
          onClick?.(event);
          // Safari는 버튼 클릭에 포커스를 주지 않아 focus 핸들러만으로는 부족하다.
          if (!event.defaultPrevented) context.setValue(value);
        }}
      >
        {children}
        {count !== undefined ? (
          <>
            {/* 이름과 숫자가 붙어 읽히지 않게 띄운다. 보이는 간격은 gap이 맡는다. */}
            {" "}
            <span
              className={clsx("dds-tabs__count", context.countVariant === "text" && "dds-tabs__count--variant_text")}
              data-empty={count > 0 ? undefined : ""}
            >
              {count > 99 ? "99+" : count || null}
            </span>
          </>
        ) : null}
      </button>
    );
  },
);
TabsTrigger.displayName = "Tabs.Trigger";

export interface TabsContentProps extends React.HTMLAttributes<HTMLDivElement> {
  /** 같은 값의 Tabs.Trigger와 짝지어진다. */
  value: string;
}

export const TabsContent = React.forwardRef<HTMLDivElement, TabsContentProps>(
  ({ className, value, tabIndex, children, ...props }, ref) => {
    const context = useTabsContext("Tabs.Content");
    const selected = context.value === value;
    const isHidden = context.isWide ? false : !selected;
    const [opened, setOpened] = React.useState(!isHidden);
    if (!isHidden && !opened) setOpened(true);
    const contentRef = React.useRef<HTMLDivElement>(null);
    const setRef = React.useMemo(() => mergeRefs(ref, contentRef), [ref]);
    const { animateNextRef, isWide } = context;
    // 자식의 effect라 밑줄이 `animateNextRef`를 지우기 전에 돈다.
    useIsomorphicLayoutEffect(() => {
      const node = contentRef.current;
      if (!node || !selected || isWide || !animateNextRef.current) return;
      node.animate?.([{ opacity: 0, offset: 0 }], tokenTiming(node, "fast"));
    }, [selected]);

    // wide 모드는 List가 display:none으로 숨어 트리거가 없다 — role="tabpanel"·
    // aria-labelledby를 유지하면 존재하지 않는 트리거를 가리키는 고아 tabpanel이 된다.
    // 일반 div로 내려 접근성 트리에서 tab 관계를 끊는다.
    const wideProps = context.isWide
      ? {}
      : {
          role: "tabpanel" as const,
          "aria-labelledby": triggerId(context.baseId, value),
          "data-state": selected ? "active" : "inactive",
        };
    // Allow consumers to override tabIndex. Default is 0 (only in narrow/tabpanel mode)
    // so panels remain keyboard accessible when they have no focusable children (APG).
    // wide 모드에서는 소비자가 명시하지 않는 한 붙이지 않는다 — 일반 div라 탭 정지점이 아니다.
    const resolvedTabIndex = tabIndex ?? (context.isWide ? undefined : 0);

    return (
      <div
        {...props}
        {...wideProps}
        ref={setRef}
        id={contentId(context.baseId, value)}
        // 언마운트가 아니라 hidden — 패널 안 폼 상태가 탭을 오가도 살아남는다.
        // wide 모드에서는 hidden을 해제하여 모든 패널을 표시한다.
        hidden={isHidden}
        tabIndex={resolvedTabIndex}
        className={clsx("dds-tabs__content", className)}
      >
        {context.lazy && !opened ? null : children}
      </div>
    );
  },
);
TabsContent.displayName = "Tabs.Content";

/**
 * compound: Tabs.Root/List/Trigger/Content. 오버레이가 아니라 use-overlay를 쓰지 않고
 * roving-focus만 재사용한다. 활성화는 automatic(APG tabs) — manual 모드는 없다.
 */
export const Tabs = {
  Root: TabsRoot,
  List: TabsList,
  Trigger: TabsTrigger,
  Content: TabsContent,
};
