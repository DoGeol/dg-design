import * as React from "react";

import { isInNotificationLayer, isInsideStackedAbove } from "./dialog-stack";
import { useLatestRef } from "./use-latest-ref";

/**
 * 비모달 오버레이의 바깥 누름. 자손 오버레이와 알림(Toast) 안은 바깥으로 치지 않는다.
 * iframe 안의 누름은 부모 문서에 오지 않아, 창이 포커스를 잃고 iframe이 받은 것으로 알아챈다.
 */
export function useOutsidePress({
  enabled,
  container,
  isInside,
  onOutside,
}: {
  enabled: boolean;
  /** 이 오버레이의 portal 컨테이너 — 위에 쌓인 자손을 찾는 기준. */
  container: HTMLElement | null;
  /** 트리거·패널처럼 이 오버레이에 속하는 곳인지. */
  isInside: (target: Node) => boolean;
  onOutside: () => void;
}): void {
  const latest = useLatestRef({ container, isInside, onOutside });

  React.useEffect(() => {
    if (!enabled) return;
    const check = (target: Node | null) => {
      const current = latest.current;
      if (!target || current.isInside(target)) return;
      if (isInsideStackedAbove(current.container, target) || isInNotificationLayer(target)) return;
      current.onOutside();
    };
    const onMouseDown = (event: MouseEvent) => check(event.target as Node | null);

    let timer: ReturnType<typeof setTimeout>;
    const onBlur = () => {
      // 다른 창으로 옮긴 blur와 가르려면 activeElement가 정해진 뒤에 봐야 한다.
      timer = setTimeout(() => {
        if (document.activeElement?.tagName === "IFRAME") check(document.activeElement);
      });
    };

    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("blur", onBlur);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("blur", onBlur);
    };
  }, [enabled, latest]);
}
