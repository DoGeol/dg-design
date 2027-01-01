import * as React from "react";

export interface TabsContextValue {
  /** 선택된 탭 값. 어느 Trigger와도 안 맞으면 선택 없음이다. */
  value: string | undefined;
  setValue: (next: string) => void;
  /** Trigger·Content id의 공통 접두사 — SSR 안정성을 위해 useId에서 온다. */
  baseId: string;
  responsive?: number;
  isWide?: boolean;
  size?: "small" | "medium";
  countVariant?: "badge" | "text";
  /** 연 적 없는 Content의 내용을 그리지 않는다. */
  lazy?: boolean;
  /**
   * 포인터로 누른 선택인지. automatic 활성화는 focus에서 일어나 click보다 이르기 때문에
   * pointerdown에서 기록하고, click·pointercancel·keydown·목록 밖 pointerup에서 내린다. requested는 그 한 번에 이미 알린 값이다.
   */
  pointerIntentRef: React.MutableRefObject<{ requested?: string } | null>;
  /** 이번에 바뀐 선택을 움직여 보일지. 커밋이 끝나면 Root가 내린다. */
  animateNextRef: React.RefObject<boolean>;
  /** 마지막으로 onValueChange에 알린 값. 반영되면 value와 같다. */
  requestedRef: React.MutableRefObject<string | undefined>;
  /** 선택된 활성 탭이 없을 때 tab stop을 맡는 첫 활성 Trigger의 id — List가 DOM을 보고 정한다. */
  fallbackTabStopId?: string;
  setFallbackTabStopId?: (id: string | undefined) => void;
  /** 활성 밑줄 배선 — Root가 만들고 List가 붙인다. */
  indicator?: {
    listRef: React.RefObject<HTMLDivElement | null>;
    elementRef: React.RefObject<HTMLElement | null>;
    registerTrigger: (value: string, node: HTMLElement | null) => void;
    /** 자리를 잡았는지. 그전에는 Trigger 자신의 border-bottom이 fallback이다. */
    active: boolean;
  };
}

export const TabsContext = React.createContext<TabsContextValue | undefined>(undefined);

export function useTabsContext(component: string): TabsContextValue {
  const context = React.useContext(TabsContext);
  if (!context) throw new Error(`${component}은 Tabs.Root 안에서만 쓸 수 있다.`);
  return context;
}

// 공백이 든 value는 aria-labelledby·aria-controls에서 idref 두 개로 쪼개진다 — 인코딩해 한 토큰으로 만든다.
const idToken = (value: string) => encodeURIComponent(value).replace(/%/g, "_");
export const triggerId = (baseId: string, value: string) => `${baseId}-trigger-${idToken(value)}`;
export const contentId = (baseId: string, value: string) => `${baseId}-content-${idToken(value)}`;
