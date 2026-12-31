import "../internal/scroll-fade.css";
import "./toggle-group.css";

import { cva } from "class-variance-authority";
import clsx from "clsx";
import * as React from "react";

import { CheckIcon } from "../icon/check-icon";
import { devWarn } from "../internal/dev-warning";
import { mergeRefs } from "../internal/merge-refs";
import { useControllableState } from "../internal/use-controllable-state";

const toggleGroupRoot = cva("dds-toggle-group", {
  variants: {
    orientation: {
      horizontal: "dds-toggle-group--orientation_horizontal",
      vertical: "dds-toggle-group--orientation_vertical",
    },
    size: {
      xsmall: "dds-toggle-group--size_xsmall",
      small: "dds-toggle-group--size_small",
      medium: "dds-toggle-group--size_medium",
      large: "dds-toggle-group--size_large",
    },
    wrap: {
      true: "dds-toggle-group--wrap",
    },
  },
  defaultVariants: {
    orientation: "horizontal",
    size: "medium",
  },
});

const toggleGroupItem = cva("dds-toggle-group-item", {
  variants: {
    size: {
      xsmall: "dds-toggle-group-item--size_xsmall",
      small: "dds-toggle-group-item--size_small",
      medium: "dds-toggle-group-item--size_medium",
      large: "dds-toggle-group-item--size_large",
    },
  },
  defaultVariants: {
    size: "medium",
  },
});

type AccessibleNameProps =
  | { "aria-label": string; "aria-labelledby"?: string }
  | { "aria-labelledby": string; "aria-label"?: string };

type DivProps = Omit<
  React.HTMLAttributes<HTMLDivElement>,
  "defaultValue" | "onChange" | "role" | "aria-label" | "aria-labelledby"
>;

interface ToggleGroupRootCommonProps extends DivProps {
  size?: "xsmall" | "small" | "medium" | "large";
  orientation?: "horizontal" | "vertical";
  disabled?: boolean;
  /** horizontal에서 넘치는 항목을 가로 스크롤 대신 다음 줄로 보낸다. vertical에서는 효과 없음. */
  wrap?: boolean;
}

export type ToggleGroupSingleProps = ToggleGroupRootCommonProps &
  AccessibleNameProps & {
    type: "single";
    value?: string | null;
    defaultValue?: string | null;
    onValueChange?: (value: string | null) => void;
    disallowEmptySelection?: boolean;
  };

export type ToggleGroupMultipleProps = ToggleGroupRootCommonProps &
  AccessibleNameProps & {
    type: "multiple";
    value?: readonly string[];
    defaultValue?: readonly string[];
    onValueChange?: (value: string[]) => void;
    disallowEmptySelection?: boolean;
  };

export type ToggleGroupRootProps = ToggleGroupSingleProps | ToggleGroupMultipleProps;

interface ToggleGroupContextValue {
  type: "single" | "multiple";
  selected: readonly string[];
  toggle: (value: string) => void;
  size: "xsmall" | "small" | "medium" | "large";
  disabled: boolean;
  registerItem: (value: string) => () => void;
}

const ToggleGroupContext = React.createContext<ToggleGroupContextValue | null>(null);

const ITEM = "button[data-dds-toggle-group-item]";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

/** null은 "선택 없음", undefined는 비제어다. */
const toList = (value: string | null | readonly string[] | undefined) =>
  value === undefined ? undefined : value === null ? [] : typeof value === "string" ? [value] : value;

export const ToggleGroupRoot = React.forwardRef<HTMLDivElement, ToggleGroupRootProps>(
  (props, ref) => {
    const {
      type,
      size = "medium",
      orientation = "horizontal",
      disabled = false,
      wrap = false,
      className,
      children,
      value,
      defaultValue,
      onValueChange,
      disallowEmptySelection = type === "single",
      onKeyDownCapture,
      onFocusCapture,
      onBlurCapture,
      ...rest
    } = props;

    const rootRef = React.useRef<HTMLDivElement>(null);
    const itemValuesRef = React.useRef<Map<string, number>>(new Map());

    const [selected, setSelected] = useControllableState<readonly string[]>({
      value: toList(value),
      defaultValue: toList(defaultValue) ?? [],
      onChange: (next) => {
        if (type === "single") (onValueChange as ToggleGroupSingleProps["onValueChange"])?.(next[0] ?? null);
        else (onValueChange as ToggleGroupMultipleProps["onValueChange"])?.([...next]);
      },
    });

    const toggle = React.useCallback(
      (item: string) => {
        const next = new Set(selected);
        if (next.has(item)) {
          if (disallowEmptySelection && next.size === 1) return;
          next.delete(item);
        } else {
          if (type === "single") next.clear();
          next.add(item);
        }
        // Item의 DOM 순서로 맞춘다. 지금 렌더되지 않은 값(검색·권한으로 가린 항목)은 뒤에 그대로 남긴다.
        const rendered = Array.from(
          rootRef.current?.querySelectorAll<HTMLElement>(ITEM) ?? [],
          (element) => element.dataset.value ?? "",
        ).filter((rendered) => next.has(rendered));
        setSelected([...new Set([...rendered, ...next])]);
      },
      [selected, setSelected, disallowEmptySelection, type],
    );

    // 바깥 toolbar가 화살표와 Tab을 맡는다. 그 안에서는 물러난다.
    const [nested, setNested] = React.useState(false);
    useIsomorphicLayoutEffect(() => {
      setNested(Boolean(rootRef.current?.parentElement?.closest('[role="toolbar"]')));
    }, []);

    // 묶음은 Tab 한 번에 지나가고, 키보드로 돌아오면 마지막에 있던 항목으로 간다.
    const lastFocused = React.useRef<HTMLElement | null>(null);
    const items = () => Array.from(rootRef.current?.querySelectorAll<HTMLElement>(`${ITEM}:not(:disabled)`) ?? []);

    const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
      onKeyDownCapture?.(event);
      // 포털로 그린 자식의 키는 React 트리로만 올라온다.
      if (event.defaultPrevented || !event.currentTarget.contains(event.target as Node)) return;
      const list = items();
      const current = list.indexOf(document.activeElement as HTMLElement);
      const { key } = event;
      let next: HTMLElement | undefined;
      if (key === "Home") next = list[0];
      else if (key === "End") next = list.at(-1);
      else if (nested) return;
      else if (key === "Tab") {
        // 끝 항목으로 옮겨 두면 브라우저가 그 자리에서 묶음 밖으로 나간다.
        lastFocused.current = document.activeElement as HTMLElement;
        (event.shiftKey ? list[0] : list.at(-1))?.focus();
        return;
      } else {
        // 언어가 아니라 실제 배치 방향을 읽는다(Tabs와 같다).
        const rtl = orientation === "horizontal" && getComputedStyle(event.currentTarget).direction === "rtl";
        const [back, forward] = orientation === "vertical" ? ["ArrowUp", "ArrowDown"] : rtl ? ["ArrowRight", "ArrowLeft"] : ["ArrowLeft", "ArrowRight"];
        if (key !== back && key !== forward) return;
        next = list[current + (key === forward ? 1 : -1)];
      }
      next?.focus();
      event.preventDefault();
      event.stopPropagation();
    };

    const handleBlur = (event: React.FocusEvent<HTMLDivElement>) => {
      onBlurCapture?.(event);
      if (!event.currentTarget.contains(event.relatedTarget)) lastFocused.current ??= event.target;
    };

    const handleFocus = (event: React.FocusEvent<HTMLDivElement>) => {
      onFocusCapture?.(event);
      const last = lastFocused.current;
      if (nested || !last || event.currentTarget.contains(event.relatedTarget) || !event.currentTarget.contains(event.target)) return;
      lastFocused.current = null;
      // 마우스로 누른 항목에서는 초점을 빼앗지 않는다.
      if (last !== event.target && event.target.matches(":focus-visible")) last.focus();
    };

    const registerItem = React.useCallback((value: string) => {
      const currentCount = itemValuesRef.current.get(value) ?? 0;
      const nextCount = currentCount + 1;
      itemValuesRef.current.set(value, nextCount);
      if (nextCount > 1) {
        devWarn(
          `[ToggleGroup] Duplicate item value "${value}" detected. ToggleGroup.Item values must be unique.`,
        );
      }
      return () => {
        const c = itemValuesRef.current.get(value) ?? 1;
        if (c <= 1) {
          itemValuesRef.current.delete(value);
        } else {
          itemValuesRef.current.set(value, c - 1);
        }
      };
    }, []);

    if (!props["aria-label"] && !props["aria-labelledby"]) {
      devWarn(
        "[ToggleGroup] An accessible name is required. Please provide either `aria-label` or `aria-labelledby`.",
      );
    }

    const contextValue = React.useMemo<ToggleGroupContextValue>(
      () => ({
        type,
        selected,
        toggle,
        size,
        disabled,
        registerItem,
      }),
      [type, selected, toggle, size, disabled, registerItem],
    );

    const setRootRef = React.useMemo(() => mergeRefs(ref, rootRef), [ref]);

    return (
      <ToggleGroupContext.Provider value={contextValue}>
        <div
          role={type === "single" ? "radiogroup" : nested ? "group" : "toolbar"}
          // group은 aria-orientation을 받지 않는다.
          aria-orientation={type === "multiple" && nested ? undefined : orientation}
          aria-disabled={disabled || undefined}
          {...rest}
          ref={setRootRef}
          onKeyDownCapture={handleKeyDown}
          onFocusCapture={handleFocus}
          onBlurCapture={handleBlur}
          data-orientation={orientation}
          data-size={size}
          className={clsx(
            toggleGroupRoot({
              orientation,
              size,
              wrap,
            }),
            className,
          )}
        >
          {children}
        </div>
      </ToggleGroupContext.Provider>
    );
  },
);
ToggleGroupRoot.displayName = "ToggleGroup.Root";

export interface ToggleGroupItemProps
  extends Omit<
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    "value" | "onChange" | "defaultChecked" | "checked"
  > {
  value: string;
  disabled?: boolean;
}

export const ToggleGroupItem = React.forwardRef<HTMLButtonElement, ToggleGroupItemProps>(
  (props, ref) => {
    const { className, value, disabled: itemDisabled, children, onFocus, onClick, ...rest } = props;
    const ctx = React.useContext(ToggleGroupContext);
    if (!ctx) {
      throw new Error("ToggleGroup.Item must be used within ToggleGroup.Root");
    }

    const isDisabled = ctx.disabled || itemDisabled || false;
    const isSelected = ctx.selected.includes(value);

    const { registerItem } = ctx;
    React.useEffect(() => {
      return registerItem(value);
    }, [registerItem, value]);

    const handleFocus = React.useCallback(
      (event: React.FocusEvent<HTMLButtonElement>) => {
        onFocus?.(event);
        // 포커스된 Item을 보이는 범위로 스크롤 (jsdom 미구현 방어)
        event.currentTarget.scrollIntoView?.({ block: "nearest", inline: "nearest" });
      },
      [onFocus],
    );

    return (
      <button
        type="button"
        role={ctx.type === "single" ? "radio" : undefined}
        aria-checked={ctx.type === "single" ? isSelected : undefined}
        aria-pressed={ctx.type === "multiple" ? isSelected : undefined}
        {...rest}
        ref={ref}
        disabled={isDisabled}
        aria-disabled={isDisabled ? true : undefined}
        data-disabled={isDisabled ? "" : undefined}
        data-state={isSelected ? "on" : "off"}
        data-selected={isSelected ? "" : undefined}
        data-value={value}
        data-dds-toggle-group-item=""
        onFocus={handleFocus}
        onClick={(event) => {
          onClick?.(event);
          if (event.defaultPrevented) return;
          // Safari는 누른 버튼에 초점을 주지 않는다. 없으면 이어서 누른 화살표가 먹지 않는다.
          event.currentTarget.focus({ preventScroll: true });
          ctx.toggle(value);
        }}
        className={clsx(
          toggleGroupItem({
            size: ctx.size,
          }),
          className,
        )}
      >
        <span className="dds-toggle-group-item__mark" aria-hidden="true">
          <CheckIcon size={16} />
        </span>
        {children != null ? (
          <span className="dds-toggle-group-item__label">{children}</span>
        ) : null}
      </button>
    );
  },
);
ToggleGroupItem.displayName = "ToggleGroup.Item";

export const ToggleGroup = {
  Root: ToggleGroupRoot,
  Item: ToggleGroupItem,
};
