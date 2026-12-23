import * as React from "react";

/** DOM 노드를 state와 ref 양쪽에 둔다. 처음부터 열린 오버레이의 effect는 state가 다시 그려지기 전에 돌아 ref로 읽어야 한다. */
export function useNodeRef() {
  const ref = React.useRef<HTMLElement | null>(null);
  const [node, setNode] = React.useState<HTMLElement | null>(null);
  const set = React.useCallback((next: HTMLElement | null) => {
    ref.current = next;
    setNode(next);
  }, []);
  return [node, set, ref] as const;
}
