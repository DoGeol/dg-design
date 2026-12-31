import { cva } from "class-variance-authority";
import * as React from "react";
import { flushSync } from "react-dom";

import { focusItem, getItems, moveFocus } from "./roving-focus";

/** 옵션 이름은 그리기 전에 알아야 트리거가 비었다가 채워지지 않는다. */
export const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

/**
 * 옵션 목록 오버레이(Select·MultiSelect)가 값 타입과 무관하게 공유하는 부분.
 * 값이 하나냐 배열이냐로 갈리는 것(setValue·트리거 라벨·닫힌 상태 typeahead)은
 * 각 컴포넌트가 자기 폴더에 갖는다.
 */

export interface PanelName {
  "aria-label"?: string;
  "aria-labelledby"?: string;
}

/**
 * 목록·검색 입력·Sheet의 이름. 트리거의 이름과 같다.
 * 트리거를 `aria-labelledby`로 가리키면 브라우저는 combobox의 이름이 아니라 고른 값을 읽는다. 그래서 트리거에 이름을 준 것을 직접 쓰고,
 * 아무것도 없을 때만 트리거를 가리킨다.
 */
export function panelName(trigger: HTMLElement | null, fieldLabelId: string | undefined, triggerId: string): PanelName {
  const labelledBy = trigger?.getAttribute("aria-labelledby");
  if (labelledBy) return { "aria-labelledby": labelledBy };
  const label = trigger?.getAttribute("aria-label");
  return label ? { "aria-label": label } : { "aria-labelledby": fieldLabelId ?? triggerId };
}

/** Select·MultiSelect 트리거 클래스. size 단계는 select.css 한 곳이 그린다. */
export const selectTrigger = cva("dds-select__trigger", {
  variants: {
    size: {
      xsmall: "dds-select__trigger--size_xsmall",
      small: "dds-select__trigger--size_small",
      medium: "dds-select__trigger--size_medium",
      large: "dds-select__trigger--size_large",
    },
    variant: {
      field: "",
      chip: "dds-select__trigger--variant_chip",
    },
  },
  defaultVariants: { size: "medium", variant: "field" },
});

/** 옵션의 ARIA role. roving 조회 셀렉터의 기준이기도 하다. */
export const OPTION_ROLE = "option";
/** 옵션 DOM에서 값을 되읽는 통로 — roving은 DOM 조회라 등록 배열이 없다. */
export const VALUE_ATTR = "data-dds-value";

export interface OptionEntry {
  value: string;
  /** 트리거에 그대로 다시 그릴 표시 내용. */
  label: React.ReactNode;
  /** typeahead 매칭용 평문. */
  text: string;
  disabled: boolean;
}

/** Option의 표시·검색 분리 prop. Select·MultiSelect Option이 같은 계약을 쓴다. */
export interface OptionLabelProps {
  /** 닫힌 트리거(MultiSelect는 칩)에 보일 표시. 없으면 children. children은 열린 목록의 행 표현이다. */
  label?: React.ReactNode;
  /** 검색 필터·typeahead가 맞출 평문. 없으면 label(또는 children)의 텍스트. */
  textValue?: string;
}

/** 등록·스캔이 같은 규칙으로 표시와 평문을 뽑는다. */
export function optionLabel({
  label,
  textValue,
  children,
}: OptionLabelProps & { children?: React.ReactNode }): Pick<OptionEntry, "label" | "text"> {
  const shown = label ?? children;
  return { label: shown, text: textValue ?? nodeToText(shown) };
}

export function nodeToText(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeToText).join("");
  if (React.isValidElement(node)) {
    return nodeToText((node.props as { children?: React.ReactNode }).children);
  }
  return "";
}

/** 서버 컴포넌트가 넘긴 엘리먼트는 타입이 lazy 래퍼라 `===`로 알아볼 수 없다. */
function isLazy(type: unknown): boolean {
  return (type as { $$typeof?: symbol } | null)?.$$typeof === Symbol.for("react.lazy");
}

/**
 * Root의 children 트리를 훑어 value → 라벨 표를 만든다.
 *
 * 마운트된 DOM이 아니라 엘리먼트 트리를 읽는 이유: Content는 열렸을 때만 마운트되므로
 * 닫힌 상태·SSR 첫 렌더에서는 옵션이 DOM에 없다. 그때도 트리거에 선택 라벨이 나와야 하고
 * 닫힌 상태 typeahead도 목록을 알아야 한다.
 *
 * 한계: 옵션을 사용자 컴포넌트로 감싸면(`<MyOption/>`이 내부에서 Select.Option을 렌더)
 * 여기서 보이지 않는다. 그 구멍은 Option의 마운트 등록(registerOption)이 메운다. 고른 값의 이름을
 * 모르면 Content가 닫힌 채로 옵션을 한 번 그려(OptionProbe) 등록시킨다.
 */
export function collectOptions(
  children: React.ReactNode,
  optionType: React.ElementType,
): OptionEntry[] {
  const entries: OptionEntry[] = [];

  const walk = (node: React.ReactNode): void => {
    React.Children.forEach(node, (child) => {
      if (!React.isValidElement(child)) return;
      const props = child.props as OptionLabelProps & {
        value?: string;
        disabled?: boolean;
        children?: React.ReactNode;
      };
      // lazy는 안을 볼 수 없으니 문자열 value와 표시 내용이 있으면 옵션으로 본다.
      const isOption =
        child.type === optionType || (isLazy(child.type) && (props.label ?? props.children) != null);
      if (isOption && typeof props.value === "string") {
        entries.push({ value: props.value, ...optionLabel(props), disabled: props.disabled === true });
        return;
      }
      walk(props.children);
    });
  };

  walk(children);
  return entries;
}

const CHOSEONG = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";

/** 한글 음절을 초성으로 바꾼다. 버튼에는 IME 조합이 없어 한글 키가 낱자로 온다. */
function toChoseong(text: string): string {
  return text.replace(/[가-힣]/g, (char) => CHOSEONG.charAt(Math.floor((char.charCodeAt(0) - 0xac00) / 588)));
}

/**
 * typeahead 버퍼로 다음 옵션을 고른다.
 *
 * 버퍼가 한 글자(또는 같은 글자 연타 "aa")면 그 한 글자로 현재 항목 다음부터 찾아 순환하고,
 * 이어 치는 중이면 현재 항목부터 찾아 이미 맞은 항목이 계속 유지된다(네이티브·APG 관례).
 */
export function matchOption(
  options: OptionEntry[],
  buffer: string,
  currentValue: string | undefined,
): OptionEntry | undefined {
  if (options.length === 0 || buffer === "") return undefined;

  const lowered = buffer.toLowerCase();
  const repeated = [...lowered].every((char) => char === lowered[0]);
  const query = repeated ? (lowered[0] as string) : lowered;
  const currentIndex = options.findIndex((option) => option.value === currentValue);
  const start = repeated ? currentIndex + 1 : Math.max(currentIndex, 0);

  for (let step = 0; step < options.length; step += 1) {
    const option = options[(start + step) % options.length];
    if (!option || option.disabled) continue;
    const text = option.text.toLowerCase();
    if (text.startsWith(query) || toChoseong(text).startsWith(query)) return option;
  }
  return undefined;
}

/** 마지막 입력 뒤 이만큼 지나면 버퍼를 비운다 — 네이티브 select와 같은 관례. */
const RESET_MS = 1000;

export interface Typeahead {
  /** 문자 하나를 밀어 넣고 누적 버퍼를 돌려준다. */
  push: (char: string) => string;
  /** 이어 치는 중인지 — Space를 열기로 볼지 문자로 볼지 가른다. */
  hasBuffer: () => boolean;
}

export function useTypeahead(): Typeahead {
  const buffer = React.useRef("");
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  React.useEffect(() => () => clearTimeout(timer.current), []);

  return React.useMemo(
    () => ({
      push(char) {
        clearTimeout(timer.current);
        buffer.current += char;
        timer.current = setTimeout(() => {
          buffer.current = "";
        }, RESET_MS);
        return buffer.current;
      },
      hasBuffer: () => buffer.current !== "",
    }),
    [],
  );
}

/** 문자 키인지. 조합 키가 눌린 상태는 단축키이므로 typeahead가 아니다. */
export function isTypeaheadKey(event: React.KeyboardEvent): boolean {
  return event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey;
}

/**
 * 열릴 때 선택된 옵션(없으면 첫 옵션)에 포커스한다 — 네이티브 select와 같은 자리.
 * 옵션이 아직 없으면 listbox가 받아, 나중에 도착해도 화살표·typeahead가 이어진다.
 */
export function focusSelectedOption(
  content: HTMLElement,
  isSelected: (value: string) => boolean,
): void {
  const items = getItems(content, OPTION_ROLE);
  if (items.length === 0) {
    // Sheet 표시에서는 content가 dialog라 키보드를 듣는 listbox를 찾아 들어간다.
    (content.querySelector<HTMLElement>('[role="listbox"]') ?? content).focus();
    return;
  }
  const index = items.findIndex((item) => isSelected(item.getAttribute(VALUE_ATTR) ?? ""));
  focusItem(items, Math.max(index, 0));
}

/**
 * Tab이면 목록을 닫는다. 기본 동작은 막지 않는다 — 동기로 닫으면 useOverlay가 트리거로 포커스를
 * 돌려놓고, 브라우저가 거기서부터 다음(Shift는 이전) 요소로 옮긴다.
 */
export function closeOnTab(event: React.KeyboardEvent, setOpen: (next: boolean) => void): void {
  if (event.key === "Tab") flushSync(() => setOpen(false));
}

/**
 * 열린 패널의 키보드 분기 — 화살표·Home·End roving과 typeahead 포커스 이동.
 * 값을 건드리지 않아 단일/다중 선택이 그대로 공유한다.
 * 키를 소비했으면 true를 돌려준다(preventDefault는 호출자 몫).
 */
export function handleOpenKeyDown(
  event: React.KeyboardEvent,
  content: HTMLElement | null | undefined,
  options: OptionEntry[],
  typeahead: Typeahead,
): boolean {
  if (moveFocus(content, OPTION_ROLE, event.key)) return true;
  // 열린 상태의 typeahead는 포커스만 옮긴다 — 값은 Enter·클릭으로 확정한다.
  // Space는 이어 치는 중일 때만 문자다(그 외에는 포커스된 옵션을 고른다).
  if (!isTypeaheadKey(event)) return false;
  if (event.key === " " && !typeahead.hasBuffer()) return false;

  const items = getItems(content, OPTION_ROLE);
  const focused = items.find((item) => item === document.activeElement);
  // 검색 필터로 숨은([hidden]) 옵션에 맞으면 포커스할 곳이 없다 — 보이는 항목으로 좁힌다.
  const shown = new Set(items.map((item) => item.getAttribute(VALUE_ATTR)));
  const match = matchOption(
    options.filter((option) => shown.has(option.value)),
    typeahead.push(event.key),
    focused?.getAttribute(VALUE_ATTR) ?? undefined,
  );
  if (!match) return false;

  focusItem(
    items,
    items.findIndex((item) => item.getAttribute(VALUE_ATTR) === match.value),
  );
  return true;
}

/**
 * children 트리 스캔 + 마운트 등록을 합친 옵션 목록.
 *
 * 스캔만으로는 사용자 컴포넌트로 감싼 옵션을 못 본다(`<MyOptions />`의 children은
 * 렌더 전이라 비어 있다) — 마운트 등록분이 그 구멍을 메운다. 등록은 언마운트 때
 * 지우지 않는다: 옵션은 패널이 닫히면 unmount되는데 그때 지우면 선택 직후 트리거
 * 라벨과 닫힌 상태 typeahead 후보가 함께 사라진다.
 *
 * 다만 무한정 남겨두면 소비자가 목록에서 뺀 값이 계속 선택 후보로 남는다(종속 셀렉트에서
 * 국가를 바꿔도 옛 도시가 typeahead로 잡히는 문제). 그래서 **스캔에 한 번이라도 잡혔던
 * 값이 스캔에서 사라지면 그때 제거한다** — 소비자가 실제로 뺐다는 유일한 확증이다.
 * 래퍼 안 옵션은 애초에 스캔에 안 잡히므로 이 정리 대상이 아니고, 그래서 영향이 없다.
 */
export function useOptionRegistry(
  children: React.ReactNode,
  optionType: React.ElementType,
): {
  options: OptionEntry[];
  registerOption: (entry: OptionEntry) => () => void;
  /** 마지막으로 본 라벨. 서버 검색처럼 옵션이 목록에서 빠진 뒤에도 고른 값의 이름을 보일 때 쓴다. */
  labelOf: (value: string) => React.ReactNode;
  /** 이름을 모르는 값이 있는지. `""`는 옵션 없이도 "안 고름"으로 쓰므로 목록을 아예 모를 때만 센다. */
  hasUnknown: (values: readonly string[]) => boolean;
} {
  const scanned = React.useMemo(() => collectOptions(children, optionType), [children, optionType]);
  const [registered, setRegistered] = React.useState<ReadonlyMap<string, OptionEntry>>(new Map());
  const everScannedRef = React.useRef<Set<string>>(new Set());
  const labelsRef = React.useRef<Map<string, React.ReactNode>>(new Map());

  const registerOption = React.useCallback((entry: OptionEntry) => {
    // 스캔된 옵션의 등록분은 아래 병합에서 어차피 버려진다 — 옵션 수만큼 Map을 복사하지 않는다.
    if (everScannedRef.current.has(entry.value)) return () => {};
    setRegistered((prev) => {
      const existing = prev.get(entry.value);
      if (
        existing &&
        existing.label === entry.label &&
        existing.text === entry.text &&
        existing.disabled === entry.disabled
      ) {
        return prev;
      }
      return new Map(prev).set(entry.value, entry);
    });
    return () => {};
  }, []);

  const options = React.useMemo(() => {
    const known = new Set(scanned.map((entry) => entry.value));
    const everScanned = everScannedRef.current;
    for (const value of known) everScanned.add(value);

    // 스캔이 최신 props다 — 등록분은 닫힌 동안 갱신되지 않아 옛 라벨·disabled를 들고 있을 수 있다.
    const merged = [...scanned];
    for (const entry of registered.values()) {
      if (known.has(entry.value)) continue;
      // 스캔 이력이 있는데 지금 없다 = 소비자가 뺐다. 래퍼 안 옵션은 이력이 없어 살아남는다.
      if (everScanned.has(entry.value)) continue;
      merged.push(entry);
    }
    for (const entry of merged) labelsRef.current.set(entry.value, entry.label);
    return merged;
  }, [scanned, registered]);

  const labelOf = React.useCallback((value: string) => labelsRef.current.get(value), []);
  const hasUnknown = (values: readonly string[]) =>
    values.some((value) => !labelsRef.current.has(value) && (value !== "" || options.length === 0));

  return { options, registerOption, labelOf, hasUnknown };
}
