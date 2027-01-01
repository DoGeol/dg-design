import "../internal/scroll-fade.css";

import type { Placement } from "@floating-ui/dom";
import type { VariantProps } from "class-variance-authority";
import clsx from "clsx";
import * as React from "react";

import { FieldContext, markFieldControl, useFieldControl } from "../field/field-context";
import { mergeRefs } from "../internal/merge-refs";
import {
  focusSelectedOption,
  isTypeaheadKey,
  selectTrigger,
  useOptionRegistry,
  useTypeahead,
} from "../internal/select-core";
import { SelectFormValue, useFormReset } from "../internal/select-form";
import { useControllableState } from "../internal/use-controllable-state";
import { useLatestRef } from "../internal/use-latest-ref";
import { useOverlay } from "../internal/use-overlay";
import { useSheetPresentation, type Presentation } from "../internal/use-sheet-presentation";
import { Select } from "../select/Select";
import { MultiSelectContent } from "./multi-select-content";
import {
  comboboxOf,
  MultiSelectContext,
  useMultiSelectContext,
  type MultiSelectContextValue,
} from "./multi-select-context";
import { MultiSelectOption } from "./multi-select-option";
import {
  MultiSelectCaret,
  MultiSelectSearchTrigger,
  useMultiSelectSearch,
  type MultiSelectCreate,
  type MultiSelectFilter,
  type MultiSelectSearchInputProps,
} from "./multi-select-search";

// 외관은 Select와 완전히 같다 — 다중 선택은 값 모양과 닫힘 정책만 다르므로 CSS를 새로 쓰지 않는다.
import "../select/select.css";
// 검색 모드에서만 쓰는 칩·검색 입력·만들기 항목. 기존 모드에는 걸리는 규칙이 없다.
import "./multi-select.css";

/** defaultValue 미지정 시 렌더마다 새 배열이 생기지 않도록 고정 참조를 쓴다. */
const NO_VALUES: string[] = [];

export interface MultiSelectRootProps {
  /** controlled 값. 선택 순서대로 쌓인다. */
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  placement?: Placement;
  /** 주면 선택 개수만큼 hidden input을 렌더해 네이티브 폼 제출에 실린다. */
  name?: string;
  /** 트리거를 끄고 값도 폼 제출에서 뺀다. */
  disabled?: boolean;
  /** 하나도 고르지 않으면 폼이 제출되지 않는다. 안 주면 Field.Root의 `required`를 따른다. */
  required?: boolean;
  /** ESC로 닫히는지. */
  closeOnEscape?: boolean;
  /** 바깥 클릭으로 닫히는지. */
  closeOnOutsideClick?: boolean;
  /**
   * 검색 입력 자리. `"trigger"`는 트리거 안에 칩 + combobox 입력을,
   * `"content"`는 패널 첫 자식에 searchbox를 놓는다. 기본은 검색 없음(현행).
   */
  search?: "trigger" | "content";
  searchValue?: string;
  defaultSearchValue?: string;
  onSearchChange?: (value: string) => void;
  /**
   * 검색 입력에 얹을 속성 — placeholder·aria-label 같은 문구는 소비자 소유다.
   * onChange·onKeyDown은 내부 동작보다 먼저 불리고, onKeyDown에서 preventDefault하면 내부 동작을 건너뛴다.
   */
  searchProps?: MultiSelectSearchInputProps;
  /** 기본은 라벨 텍스트의 NFKD 소문자 포함 비교라 조합 중인 한글도 맞는다. `null`이면 필터하지 않는다(서버 검색). */
  filter?: MultiSelectFilter | null;
  /**
   * 앞뒤 공백을 뗀 질의를 받는다. resolve가 옵션을 주면 선택에 추가하고 질의를 비운다. void면 아무것도 하지 않는다.
   * 패널·Sheet 안 검색의 Enter는 이름이 같은 옵션을 고르고, 없으면 만든다.
   */
  onCreate?: MultiSelectCreate;
  /** `onCreate`와 함께 줄 때만 "만들기" 항목이 생긴다 — 문구는 소비자 소유다. 빈 값을 돌려주면 항목도 없다. Sheet에서 그 항목만 남으면 아래 버튼 문구로도 쓴다. */
  createLabel?: (query: string) => React.ReactNode;
  /** 없으면 실패해도 문구를 띄우지 않고 항목만 복구한다. */
  createErrorLabel?: (error: unknown, query: string) => React.ReactNode;
  /**
   * 목록을 띄우는 방식(Select와 같다). Sheet 표시에서 `search="trigger"`는 검색 입력을 Sheet 안으로 옮기고
   * 트리거는 요약 버튼이 된다 — 키보드가 올라와도 목록이 보이게.
   */
  presentation?: Presentation;
  children?: React.ReactNode;
}

export function MultiSelectRoot({
  value,
  defaultValue = NO_VALUES,
  onValueChange,
  open,
  defaultOpen = false,
  onOpenChange,
  placement = "bottom-start",
  closeOnEscape = true,
  closeOnOutsideClick = true,
  name,
  disabled = false,
  required: requiredProp,
  search,
  searchValue,
  defaultSearchValue,
  onSearchChange,
  searchProps,
  filter,
  onCreate,
  createLabel,
  createErrorLabel,
  presentation = "popover",
  children,
}: MultiSelectRootProps) {
  const sheet = useSheetPresentation(presentation);
  const searchMode = search === undefined ? undefined : sheet ? "content" : search;
  const [selectedValues, setValue] = useControllableState<string[]>({
    value,
    defaultValue,
    onChange: onValueChange,
  });

  const {
    options: registered,
    registerOption,
    labelOf: lastLabelOf,
    hasUnknown,
  } = useOptionRegistry(children, MultiSelectOption);

  // 비동기 onCreate가 resolve될 때 그 사이 고른 값을 덮어쓰지 않게 최신 선택을 읽는다.
  const selectedRef = useLatestRef(selectedValues);
  const toggleValue = React.useCallback(
    (next: string) => {
      const current = selectedRef.current;
      setValue(current.includes(next) ? current.filter((item) => item !== next) : [...current, next]);
    },
    [selectedRef, setValue],
  );

  const addValue = React.useCallback(
    (next: string) => {
      if (!selectedRef.current.includes(next)) setValue([...selectedRef.current, next]);
    },
    [selectedRef, setValue],
  );

  // 열릴 때는 선택된 것 중 첫 옵션으로(없으면 첫 옵션) — Select와 같은 자리.
  // 검색 모드는 DOM 포커스가 검색 입력에 있어야 한다.
  const focusOnOpen = (content: HTMLElement) => {
    if (searchMode === "trigger") return;
    if (searchMode === "content") {
      content.querySelector<HTMLElement>("[data-dds-search]")?.focus();
      return;
    }
    focusSelectedOption(content, (item) => selectedValues.includes(item));
  };

  const overlay = useOverlay({
    open,
    defaultOpen,
    onOpenChange,
    placement,
    matchTriggerWidth: true,
    closeOnEscape,
    closeOnOutsideClick,
    onOpenFocus: focusOnOpen,
    positioned: !sheet,
    modal: sheet,
  });

  const fieldCtx = React.useContext(FieldContext);
  const generatedId = React.useId();
  const triggerId = fieldCtx?.inputId ?? generatedId;
  const contentId = `${generatedId}-content`;
  const typeahead = useTypeahead();
  const required = requiredProp ?? fieldCtx?.required;
  const [triggerDisabled, setTriggerDisabled] = React.useState(false);

  const searchState = useMultiSelectSearch({
    mode: searchMode,
    searchValue,
    defaultSearchValue,
    onSearchChange,
    searchProps,
    filter,
    onCreate,
    createLabel,
    createErrorLabel,
    options: registered,
    contentId,
    contentRef: overlay.contentRef,
    open: overlay.open,
    present: overlay.present,
    isSelected: (item) => selectedValues.includes(item),
    addValue,
    toggleValue,
  });
  const { createdOptions, clearQuery } = searchState;
  // 검색 상태는 렌더마다 새 객체다 — 검색이 없으면 context 메모가 깨지지 않게 넣지 않는다.
  const activeSearch = searchMode === undefined ? undefined : searchState;

  useFormReset(
    overlay.triggerNode,
    value !== undefined
      ? undefined
      : () => {
          if (JSON.stringify(selectedValues) !== JSON.stringify(defaultValue)) setValue(defaultValue);
          clearQuery();
        },
  );

  // onCreate가 돌려준 옵션은 소비자가 목록에 넣기 전에도 칩 라벨로 쓰인다.
  const options = React.useMemo(
    () =>
      createdOptions.length === 0
        ? registered
        : [
            ...registered,
            ...createdOptions.filter(
              (entry) => !registered.some((option) => option.value === entry.value),
            ),
          ],
    [registered, createdOptions],
  );
  const labelOf = React.useCallback(
    (item: string) =>
      options.find((option) => option.value === item)?.label ?? lastLabelOf(item) ?? item,
    [options, lastLabelOf],
  );
  const probing = hasUnknown(selectedValues.filter((item) => !createdOptions.some((entry) => entry.value === item)));

  const context = React.useMemo<MultiSelectContextValue>(
    () => ({
      ...overlay,
      search: activeSearch,
      triggerId,
      contentId,
      disabled,
      setTriggerDisabled,
      required,
      value: selectedValues,
      toggleValue,
      options,
      labelOf,
      registerOption,
      probing,
      typeahead,
      sheet,
      labelledBy: fieldCtx?.labelId,
    }),
    [
      sheet,
      fieldCtx?.labelId,
      overlay,
      activeSearch,
      triggerId,
      contentId,
      disabled,
      required,
      selectedValues,
      toggleValue,
      options,
      labelOf,
      registerOption,
      probing,
      typeahead,
    ],
  );

  return (
    <MultiSelectContext.Provider value={context}>
      {children}
      <SelectFormValue
        name={name}
        values={selectedValues}
        disabled={disabled || triggerDisabled}
        required={required}
        focusTarget={comboboxOf(overlay.triggerNode)}
      />
    </MultiSelectContext.Provider>
  );
}
MultiSelectRoot.displayName = "MultiSelect.Root";

export interface MultiSelectTriggerProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "value">,
    Pick<VariantProps<typeof selectTrigger>, "size"> {
  /** 선택이 없을 때 보여줄 내용. 회색으로 표시된다. */
  placeholder?: React.ReactNode;
  /** 2개 이상 선택됐을 때의 요약 문구. 앱 언어에 맞춰 바꾼다. */
  formatCount?: (count: number) => React.ReactNode;
  /** `search="trigger"`에서만 쓴다 — 칩 제거 버튼의 접근 이름. */
  formatRemoveLabel?: (option: { value: string; label: React.ReactNode }) => string;
}

/** 트리거는 요약 텍스트 한 줄이다(칩 나열 아님) — 선택이 늘어도 높이가 고정된다. */
function summarize(
  value: readonly string[],
  labelOf: (value: string) => React.ReactNode,
  placeholder: React.ReactNode,
  formatCount: (count: number) => React.ReactNode,
): React.ReactNode {
  if (value.length === 0) return placeholder;
  if (value.length === 1) return labelOf(value[0] as string);
  return formatCount(value.length);
}

/** `search="trigger"`면 `ref`·`id`·`aria-*`·`onKeyDown`은 안쪽 combobox 입력에, `className`·`style`은 바깥 상자에 붙는다. */
export const MultiSelectTrigger = React.forwardRef<HTMLButtonElement, MultiSelectTriggerProps>(
  (
    {
      className,
      size,
      placeholder,
      formatCount = (count) => `${count}개 선택됨`,
      formatRemoveLabel,
      children,
      id,
      disabled = false,
      "aria-describedby": ariaDescribedBy,
      "aria-invalid": ariaInvalid,
      onClick,
      onKeyDown,
      ...props
    },
    ref,
  ) => {
    const context = useMultiSelectContext("MultiSelect.Trigger");
    // 입력이 곧 트리거일 때는 searchProps의 id·aria도 같은 요소의 것이다.
    const searchProps =
      context.search?.mode === "trigger" ? context.search.searchProps : undefined;
    const controlId = searchProps?.id ?? id;
    const field = useFieldControl({
      id: controlId,
      required: context.required,
      "aria-describedby":
        [ariaDescribedBy, searchProps?.["aria-describedby"]].filter(Boolean).join(" ") || undefined,
      "aria-invalid": searchProps?.["aria-invalid"] ?? ariaInvalid,
    });
    const { setTriggerDisabled } = context;
    React.useEffect(() => {
      setTriggerDisabled(disabled);
      return () => setTriggerDisabled(false);
    }, [disabled, setTriggerDisabled]);
    const controlProps = {
      id: controlId ?? context.triggerId,
      disabled: context.disabled || disabled,
      "aria-describedby": field.describedBy,
      "aria-invalid": field.invalid,
      "aria-required": field.required,
    };
    const setRef = React.useMemo(
      () => mergeRefs(ref, context.setTriggerNode as React.Ref<HTMLButtonElement>),
      [ref, context.setTriggerNode],
    );
    const empty = context.value.length === 0;

    // 검색 모드의 트리거는 button이 아니라 combobox 입력을 품은 컨테이너다.
    if (searchProps) {
      return (
        <MultiSelectSearchTrigger
          // 공개 타입은 button이지만 포커스되는 요소는 입력이다 — ref.focus()가 듣는 쪽에 붙인다.
          ref={ref as React.Ref<HTMLElement>}
          {...controlProps}
          className={className}
          size={size}
          placeholder={placeholder}
          formatRemoveLabel={formatRemoveLabel}
          onClick={onClick as React.MouseEventHandler<HTMLElement>}
          onKeyDown={onKeyDown as React.KeyboardEventHandler<HTMLElement>}
          {...(props as React.ButtonHTMLAttributes<HTMLElement>)}
        />
      );
    }

    return (
      <button
        ref={setRef}
        type="button"
        {...controlProps}
        role="combobox"
        aria-haspopup="listbox"
        aria-controls={context.open ? context.contentId : undefined}
        aria-expanded={context.open}
        data-state={context.open ? "open" : "closed"}
        className={clsx(selectTrigger({ size }), className)}
        onClick={(event) => {
          onClick?.(event);
          if (!event.defaultPrevented) context.setOpen(!context.open);
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented || context.open) return;
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            context.setOpen(true);
            return;
          }
          // 닫힌 상태 문자 키는 열기만 한다 — 다중 값에는 "문자 키가 값을 바로 바꾼다"는
          // 네이티브 관례가 없다. Space·Enter는 버튼의 네이티브 click이 이미 연다.
          if (isTypeaheadKey(event) && event.key !== " ") {
            event.preventDefault();
            context.setOpen(true);
          }
        }}
        {...props}
      >
        <span className="dds-select__value" data-placeholder={empty ? "" : undefined}>
          {children ?? summarize(context.value, context.labelOf, placeholder, formatCount)}
        </span>
        <MultiSelectCaret />
      </button>
    );
  },
);
MultiSelectTrigger.displayName = "MultiSelect.Trigger";
markFieldControl(MultiSelectTrigger);

/**
 * compound: MultiSelect.Root/Trigger/Content/Option/Group/Label.
 * Group·Label은 Select의 것을 그대로 쓴다 — 둘 다 SelectContext를 읽지 않고
 * 자기들끼리의 라벨 id 컨텍스트만 주고받아 값 타입과 무관하다.
 */
export const MultiSelect = {
  Root: MultiSelectRoot,
  Trigger: MultiSelectTrigger,
  Content: MultiSelectContent,
  Option: MultiSelectOption,
  Group: Select.Group,
  Label: Select.Label,
};

export const MultiSelectGroup = Select.Group;
export const MultiSelectLabel = Select.Label;

export { MultiSelectContent, type MultiSelectContentProps } from "./multi-select-content";
export { MultiSelectOption, type MultiSelectOptionProps } from "./multi-select-option";

// 검색·생성 props의 타입은 서브패스(`@dg-design/react/multi-select`)에서도 보여야 한다.
export type {
  MultiSelectCreate,
  MultiSelectFilter,
  MultiSelectFilterOption,
} from "./multi-select-search";
