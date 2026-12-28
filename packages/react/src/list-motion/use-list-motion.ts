import * as React from "react";

import { watchList } from "../internal/list-motion";

/**
 * 직접 만든 상자의 항목이 늘고 줄 때 움직임을 준다. 돌려준 ref를 항목을 직접 담은 요소에 단다.
 * 새 항목은 옅게 나타나고, 지운 항목은 제자리에서 옅어지고, 나머지는 새 자리로 옮긴다.
 */
export function useListMotion<T extends HTMLElement = HTMLElement>(): React.RefCallback<T> {
  const stop = React.useRef<(() => void) | undefined>(undefined);
  return React.useCallback((node: T | null) => {
    stop.current?.();
    stop.current = node ? watchList(node) : undefined;
  }, []);
}
