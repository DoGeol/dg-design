import type { VariantProps } from "class-variance-authority";
import clsx from "clsx";
import * as React from "react";

import { Button } from "../button/Button";
import { Chip } from "../chip/Chip";
import { ChevronDownIcon } from "../icon/chevron-down-icon";
import { isComposing } from "../internal/is-composing";
import { useWatchList } from "../internal/list-motion";
import { mergeRefs } from "../internal/merge-refs";
import { getItems, moveFocus } from "../internal/roving-focus";
import {
  closeOnTab,
  nodeToText,
  OPTION_ROLE,
  selectTrigger,
  VALUE_ATTR,
  type OptionEntry,
  type PanelName,
} from "../internal/select-core";
import {
  CREATE_VALUE,
  normalize,
  SelectSearchInput,
  SelectSearchStatus,
  useSelectSearch,
  type SelectSearchFilter,
  type SelectSearchInputProps,
  type SelectSearchState,
} from "../internal/select-search";
import { useLatestRef } from "../internal/use-latest-ref";
import { Spinner } from "../spinner/Spinner";
import { useMultiSelectContext } from "./multi-select-context";

export type MultiSelectFilterOption = OptionEntry;
export type MultiSelectFilter = SelectSearchFilter;
export type MultiSelectCreate = (
  query: string,
) => Promise<{ value: string; label: React.ReactNode } | void>;

export type MultiSelectSearchInputProps = SelectSearchInputProps;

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

export interface MultiSelectSearchState extends SelectSearchState {
  mode: "trigger" | "content" | undefined;
  /** Enter·클릭 확정. 만들기 항목이면 생성 흐름을 탄다. */
  activate: (value: string) => void;
  /**
   * 패널 안 검색의 Enter. 이름이 같은 보이는 옵션을 고르고(true), 없으면 만들기를 탄다. 부분만 맞는 옵션은 고르지 않는다.
   * `onCreate`가 없으면 없다 — Enter는 아무 일도 하지 않는다.
   */
  commitQuery: (() => boolean) | undefined;
  showCreate: boolean;
  createNode: React.ReactNode;
  createPending: boolean;
  createErrorNode: React.ReactNode;
  /** 닫으려는데 만들지도 고르지도 않은 글자가 남았다. */
  isUnusedShown: boolean;
  /** 남은 글자를 한 번 알린다. 이미 알렸거나 남은 것이 없으면 false — 그대로 닫는다. */
  showUnused: () => boolean;
  /** onCreate가 resolve로 준 옵션 — 소비자가 목록에 넣기 전에도 칩 라벨이 나온다. */
  createdOptions: OptionEntry[];
  searchProps: MultiSelectSearchInputProps;
}

const NO_SEARCH_PROPS: MultiSelectSearchInputProps = {};

/** 검색·생성 상태 전부. */
export function useMultiSelectSearch({
  mode,
  searchValue,
  defaultSearchValue,
  onSearchChange,
  filter,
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
  const search = useSelectSearch({
    enabled: mode !== undefined,
    activeDescendant: mode === "trigger",
    searchValue,
    defaultSearchValue,
    onSearchChange,
    filter,
    options,
    contentId,
    contentRef,
    open,
    present,
  });
  const { query, clearQuery, hidden } = search;
  const queryRef = useLatestRef(query);
  const [createPending, setCreatePending] = React.useState(false);
  const [createError, setCreateError] = React.useState<{ error: unknown; name: string } | null>(null);
  const [createdOptions, setCreatedOptions] = React.useState<OptionEntry[]>([]);
  const [isUnusedShown, setIsUnusedShown] = React.useState(false);
  /** 마지막으로 옵션을 고를 때의 검색어. 지금 것과 같으면 그 글자는 찾는 데 쓴 것이다. */
  const [usedQuery, setUsedQuery] = React.useState("");

  const name = query.trim();
  const isSameName = (option: OptionEntry) => normalize(option.text) === normalize(name);
  const canCreate =
    onCreate !== undefined &&
    name !== "" &&
    !options.some((option) => !hidden.has(option.value) && isSameName(option)) &&
    // 만든 직후에는 소비자가 목록에 넣기 전이라 칩으로만 보인다 — 같은 이름을 또 만들지 않는다.
    !createdOptions.some((option) => isSelected(option.value) && isSameName(option));
  const createNode = canCreate ? createLabel?.(name) : undefined;
  // 문구가 비면(undefined·null·false·"") 만들기도 없다 — 이름 없는 항목과 버튼을 두지 않는다.
  const showCreate = Boolean(createNode);

  React.useEffect(() => {
    setCreateError(null);
    setIsUnusedShown(false);
  }, [query]);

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
      setUsedQuery(query);
      setIsUnusedShown(false);
      // 칩 옆 입력이면 바로 다음 것을 칠 수 있게 비운다. 패널 안 검색은 걸러 둔 채 여러 개를 고른다.
      if (mode === "trigger") clearQuery();
    },
    [runCreate, toggleValue, query, mode, clearQuery],
  );

  const commitQuery = () => {
    // 등록 목록에는 사라진 옵션도 남아 있어 고를 수 있는 것을 DOM에서 읽는다.
    const shown = getItems(contentRef.current, OPTION_ROLE).map((item) => item.getAttribute(VALUE_ATTR));
    const same = options.find((option) => shown.includes(option.value) && isSameName(option));
    if (name !== "" && same) {
      addValue(same.value);
      return true;
    }
    if (showCreate) void runCreate();
    return false;
  };

  const showUnused = () => {
    if (!showCreate || isUnusedShown || usedQuery === query) return false;
    setIsUnusedShown(true);
    return true;
  };

  return {
    ...search,
    mode,
    activate,
    commitQuery: onCreate && commitQuery,
    showCreate,
    createNode,
    createPending,
    createErrorNode:
      createError !== null && createErrorLabel
        ? createErrorLabel(createError.error, createError.name)
        : null,
    isUnusedShown,
    showUnused,
    createdOptions,
    searchProps,
  };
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
    const chipsRef = React.useRef<HTMLDivElement>(null);
    const { setTriggerNode } = context;
    const setChipsRef = React.useMemo(() => mergeRefs<HTMLDivElement>(setTriggerNode, chipsRef), [setTriggerNode]);
    useWatchList(chipsRef, true);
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
        ref={setChipsRef}
        data-state={context.open ? "open" : "closed"}
        data-disabled={disabled ? "" : undefined}
        className={clsx(selectTrigger({ size }), "dds-multi-select__trigger--search", className)}
        onClick={(event) => {
          onClick?.(event);
          // disabled prop만 보면 바깥 fieldset이 끈 것을 모른다.
          if (event.defaultPrevented || inputRef.current?.matches(":disabled")) return;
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
            if (isComposing(event.nativeEvent)) return;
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

/** search="content"의 검색 입력. ↓로 목록에 들어간다. */
export function MultiSelectContentSearch({ panelName }: { panelName: PanelName }) {
  const context = useMultiSelectContext("MultiSelect.Content");
  const search = context.search as MultiSelectSearchState;

  return (
    <SelectSearchInput
      search={search}
      sheet={context.sheet}
      setOpen={context.setOpen}
      panelName={panelName}
      aria-controls={context.contentId}
      className="dds-multi-select__search dds-multi-select__search--content"
      onNavigate={(event) => {
        if (event.key === "Enter" && search.commitQuery) {
          event.preventDefault();
          // 고른 옵션이 보이게 검색어는 두고, 이어 치면 바뀌게 글자를 선택해 둔다. 누르고 있는 키는 실패한 만들기를 되풀이한다.
          if (!event.repeat && search.commitQuery()) event.currentTarget.select();
          return;
        }
        if (event.key !== "ArrowDown") return;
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

/**
 * Sheet 아래 버튼. 골라도 닫히지 않으니 끝낼 버튼이 있어야 한다 — 터치 스크린리더에는 Escape가 없다.
 * 만들기만 남았으면 친 글자가 말없이 버려지지 않게 만들기 버튼이 된다. 같은 요소로 두어 바뀌어도 포커스가 남는다.
 */
export function MultiSelectSheetButton() {
  const { search, setOpen } = useMultiSelectContext("MultiSelect.Content");
  const create = search?.showCreate && search.createOnly ? search : undefined;
  return (
    <Button
      className="dds-multi-select__done"
      loading={create?.createPending}
      onClick={(event) => {
        if (create) create.activate(CREATE_VALUE);
        // 만들기를 두 번 연달아 누르면 둘째 누름은 이미 "완료"가 된 버튼에 온다.
        else if (event.detail < 2 && !search?.showUnused()) setOpen(false);
      }}
    >
      {create ? <span>{create.createNode}</span> : "완료"}
    </Button>
  );
}

/** 결과 없음, 쓰지 않은 글자, 만들기 실패 안내. */
export function MultiSelectSearchFeedback({ emptyText }: { emptyText?: React.ReactNode }) {
  const search = useMultiSelectContext("MultiSelect.Content").search as MultiSelectSearchState;
  return (
    <>
      <SelectSearchStatus className="dds-multi-select__status" empty={search.empty || search.isUnusedShown}>
        {search.isUnusedShown ? `추가하지 않은 글자가 있습니다: "${search.query.trim()}". 한 번 더 누르면 닫습니다.` : emptyText}
      </SelectSearchStatus>
      {search.createErrorNode === null ? null : (
        <span role="alert" className="dds-multi-select__create-error">
          {search.createErrorNode}
        </span>
      )}
    </>
  );
}
