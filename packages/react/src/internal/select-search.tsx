import clsx from "clsx";
import * as React from "react";

import { getItems } from "./roving-focus";
import { closeOnTab, OPTION_ROLE, VALUE_ATTR, type OptionEntry, type PanelName } from "./select-core";
import { useControllableState } from "./use-controllable-state";
import { useLatestRef } from "./use-latest-ref";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

/** Select·MultiSelect 검색이 함께 쓰는 부분. 값을 고르는 방법과 만들기(onCreate)는 각 컴포넌트가 갖는다. */

/** MultiSelect "만들기" 항목의 내부 값. 실제 옵션 값과 겹칠 수 없는 제어 문자로 시작한다. */
export const CREATE_VALUE = "\u0000dds-create";

export type SelectSearchFilter = (option: OptionEntry, query: string) => boolean;

/** 값·역할·disabled는 컴포넌트가 쥔다 — 검색어는 Root가, 끄기는 Root의 `disabled`로 준다. */
export type SelectSearchInputProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "value" | "defaultValue" | "role" | "disabled"
>;

/**
 * 필터·정확 일치 판정이 공유하는 정규화. NFKD는 한글을 낱자로 풀어,
 * 조합 중인 "기"·"김ㅊ"도 "김철수"의 앞부분으로 맞는다.
 */
export function normalize(text: string): string {
  return text.normalize("NFKD").toLowerCase().trim();
}

const defaultFilter: SelectSearchFilter = (option, query) =>
  normalize(option.text).includes(normalize(query));

const NO_HIDDEN: ReadonlySet<string> = new Set();

/** 활성 표시가 옮겨 다닐 값들. 등록 목록에는 이미 사라진 옵션도 남아 있어 실제 DOM을 읽는다. */
function candidatesIn(content: HTMLElement | null): string[] {
  return getItems(content, OPTION_ROLE).map((item) => item.getAttribute(VALUE_ATTR) ?? CREATE_VALUE);
}

function scrollToOption(id: string) {
  document.getElementById(id)?.scrollIntoView?.({ block: "nearest" });
}

export interface SelectSearchOptions {
  /** 끄면 훅 순서 때문에 부르기만 하고 아무 일도 하지 않는다. */
  enabled: boolean;
  /** 포커스를 입력에 둔 채 `aria-activedescendant`로 옵션을 가리키는지. */
  activeDescendant: boolean;
  /**
   * 주면 검색어가 바뀔 때마다 활성을 새로 고른다 — 이 함수가 준 값이 후보에 있으면 그것, 아니면 첫 후보.
   * 안 주면 남아 있는 활성을 그대로 둔다.
   */
  preferredValue?: (query: string) => string | undefined;
  searchValue?: string;
  defaultSearchValue?: string;
  onSearchChange?: (value: string) => void;
  filter?: SelectSearchFilter | null;
  options: OptionEntry[];
  contentId: string;
  contentRef: React.RefObject<HTMLElement | null>;
  open: boolean;
  present: boolean;
}

export interface SelectSearchState {
  query: string;
  setQuery: (value: string) => void;
  clearQuery: () => void;
  /** 필터에서 떨어진 값 — Option이 언마운트 대신 hidden으로 숨는다. */
  hidden: ReadonlySet<string>;
  /** 열린 목록에 보이는 항목(만들기 포함)이 하나도 없다. */
  empty: boolean;
  /** 열린 목록에 보이는 항목이 만들기뿐이다. */
  createOnly: boolean;
  /** 옵션이 붙거나 떨어졌다고 알린다 — 옵션을 감싼 컴포넌트만 다시 렌더되면 Root는 모른다. */
  optionsChanged: () => void;
  activeValue: string | undefined;
  /** 방향키 이동. 만들기 항목까지 한 바퀴 순환한다. */
  moveActive: (delta: 1 | -1) => void;
  optionId: (value: string) => string;
}

/** 검색어·필터·활성 옵션 상태. */
export function useSelectSearch({
  enabled,
  activeDescendant,
  preferredValue,
  searchValue,
  defaultSearchValue = "",
  onSearchChange,
  filter = defaultFilter,
  options,
  contentId,
  contentRef,
  open,
  present,
}: SelectSearchOptions): SelectSearchState {
  const [query, setQuery] = useControllableState({
    value: searchValue,
    defaultValue: defaultSearchValue,
    onChange: onSearchChange,
  });
  const queryRef = useLatestRef(query);
  const [activeValue, setActiveValue] = React.useState<string | undefined>(undefined);
  const [empty, setEmpty] = React.useState(false);
  const [createOnly, setCreateOnly] = React.useState(false);
  const [, optionsChanged] = React.useReducer((count: number) => count + 1, 0);

  const hidden = React.useMemo(() => {
    if (!enabled || filter === null) return NO_HIDDEN;
    const next = new Set<string>();
    for (const option of options) {
      if (!filter(option, query)) next.add(option.value);
    }
    return next;
  }, [enabled, filter, options, query]);

  const optionId = React.useCallback(
    (value: string) => `${contentId}-opt-${encodeURIComponent(value)}`,
    [contentId],
  );

  // 활성 항목은 화면의 후보를 따라간다. 사라진 항목을 가리킨 채 남으면 Enter가 엉뚱한 것을 고른다.
  // "만들기"는 검색어나 후보가 바뀌면 놓는다 — 결과가 늦게 와도 Enter가 새로 만들지 않게.
  // 그대로면 부모가 다시 렌더돼도 유지한다. 렌더마다 읽고, 값이 같으면 React가 다시 렌더하지 않는다.
  // layout effect여야 한다 — 글자 바로 뒤에 붙어 온 Enter(바코드 스캐너 등)가 이미 숨은 옵션을 고르지 않는다.
  const candidatesKeyRef = React.useRef("");
  const lastQueryRef = React.useRef(query);
  useIsomorphicLayoutEffect(() => {
    if (!enabled) return;
    const content = open ? contentRef.current : null;
    const shown = content?.querySelectorAll(`[role="${OPTION_ROLE}"]:not([hidden])`);
    setEmpty(shown?.length === 0);
    setCreateOnly(shown?.length === 1 && !shown[0]?.hasAttribute(VALUE_ATTR));
    if (!activeDescendant) return;
    const candidates = candidatesIn(content);
    const key = JSON.stringify([query, candidates]);
    const changed = key !== candidatesKeyRef.current;
    const queryChanged = query !== lastQueryRef.current;
    const restart = preferredValue !== undefined && queryChanged;
    candidatesKeyRef.current = key;
    lastQueryRef.current = query;
    // 활성은 그대로여도 검색어를 지워 목록이 늘면 화면 밖으로 밀린다.
    // 목록만 바뀐 때(이어 불러오기, 최대 개수를 채워 꺼짐)는 보던 자리를 지킨다.
    if (queryChanged && activeValue !== undefined) scrollToOption(optionId(activeValue));
    const preferred = preferredValue?.(query);
    const first = preferred !== undefined && candidates.includes(preferred) ? preferred : candidates[0];
    setActiveValue((prev) =>
      prev !== undefined && candidates.includes(prev) && !restart && !(changed && prev === CREATE_VALUE)
        ? prev
        : first,
    );
  });

  React.useEffect(() => {
    if (open && activeValue !== undefined) scrollToOption(optionId(activeValue));
  }, [open, activeValue, optionId]);

  const clearQuery = React.useCallback(() => {
    if (queryRef.current !== "") setQuery("");
  }, [queryRef, setQuery]);

  // 닫으면 검색어를 비운다 — 남으면 칩 옆에서 값처럼 보인다. 퇴장 중에 비우면 사라지는 목록이 다시 늘어난다.
  const wasPresentRef = React.useRef(present);
  React.useEffect(() => {
    if (wasPresentRef.current && !present) clearQuery();
    wasPresentRef.current = present;
  }, [present, clearQuery]);

  // 퇴장이 끝나기 전에 다시 열면 위 정리가 돌지 않는다. 글자를 쳐서 연 것이면 그 글자는 남긴다.
  const previousRef = React.useRef({ open, query });
  useIsomorphicLayoutEffect(() => {
    const previous = previousRef.current;
    previousRef.current = { open, query };
    if (open && !previous.open && present && query === previous.query) clearQuery();
  }, [open, query, present, clearQuery]);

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

  return {
    query,
    setQuery,
    clearQuery,
    hidden,
    empty,
    createOnly,
    optionsChanged,
    activeValue,
    moveActive,
    optionId,
  };
}

/** 목록의 무엇을 눌러도 검색 입력에서 포커스를 빼앗지 않는다. */
export function keepSearchFocus(event: React.MouseEvent) {
  if (!(event.target as HTMLElement).closest("input, .dds-select__done")) event.preventDefault();
}

/** Safari는 조합을 확정하는 Enter를 isComposing=false로 보내 keyCode 229까지 본다. */
export function isComposing(event: React.KeyboardEvent): boolean {
  return event.nativeEvent.isComposing || event.keyCode === 229;
}

interface SelectSearchInputAttributes extends React.InputHTMLAttributes<HTMLInputElement> {
  search: { query: string; setQuery: (value: string) => void; searchProps: SelectSearchInputProps };
  sheet: boolean;
  setOpen: (open: boolean) => void;
  /** `searchProps`가 이름을 주지 않았을 때의 이름. */
  panelName?: PanelName;
  inputRef?: React.Ref<HTMLInputElement>;
  /** 조합 중이 아닐 때의 화살표·Enter. */
  onNavigate: (event: React.KeyboardEvent<HTMLInputElement>) => void;
}

/** 패널 안 검색 입력. 목록(listbox) 위에 둬 목록만 스크롤된다. 나머지 속성은 `searchProps`를 이긴다. */
export function SelectSearchInput({
  search,
  sheet,
  setOpen,
  panelName,
  inputRef,
  onNavigate,
  className,
  ...props
}: SelectSearchInputAttributes) {
  const { searchProps } = search;
  return (
    <input
      ref={inputRef}
      type="text"
      autoComplete="off"
      {...(searchProps["aria-label"] || searchProps["aria-labelledby"] ? undefined : panelName)}
      {...searchProps}
      role="searchbox"
      data-dds-search=""
      {...props}
      className={clsx(className, searchProps.className)}
      value={search.query}
      onChange={(event) => {
        searchProps.onChange?.(event);
        search.setQuery(event.target.value);
      }}
      onKeyDown={(event) => {
        // React 이벤트는 portal 밖 조상(메뉴 등)까지 올라간다 — 타이핑이 그쪽 typeahead에 걸리지 않게 끊는다.
        // ⌘K 같은 앱의 단축키는 통과시킨다. 조합 중이면 글자 대신 "Process"가 온다. 방향키는 조합 키를 보지 않는
        // 메뉴·탭이 있어 함께 눌러도 끊는다.
        const shortcut = (event.metaKey || event.ctrlKey) && (event.key.length === 1 || event.key === "Process");
        if (event.key !== "Escape" && !shortcut) event.stopPropagation();
        searchProps.onKeyDown?.(event);
        if (event.defaultPrevented) return;
        // Sheet에서는 Tab이 아래 버튼으로 간다. 조합 중이어도 Tab은 포커스를 옮긴다 — 입력기가 가져간 키(229)만 남는다.
        if (!sheet && event.keyCode !== 229) closeOnTab(event, setOpen);
        if (!isComposing(event)) onNavigate(event);
      }}
    />
  );
}

/** 결과 없음 안내. 문구가 들어오기 전부터 있어야 스크린리더가 읽고, listbox에는 옵션만 둘 수 있어 목록 밖에 둔다. */
export function SelectSearchStatus({
  className,
  empty,
  children = "검색 결과가 없습니다.",
}: {
  className: string;
  empty: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div role="status" className={className}>
      {empty && children != null ? <div className="dds-select__empty">{children}</div> : null}
    </div>
  );
}
