import "../internal/overlay-motion.css";
import "./select.css";

import type { Placement } from "@floating-ui/dom";
import type { VariantProps } from "class-variance-authority";
import clsx from "clsx";
import * as React from "react";

import { FieldContext, markFieldControl, useFieldControl } from "../field/field-context";
import { CheckIcon } from "../icon/check-icon";
import { ChevronDownIcon } from "../icon/chevron-down-icon";
import { mergeRefs } from "../internal/merge-refs";
import {
  focusSelectedOption,
  isTypeaheadKey,
  matchOption,
  optionLabel,
  type OptionLabelProps,
  OPTION_ROLE,
  selectTrigger,
  useOptionRegistry,
  useTypeahead,
  VALUE_ATTR,
  type OptionEntry,
} from "../internal/select-core";
import { useControllableState } from "../internal/use-controllable-state";
import { SelectFormValue, useFormReset } from "../internal/select-form";
import {
  useSelectSearch,
  type SelectSearchFilter,
  type SelectSearchInputProps,
} from "../internal/select-search";
import { useOverlay } from "../internal/use-overlay";
import { useSheetPresentation, type Presentation } from "../internal/use-sheet-presentation";
import { SelectContent } from "./select-content";
import {
  SelectContext,
  SelectGroupContext,
  useSelectContext,
  type SelectContextValue,
} from "./select-context";

export interface SelectRootProps {
  /** controlled 값. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  placement?: Placement;
  /** 주면 같은 값의 hidden input을 렌더해 네이티브 폼 제출에 실린다. */
  name?: string;
  /** 트리거를 끄고 값도 폼 제출에서 뺀다. */
  disabled?: boolean;
  /** 값 없이는 폼이 제출되지 않는다. 안 주면 Field.Root의 `required`를 따른다. */
  required?: boolean;
  /** ESC로 닫히는지. */
  closeOnEscape?: boolean;
  /** 바깥 클릭으로 닫히는지. */
  closeOnOutsideClick?: boolean;
  /**
   * 목록을 띄우는 방식. 기본 `"popover"`. `"sheet"`는 하단 Sheet(모달), `"auto"`는 루트
   * `data-dds-density="mobile"`이면 Sheet다 — 밀도는 앱이 정하고 Select는 따른다.
   */
  presentation?: Presentation;
  /** `"content"`면 목록 위에 검색 입력을 둔다. 기본은 검색 없음. */
  search?: "content";
  /** 기본은 옵션 텍스트의 소문자 포함 비교(조합 중인 한글도 맞는다). `null`이면 거르지 않는다(서버 검색). */
  filter?: SelectSearchFilter | null;
  /** 검색어가 바뀔 때. 목록을 닫으면서 비울 때도 `""`로 부른다. */
  onSearchChange?: (value: string) => void;
  /** 검색 입력에 얹을 속성. 핸들러는 내부 동작보다 먼저 불리고, onKeyDown에서 preventDefault하면 내부 동작을 건너뛴다. */
  searchProps?: SelectSearchInputProps;
  children?: React.ReactNode;
}

const NO_SEARCH_PROPS: SelectSearchInputProps = {};

export function SelectRoot(props: SelectRootProps) {
  const {
    value,
    defaultValue,
    onValueChange,
    open,
    defaultOpen = false,
    onOpenChange,
    placement = "bottom-start",
    closeOnEscape = true,
    closeOnOutsideClick = true,
    presentation = "popover",
    name,
    disabled = false,
    required: requiredProp,
    search,
    filter,
    onSearchChange,
    searchProps = NO_SEARCH_PROPS,
    children,
  } = props;
  const sheet = useSheetPresentation(presentation);

  // `undefined`가 "선택 없음"이라 값이 아니라 prop 존재 여부로 controlled를 가른다.
  const controlled = "value" in props;
  const [selectedValue, setSelectedValue] = useControllableState<string | undefined>({
    value,
    controlled,
    defaultValue,
    onChange: (next) => {
      if (next !== undefined) onValueChange?.(next);
    },
  });
  // 네이티브 select처럼 이미 고른 값을 다시 고르면 알리지 않는다.
  const setValue = React.useCallback(
    (next: string | undefined) => {
      if (next !== selectedValue) setSelectedValue(next);
    },
    [selectedValue, setSelectedValue],
  );

  const { options, registerOption, labelOf } = useOptionRegistry(children, SelectOption);

  const overlay = useOverlay({
    open,
    defaultOpen,
    onOpenChange,
    placement,
    matchTriggerWidth: true,
    closeOnEscape,
    closeOnOutsideClick,
    onOpenFocus: (content) => {
      if (search) content.querySelector<HTMLElement>("[data-dds-search]")?.focus();
      else focusSelectedOption(content, (item) => item === selectedValue);
    },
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
  const searchState = useSelectSearch({
    enabled: search !== undefined,
    activeDescendant: true,
    preferredValue: (query) => (query === "" ? selectedValue : undefined),
    onSearchChange,
    filter,
    options,
    contentId,
    contentRef: overlay.contentRef,
    open: overlay.open,
    present: overlay.present,
  });
  // 검색 상태는 렌더마다 새 객체다 — 검색이 없으면 context 메모가 깨지지 않게 넣지 않는다.
  const activeSearch = search === undefined ? undefined : { ...searchState, searchProps };

  useFormReset(overlay.triggerNode, controlled ? undefined : () => setValue(defaultValue));

  const context = React.useMemo<SelectContextValue>(
    () => ({
      ...overlay,
      triggerId,
      contentId,
      disabled,
      setTriggerDisabled,
      required,
      value: selectedValue,
      setValue,
      options,
      labelOf,
      registerOption,
      typeahead,
      sheet,
      search: activeSearch,
      labelledBy: fieldCtx?.labelId,
    }),
    [
      sheet,
      activeSearch,
      fieldCtx?.labelId,
      overlay,
      triggerId,
      contentId,
      disabled,
      required,
      selectedValue,
      setValue,
      options,
      labelOf,
      registerOption,
      typeahead,
    ],
  );

  return (
    <SelectContext.Provider value={context}>
      {children}
      <SelectFormValue
        name={name}
        values={[selectedValue ?? ""]}
        disabled={disabled || triggerDisabled}
        required={required}
        focusTarget={overlay.triggerNode}
      />
    </SelectContext.Provider>
  );
}
SelectRoot.displayName = "Select.Root";

interface SelectTriggerBaseProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "value"> {
  /** 값이 없을 때 보여줄 내용. 회색으로 표시된다. */
  placeholder?: React.ReactNode;
  /**
   * `variant="chip"`일 때 필터가 기본값이 아님을 켜짐 색으로 보인다.
   * 칩 트리거는 보이는 글자("상태: 발행됨")와 별개로 `aria-label`에 필터 이름을 준다.
   */
  active?: boolean;
}

/** size 단계는 variant마다 다르다 — 필드는 입력 높이 축, 칩은 Chip 높이 축(small은 데스크톱 20). */
export type SelectTriggerProps = SelectTriggerBaseProps &
  (
    | { variant?: "field"; size?: "xsmall" | "small" | "medium" | "large" }
    | { variant: "chip"; size?: "small" | "medium" }
  );

export const SelectTrigger = React.forwardRef<HTMLButtonElement, SelectTriggerProps>(
  (
    {
      className,
      size,
      variant,
      active,
      placeholder,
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
    const context = useSelectContext("Select.Trigger");
    const field = useFieldControl({
      id,
      required: context.required,
      "aria-describedby": ariaDescribedBy,
      "aria-invalid": ariaInvalid,
    });
    const { setTriggerDisabled } = context;
    React.useEffect(() => {
      setTriggerDisabled(disabled);
      return () => setTriggerDisabled(false);
    }, [disabled, setTriggerDisabled]);
    const setRef = React.useMemo(
      () => mergeRefs(ref, context.setTriggerNode as React.Ref<HTMLButtonElement>),
      [ref, context.setTriggerNode],
    );
    const selected = context.options.find((option) => option.value === context.value);
    // 서버 검색은 고른 옵션을 목록에서 빼기도 한다 — 마지막으로 본 이름을 남긴다.
    const missing =
      context.search && context.value && !selected ? (context.labelOf(context.value) ?? context.value) : undefined;

    return (
      <button
        ref={setRef}
        type="button"
        id={id ?? context.triggerId}
        role="combobox"
        aria-haspopup="listbox"
        aria-controls={context.open ? context.contentId : undefined}
        aria-expanded={context.open}
        aria-invalid={field.invalid}
        aria-describedby={field.describedBy}
        aria-required={field.required}
        disabled={context.disabled || disabled}
        data-state={context.open ? "open" : "closed"}
        data-active={variant === "chip" && active ? "" : undefined}
        // 칩은 필드 size 축 대신 Chip 높이를 쓴다. small만 클래스로 더한다.
        className={clsx(
          variant === "chip"
            ? [selectTrigger({ size: null, variant }), size === "small" && "dds-select__trigger--size_small"]
            : selectTrigger({ size: size as VariantProps<typeof selectTrigger>["size"], variant }),
          className,
        )}
        onClick={(event) => {
          onClick?.(event);
          if (!event.defaultPrevented) context.setOpen(!context.open);
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented || context.open) return;
          // Enter·Space는 버튼의 네이티브 click이 그대로 열기만 한다 — 값은 안 바뀐다.
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            context.setOpen(true);
            return;
          }
          // 닫힌 상태의 문자 키만 값을 직접 바꾼다(네이티브 관례). Space는 열기 쪽이다.
          if (!isTypeaheadKey(event) || event.key === " ") return;
          // 검색이 있으면 열기만 한다. 막지 않으면 이 글자가 방금 포커스를 받은 검색 입력에 들어간다.
          if (context.search) {
            event.preventDefault();
            context.setOpen(true);
            return;
          }
          const match = matchOption(
            context.options,
            context.typeahead.push(event.key),
            context.value,
          );
          if (match) {
            event.preventDefault();
            context.setValue(match.value);
          }
        }}
        {...props}
      >
        <span className="dds-select__value" data-placeholder={selected || missing ? undefined : ""}>
          {children ?? selected?.label ?? missing ?? placeholder}
        </span>
        <ChevronDownIcon size={16} className="dds-select__caret" />
      </button>
    );
  },
);
SelectTrigger.displayName = "Select.Trigger";
markFieldControl(SelectTrigger);

export interface SelectOptionProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "value">,
    OptionLabelProps {
  /** `""`는 "없음"·"전체"처럼 비어 있음을 고르는 옵션이다. `required`는 채우지 못한다. */
  value: string;
}

export const SelectOption = React.forwardRef<HTMLButtonElement, SelectOptionProps>(
  ({ className, value, label, textValue, children, onClick, ...props }, ref) => {
    const context = useSelectContext("Select.Option");
    const selected = context.value === value;
    const { registerOption, search } = context;
    const disabled = (props as { disabled?: boolean }).disabled === true;
    React.useEffect(
      () => registerOption({ value, ...optionLabel({ label, textValue, children }), disabled }),
      [registerOption, value, label, textValue, children, disabled],
    );
    const optionsChanged = search?.optionsChanged;
    React.useEffect(() => {
      optionsChanged?.();
      return optionsChanged;
    }, [optionsChanged, value, disabled]);

    return (
      <button
        ref={ref}
        type="button"
        role={OPTION_ROLE}
        aria-selected={selected}
        tabIndex={-1}
        {...{ [VALUE_ATTR]: value }}
        className={clsx("dds-select__option", className)}
        onClick={(event) => {
          onClick?.(event);
          if (event.defaultPrevented) return;
          context.setValue(value);
          context.setOpen(false);
        }}
        {...props}
        // 입력의 aria-activedescendant가 가리키므로 id는 소비자 것보다 우선한다.
        {...(search && {
          id: search.optionId(value),
          hidden: props.hidden || search.hidden.has(value),
          "data-active": search.activeValue === value ? "" : undefined,
        })}
      >
        <CheckIcon size={16} className="dds-select__check" />
        <span className="dds-select__option-label">{children}</span>
      </button>
    );
  },
);
SelectOption.displayName = "Select.Option";

export interface SelectGroupProps extends React.HTMLAttributes<HTMLDivElement> {}

export const SelectGroup = React.forwardRef<HTMLDivElement, SelectGroupProps>(
  ({ className, children, ...props }, ref) => {
    const labelId = React.useId();
    return (
      <SelectGroupContext.Provider value={labelId}>
        <div
          ref={ref}
          role="group"
          aria-labelledby={labelId}
          className={clsx("dds-select__group", className)}
          {...props}
        >
          {children}
        </div>
      </SelectGroupContext.Provider>
    );
  },
);
SelectGroup.displayName = "Select.Group";

export interface SelectLabelProps extends React.HTMLAttributes<HTMLDivElement> {}

export const SelectLabel = React.forwardRef<HTMLDivElement, SelectLabelProps>(
  ({ className, id, ...props }, ref) => {
    const groupLabelId = React.useContext(SelectGroupContext);
    return (
      <div
        ref={ref}
        id={id ?? groupLabelId}
        className={clsx("dds-select__label", className)}
        {...props}
      />
    );
  },
);
SelectLabel.displayName = "Select.Label";

export { SelectContent, type SelectContentProps } from "./select-content";

/**
 * compound: Select.Root/Trigger/Content/Option/Group/Label.
 * 오버레이 배선·roving·옵션 수집·열린 상태 키보드는 `internal/`(use-overlay·select-core)에 있고,
 * 여기 남는 것은 단일 값 상태·닫힌 상태 typeahead·트리거 외관이다.
 */
export const Select = {
  Root: SelectRoot,
  Trigger: SelectTrigger,
  Content: SelectContent,
  Option: SelectOption,
  Group: SelectGroup,
  Label: SelectLabel,
};
