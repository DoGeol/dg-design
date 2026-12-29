import * as React from "react";

import type { OptionEntry, Typeahead } from "../internal/select-core";
import type { SelectSearchInputProps, SelectSearchState } from "../internal/select-search";
import type { Overlay } from "../internal/use-overlay";

export interface SelectContextValue extends Overlay {
  /** Field 안이면 Field의 inputId — Field.Label의 htmlFor가 트리거 버튼을 가리킨다. */
  triggerId: string;
  /** Content의 안정적 id — 트리거의 aria-controls가 가리킨다. */
  contentId: string;
  /** Root의 disabled. */
  disabled: boolean;
  /** Trigger에만 준 disabled를 Root가 알아 폼 값에서도 뺀다. */
  setTriggerDisabled: (disabled: boolean) => void;
  /** Root의 required ?? Field의 required. */
  required: boolean | undefined;
  value: string | undefined;
  setValue: (next: string) => void;
  /** children 트리 스캔 + 마운트 등록의 병합 목록. 닫혀 있어도 유효하다. */
  options: OptionEntry[];
  /** 마지막으로 본 라벨. 목록에서 빠진 값의 이름을 보일 때 쓴다. */
  labelOf: (value: string) => React.ReactNode;
  /** Option이 마운트 시 자기 라벨을 등록한다 — 사용자 컴포넌트로 감싸 스캔에 안 잡혀도 트리거 라벨이 맞도록. */
  registerOption: (entry: OptionEntry) => () => void;
  /** 고른 값의 이름을 몰라 닫힌 채로 옵션을 그려 봐야 한다. */
  probing: boolean;
  typeahead: Typeahead;
  /** 목록을 하단 Sheet로 띄우는지(presentation). */
  sheet: boolean;
  /** Field 라벨 id — Sheet dialog의 기본 이름. */
  labelledBy: string | undefined;
  /** search prop을 준 경우에만 있다. */
  search: (SelectSearchState & { searchProps: SelectSearchInputProps }) | undefined;
}

export const SelectContext = React.createContext<SelectContextValue | undefined>(undefined);

export function useSelectContext(component: string): SelectContextValue {
  const context = React.useContext(SelectContext);
  if (!context) throw new Error(`${component}은 Select.Root 안에서만 쓸 수 있다.`);
  return context;
}

/** Group이 만든 라벨 id — Label이 자기 id로 받아 aria-labelledby를 완성한다. */
export const SelectGroupContext = React.createContext<string | undefined>(undefined);
