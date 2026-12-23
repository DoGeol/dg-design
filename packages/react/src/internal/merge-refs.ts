import * as React from "react";

function assign<T>(ref: React.Ref<T> | undefined, node: T | null) {
  if (typeof ref === "function") return ref(node);
  if (ref) (ref as React.RefObject<T | null>).current = node;
}

/** forwardRef의 외부 ref와 컴포넌트 내부 ref(예: indeterminate effect용)를 하나로 합친다. */
export function mergeRefs<T>(...refs: Array<React.Ref<T> | undefined>) {
  return (node: T): void | (() => void) => {
    const cleanups = refs.map((ref) => assign(ref, node));
    // React 18은 ref 콜백이 함수를 돌려주면 경고한다 — 소비자가 정리 함수를 준 때만 돌려준다.
    if (!cleanups.some((cleanup) => typeof cleanup === "function")) return;
    // React 19는 정리 함수를 받으면 null로 다시 부르지 않는다. 나머지 ref는 여기서 비운다.
    return () =>
      refs.forEach((ref, index) => {
        const cleanup = cleanups[index];
        if (typeof cleanup === "function") cleanup();
        else assign(ref, null);
      });
  };
}
