import type { VariantProps } from "class-variance-authority";
import clsx from "clsx";
import * as React from "react";

import { Chip } from "../chip/Chip";
import { ChevronDownIcon } from "../icon/chevron-down-icon";
import { mergeRefs } from "../internal/merge-refs";
import { getItems, moveFocus } from "../internal/roving-focus";
import {
  closeOnTab,
  nodeToText,
  OPTION_ROLE,
  selectTrigger,
  VALUE_ATTR,
  type OptionEntry,
} from "../internal/select-core";
import { useControllableState } from "../internal/use-controllable-state";
import { useLatestRef } from "../internal/use-latest-ref";
import { Spinner } from "../spinner/Spinner";
import { useMultiSelectContext } from "./multi-select-context";

/** 목록 맨 아래 "만들기" 항목의 내부 값. 실제 옵션 값과 겹칠 수 없는 제어 문자로 시작한다. */
export const CREATE_VALUE = "\u0000dds-create";

export type MultiSelectFilterOption = OptionEntry;
export type MultiSelectFilter = (option: MultiSelectFilterOption, query: string) => boolean;
export type MultiSelectCreate = (
  query: string,
) => Promise<{ value: string; label: React.ReactNode } | void>;

/** 값·역할·disabled는 컴포넌트가 쥔다 — 검색어는 `searchValue`, 끄기는 Root의 `disabled`로 준다. */
export type MultiSelectSearchInputProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "value" | "defaultValue" | "role" | "disabled"
>;

/** 기본 필터·정확 일치 판정이 공유하는 정규화 — 소비자의 태그 이름 규칙과 같은 NFKC 소문자. */
function normalize(text: string): string {
  return text.normalize("NFKC").toLowerCase().trim();
}

export const defaultFilter: MultiSelectFilter = (option, query) =>
  normalize(option.text).includes(normalize(query));

const NO_HIDDEN: ReadonlySet<string> = new Set();

export interface MultiSelectSearchOptions {
  /** 없으면 검색을 쓰지 않는다. 훅 순서 때문에 부르기만 하고 아무 일도 하지 않는다. */
  mode: "trigger" | "content" | undefined;
  searchValue?: string;
  defaultSearchValue?: string;
  onSearchChange?: (value: string) => void;
  filter?: MultiSelectFilter | null;
  onCreate?: MultiSelectCreate;
  createLabel?: (query: string) => React.ReactNode;
  createErrorLabel?: (error: unknown, query: string) => React.ReactNode;
  searchProps?: MultiSelectSearchInputProps;
  options: OptionEntry[];
  contentId: string;
  contentRef: React.RefObject<HTMLElement | null>;
  open: boolean;
  present: boolean;
  isSelected: (value: string) => boolean;
  /** 이미 있으면 그대로 두고 없으면 뒤에 붙인다 — 생성 결과는 토글이 아니다. */
  addValue: (value: string) => void;
  toggleValue: (value: string) => void;
}

export interface MultiSelectSearchState {
  mode: "trigger" | "content" | undefined;
  query: string;
  setQuery: (value: string) => void;
  clearQuery: () => void;
  /** 필터에서 떨어진 값 — Option이 언마운트 대신 hidden으로 숨는다. */
  hidden: ReadonlySet<string>;
  /** 열린 목록에 보이는 항목(만들기 포함)이 하나도 없다. */
  empty: boolean;
  /** 옵션이 붙거나 떨어졌다고 알린다 — 옵션을 감싼 컴포넌트만 다시 렌더되면 Root는 모른다. */
  optionsChanged: () => void;
  activeValue: string | undefined;
  /** 방향키 이동. 만들기 항목까지 한 바퀴 순환한다. */
  moveActive: (delta: 1 | -1) => void;
  /** Enter·클릭 확정. 만들기 항목이면 생성 흐름을 탄다. */
  activate: (value: string) => void;
  optionId: (value: string) => string;
  showCreate: boolean;
  createNode: React.ReactNode;
  createPending: boolean;
  createErrorNode: React.ReactNode;
  /** onCreate가 resolve로 준 옵션 — 소비자가 목록에 넣기 전에도 칩 라벨이 나온다. */
  createdOptions: OptionEntry[];
  searchProps: MultiSelectSearchInputProps;
}

const NO_SEARCH_PROPS: MultiSelectSearchInputProps = {};

/** 활성 표시가 옮겨 다닐 값들. 등록 목록에는 이미 사라진 옵션도 남아 있어 실제 DOM을 읽는다. */
function candidatesIn(content: HTMLElement | null): string[] {
  return getItems(content, OPTION_ROLE).map((item) => item.getAttribute(VALUE_ATTR) ?? CREATE_VALUE);
}

/** 검색·생성 상태 전부. */
export function useMultiSelectSearch({
  mode,
  searchValue,
  defaultSearchValue = "",
  onSearchChange,
  filter = defaultFilter,
  onCreate,
  createLabel,
  createErrorLabel,
  searchProps = NO_SEARCH_PROPS,
  options,
  contentId,
  contentRef,
  open,
  present,
  isSelected,
  addValue,
  toggleValue,
}: MultiSelectSearchOptions): MultiSelectSearchState {
  const [query, setQuery] = useControllableState({
    value: searchValue,
    defaultValue: defaultSearchValue,
    onChange: onSearchChange,
  });
  const queryRef = useLatestRef(query);
  const [activeValue, setActiveValue] = React.useState<string | undefined>(undefined);
  const [empty, setEmpty] = React.useState(false);
  const [, optionsChanged] = React.useReducer((count: number) => count + 1, 0);
  const [createPending, setCreatePending] = React.useState(false);
  const [createError, setCreateError] = React.useState<{ error: unknown; name: string } | null>(null);
  const [createdOptions, setCreatedOptions] = React.useState<OptionEntry[]>([]);

  const hidden = React.useMemo(() => {
    if (mode === undefined || filter === null) return NO_HIDDEN;
    const next = new Set<string>();
    for (const option of options) {
      if (!filter(option, query)) next.add(option.value);
    }
    return next;
  }, [mode, filter, options, query]);

  const name = query.trim();
  const isSameName = (option: OptionEntry) => normalize(option.text) === normalize(name);
  const showCreate =
    onCreate !== undefined &&
    createLabel !== undefined &&
    name !== "" &&
    !options.some((option) => !hidden.has(option.value) && isSameName(option)) &&
    // 만든 직후에는 소비자가 목록에 넣기 전이라 칩으로만 보인다 — 같은 이름을 또 만들지 않는다.
    !createdOptions.some((option) => isSelected(option.value) && isSameName(option));

  // 활성 항목은 화면의 후보를 따라간다. 사라진 항목을 가리킨 채 남으면 Enter가 엉뚱한 것을 고른다.
  // "만들기"는 검색어나 후보가 바뀌면 놓는다 — 결과가 늦게 와도 Enter가 새로 만들지 않게.
  // 그대로면 부모가 다시 렌더돼도 유지한다. 렌더마다 읽고, 값이 같으면 React가 다시 렌더하지 않는다.
  const candidatesKeyRef = React.useRef("");
  React.useEffect(() => {
    if (mode === undefined) return;
    const content = open ? contentRef.current : null;
    setEmpty(content !== null && !content.querySelector(`[role="${OPTION_ROLE}"]:not([hidden])`));
    if (mode !== "trigger") return;
    const candidates = candidatesIn(content);
    const key = JSON.stringify([query, candidates]);
    const changed = key !== candidatesKeyRef.current;
    candidatesKeyRef.current = key;
    setActiveValue((prev) =>
      prev !== undefined && candidates.includes(prev) && !(changed && prev === CREATE_VALUE)
        ? prev
        : candidates[0],
    );
  });

  React.useEffect(() => setCreateError(null), [query]);

  const clearQuery = React.useCallback(() => {
    if (queryRef.current !== "") setQuery("");
  }, [queryRef, setQuery]);

  // 닫으면 검색어를 비운다 — 남으면 칩 옆에서 값처럼 보인다. 퇴장 중에 비우면 사라지는 목록이 다시 늘어난다.
  const wasPresentRef = React.useRef(present);
  React.useEffect(() => {
    if (wasPresentRef.current && !present) clearQuery();
    wasPresentRef.current = present;
  }, [present, clearQuery]);

  const optionId = React.useCallback(
    (value: string) => `${contentId}-opt-${encodeURIComponent(value)}`,
    [contentId],
  );

  React.useEffect(() => {
    if (!open || activeValue === undefined) return;
    document.getElementById(optionId(activeValue))?.scrollIntoView?.({ block: "nearest" });
  }, [open, activeValue, optionId]);

  const moveActive = React.useCallback(
    (delta: 1 | -1) => {
      const list = candidatesIn(contentRef.current);
      if (list.length === 0) return;
      setActiveValue((current) => {
        const index = current === undefined ? -1 : list.indexOf(current);
        if (index === -1) return delta === 1 ? list[0] : list[list.length - 1];
        return list[(index + delta + list.length) % list.length];
      });
    },
    [contentRef],
  );

  const runCreate = React.useCallback(async () => {
    if (!onCreate || createPending) return;
    setCreatePending(true);
    setCreateError(null);
    try {
      const created = await onCreate(name);
      // void면 아무것도 하지 않는다 — 소비자가 옵션 목록만 갱신하는 흐름.
      if (created) {
        setCreatedOptions((prev) =>
          prev.some((entry) => entry.value === created.value)
            ? prev
            : [
                ...prev,
                {
                  value: created.value,
                  label: created.label,
                  text: nodeToText(created.label),
                  disabled: false,
                },
              ],
        );
        addValue(created.value);
        // 기다리는 동안 이어서 친 글자는 다음 항목이다.
        if (queryRef.current === query) clearQuery();
      }
    } catch (error) {
      setCreateError({ error, name });
    } finally {
      setCreatePending(false);
    }
  }, [onCreate, createPending, query, name, queryRef, addValue, clearQuery]);

  const activate = React.useCallback(
    (value: string) => {
      if (value === CREATE_VALUE) {
        void runCreate();
        return;
      }
      toggleValue(value);
      // 칩 옆 입력이면 바로 다음 것을 칠 수 있게 비운다. 패널 안 검색은 걸러 둔 채 여러 개를 고른다.
      if (mode === "trigger") clearQuery();
    },
    [runCreate, toggleValue, mode, clearQuery],
  );

  return {
    mode,
    query,
    setQuery,
    clearQuery,
    hidden,
    empty,
    optionsChanged,
    activeValue,
    moveActive,
    activate,
    optionId,
    showCreate,
    createNode: showCreate && createLabel ? createLabel(name) : null,
    createPending,
    createErrorNode:
      createError !== null && createErrorLabel
        ? createErrorLabel(createError.error, createError.name)
        : null,
    createdOptions,
    searchProps,
  };
}

/** Safari는 조합을 확정하는 Enter를 isComposing=false로 보내 keyCode 229까지 본다. */
function isComposing(event: React.KeyboardEvent): boolean {
  return event.nativeEvent.isComposing || event.keyCode === 229;
}

export function MultiSelectCaret() {
  return <ChevronDownIcon size={16} className="dds-select__caret" />;
}

export interface MultiSelectSearchTriggerProps
  extends Omit<React.ButtonHTMLAttributes<HTMLElement>, "value">,
    Pick<VariantProps<typeof selectTrigger>, "size"> {
  placeholder?: React.ReactNode;
  /** 칩 제거 버튼의 접근 이름. 기본은 라벨 텍스트 — 문구는 소비자 소유다. */
  formatRemoveLabel?: (option: { value: string; label: React.ReactNode }) => string;
}

/**
 * search="trigger"의 트리거. 역할이 button에서 combobox 입력을 품은 컨테이너로 바뀐다.
 * DOM 포커스는 입력에 머물고 활성 옵션은 aria-activedescendant로만 가리킨다 —
 * 입력을 떠나면 타이핑이 끊기기 때문이다.
 * ref·id·aria-*와 키보드 핸들러는 combobox인 입력에, 나머지(class·style·포인터 핸들러)는 컨테이너에 붙는다.
 */
export const MultiSelectSearchTrigger = React.forwardRef<HTMLElement, MultiSelectSearchTriggerProps>(
  (
    {
      className,
      size,
      placeholder,
      formatRemoveLabel,
      disabled,
      id,
      tabIndex,
      autoFocus,
      onClick,
      onKeyDown,
      ...props
    },
    ref,
  ) => {
    const context = useMultiSelectContext("MultiSelect.Trigger");
    const search = context.search as MultiSelectSearchState;
    const { searchProps } = search;
    const inputRef = React.useRef<HTMLInputElement | null>(null);
    const setInputRef = React.useMemo(
      () => mergeRefs(ref as React.Ref<HTMLInputElement>, inputRef),
      [ref],
    );
    const { labelOf } = context;
    const removeLabel =
      formatRemoveLabel ?? ((option) => nodeToText(option.label) || option.value);

    const ariaProps: Record<string, unknown> = {};
    const containerProps: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(props)) {
      (key.startsWith("aria-") ? ariaProps : containerProps)[key] = value;
    }

    return (
      <div
        ref={context.setTriggerNode}
        data-state={context.open ? "open" : "closed"}
        data-disabled={disabled ? "" : undefined}
        className={clsx(selectTrigger({ size }), "dds-multi-select__trigger--search", className)}
        onClick={(event) => {
          onClick?.(event);
          if (event.defaultPrevented || disabled) return;
          const target = event.target as HTMLElement;
          if (target.closest("button")) return;
          // 입력은 열기만 하고 빈 자리만 토글이다 — 입력을 누를 때 닫히면 타이핑이 안 된다.
          if (target !== inputRef.current) context.setOpen(!context.open);
          else if (!context.open) context.setOpen(true);
          inputRef.current?.focus();
        }}
        {...containerProps}
      >
        {context.value.map((value) => (
          <Chip
            key={value}
            size={size === "xsmall" ? "small" : undefined}
            disabled={disabled}
            removeLabel={removeLabel({ value, label: labelOf(value) })}
            onRemove={() => {
              // 다음·이전 칩이 없으면 Chip이 초점을 두지 않는다 — 검색 입력으로 돌려 타이핑을 잇는다.
              if (context.value.length === 1) inputRef.current?.focus();
              context.toggleValue(value);
            }}
          >
            {labelOf(value)}
          </Chip>
        ))}
        <input
          type="text"
          autoComplete="off"
          tabIndex={tabIndex}
          autoFocus={autoFocus}
          placeholder={context.value.length === 0 ? nodeToText(placeholder) : undefined}
          {...ariaProps}
          {...searchProps}
          ref={setInputRef}
          id={id}
          role="combobox"
          aria-expanded={context.open}
          aria-controls={context.open ? context.contentId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={
            context.open && search.activeValue !== undefined
              ? search.optionId(search.activeValue)
              : undefined
          }
          // Trigger가 Field·searchProps 것과 합쳐 준 값이라 searchProps 뒤에 둔다.
          aria-describedby={props["aria-describedby"]}
          aria-invalid={props["aria-invalid"]}
          disabled={disabled}
          className={clsx("dds-multi-select__search", searchProps.className)}
          value={search.query}
          onChange={(event) => {
            searchProps.onChange?.(event);
            search.setQuery(event.target.value);
            if (!context.open) context.setOpen(true);
          }}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            searchProps.onKeyDown?.(event);
            if (event.defaultPrevented) return;
            // 조합 중이어도 Tab은 포커스를 옮긴다. 입력기가 가져간 키(229)만 포커스가 남는다.
            if (context.open && event.keyCode !== 229) closeOnTab(event, context.setOpen);
            if (isComposing(event)) return;
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              if (!context.open) context.setOpen(true);
              else search.moveActive(event.key === "ArrowDown" ? 1 : -1);
              return;
            }
            // 열려 있으면 고를 것이 없어도 막는다 — 결과를 기다리는 Enter가 바깥 폼을 제출한다.
            if (event.key === "Enter" && context.open) {
              event.preventDefault();
              if (search.activeValue !== undefined) search.activate(search.activeValue);
              return;
            }
            // 빈 입력의 Backspace는 마지막 칩을 뗀다 — 네이티브 태그 입력의 관례.
            if (event.key === "Backspace" && search.query === "" && context.value.length > 0) {
              event.preventDefault();
              context.toggleValue(context.value[context.value.length - 1] as string);
            }
          }}
        />
        <MultiSelectCaret />
      </div>
    );
  },
);
MultiSelectSearchTrigger.displayName = "MultiSelect.Trigger";

/** search="content"의 검색 입력. 목록(listbox) 위에 자동 렌더돼 목록만 스크롤된다. */
export function MultiSelectContentSearch() {
  const context = useMultiSelectContext("MultiSelect.Content");
  const search = context.search as MultiSelectSearchState;
  const { searchProps } = search;

  return (
    <input
      type="text"
      autoComplete="off"
      {...searchProps}
      role="searchbox"
      data-dds-search=""
      aria-controls={context.contentId}
      className={clsx(
        "dds-multi-select__search dds-multi-select__search--content",
        searchProps.className,
      )}
      value={search.query}
      onChange={(event) => {
        searchProps.onChange?.(event);
        search.setQuery(event.target.value);
      }}
      onKeyDown={(event) => {
        // React 이벤트는 portal 밖 조상(메뉴 등)까지 올라간다 — 타이핑이 그쪽 typeahead에 걸리지 않게 끊는다.
        if (event.key !== "Escape") event.stopPropagation();
        searchProps.onKeyDown?.(event);
        if (event.defaultPrevented) return;
        // Sheet에서는 Tab이 "완료" 버튼으로 간다. 조합 중 Tab은 트리거 검색과 같다.
        if (!context.sheet && event.keyCode !== 229) closeOnTab(event, context.setOpen);
        if (isComposing(event) || event.key !== "ArrowDown") return;
        event.preventDefault();
        moveFocus(context.contentRef.current, OPTION_ROLE, "ArrowDown");
      }}
    />
  );
}

/** 목록 맨 아래 "만들기" 항목. 보류 중에는 이 항목만 aria-disabled가 되고 입력·다른 옵션은 그대로 동작한다. */
export function MultiSelectCreateItem() {
  const context = useMultiSelectContext("MultiSelect.Content");
  const search = context.search as MultiSelectSearchState;
  const active = search.mode === "trigger" && search.activeValue === CREATE_VALUE;
  const ref = React.useRef<HTMLButtonElement | null>(null);
  const { contentRef } = context;

  // 만들고 나면 이 항목이 사라진다. DOM에서 빠지기 전에 도는 layout cleanup에서 포커스를 검색 입력으로 옮긴다.
  React.useLayoutEffect(() => {
    const button = ref.current;
    return () => {
      if (button !== document.activeElement) return;
      contentRef.current?.querySelector<HTMLElement>("[data-dds-search]")?.focus();
    };
  }, [contentRef]);

  return (
    <button
      ref={ref}
      type="button"
      role={OPTION_ROLE}
      id={search.optionId(CREATE_VALUE)}
      data-create=""
      data-active={active ? "" : undefined}
      aria-selected={false}
      aria-disabled={search.createPending || undefined}
      tabIndex={-1}
      className="dds-select__option dds-multi-select__option--create"
      onClick={() => {
        if (!search.createPending) search.activate(CREATE_VALUE);
      }}
    >
      <span className="dds-select__option-label">{search.createNode}</span>
      {search.createPending ? <Spinner size="small" /> : null}
    </button>
  );
}

/** 결과 없음과 만들기 실패 안내. listbox에는 옵션만 둘 수 있어 목록 아래에 둔다. */
export function MultiSelectSearchFeedback({ emptyText }: { emptyText: React.ReactNode }) {
  const search = useMultiSelectContext("MultiSelect.Content").search as MultiSelectSearchState;
  return (
    <>
      {/* 문구가 들어오기 전부터 있어야 스크린리더가 읽는다. */}
      <div role="status" className="dds-multi-select__status">
        {search.empty && emptyText != null ? <div className="dds-select__empty">{emptyText}</div> : null}
      </div>
      {search.createErrorNode === null ? null : (
        <span role="alert" className="dds-multi-select__create-error">
          {search.createErrorNode}
        </span>
      )}
    </>
  );
}
