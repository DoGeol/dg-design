import * as React from "react";

import type { OptionEntry, Typeahead } from "../internal/select-core";
import type { Overlay } from "../internal/use-overlay";
import type { MultiSelectSearchState } from "./multi-select-search";

export interface MultiSelectContextValue extends Overlay {
  /** Field 안이면 Field의 inputId — Field.Label의 htmlFor가 트리거 버튼을 가리킨다. */
  triggerId: string;
  /** Content의 안정적 id — 트리거의 aria-controls가 가리킨다. */
  contentId: string;
  /** Root의 disabled. 트리거를 끈다. */
  disabled: boolean;
  /** 트리거에만 준 disabled를 알린다 — 꺼진 칸의 값은 폼에 실리지 않는다. */
  setTriggerDisabled: (disabled: boolean) => void;
  required: boolean | undefined;
  value: readonly string[];
  /** 이미 있으면 빼고 없으면 뒤에 붙인다 — 패널은 그대로 열려 있다. */
  toggleValue: (next: string) => void;
  /** children 트리 스캔 + 마운트 등록을 합친 목록. 닫혀 있어도 유효하다. */
  options: OptionEntry[];
  /** 값에 보일 라벨. 지금 목록에 없으면 마지막으로 본 라벨, 그것도 없으면 값 문자열이다. */
  labelOf: (value: string) => React.ReactNode;
  registerOption: (entry: OptionEntry) => () => void;
  /** 고른 값의 이름을 몰라 닫힌 채로 옵션을 그려 봐야 한다. */
  probing: boolean;
  typeahead: Typeahead;
  /** 목록을 하단 Sheet로 띄우는지(presentation). */
  sheet: boolean;
  /** Field 라벨 id — Sheet dialog의 기본 이름. */
  labelledBy: string | undefined;
  /** search prop을 준 경우에만 있다 — 없으면 검색 코드는 어디에서도 돌지 않는다. */
  search?: MultiSelectSearchState;
}

export const MultiSelectContext = React.createContext<MultiSelectContextValue | undefined>(
  undefined,
);

export function useMultiSelectContext(component: string): MultiSelectContextValue {
  const context = React.useContext(MultiSelectContext);
  if (!context) throw new Error(`${component}은 MultiSelect.Root 안에서만 쓸 수 있다.`);
  return context;
}

/** 키보드·이름·폼 안내의 주인. 검색 트리거는 바깥 컨테이너가 아니라 안쪽 입력이다. */
export function comboboxOf(trigger: HTMLElement | null): HTMLElement | null {
  return trigger?.querySelector<HTMLElement>('[role="combobox"]') ?? trigger;
}
