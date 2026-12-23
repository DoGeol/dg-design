import * as React from "react";

import { useLatestRef } from "../internal/use-latest-ref";

export interface HoverCardSchedule {
  /** hover 진입. openDelay(또는 즉시, delay<=0) 뒤 연다. */
  scheduleOpen: () => void;
  /** hover 이탈. closeDelay 뒤 닫는다. */
  scheduleClose: () => void;
  /** 콘텐츠 진입 등으로 대기 중인 닫힘만 취소한다 — 열림 상태는 건드리지 않는다. */
  cancelClose: () => void;
  /** ESC. 지연 없이 즉시 닫는다. */
  closeImmediate: () => void;
}

/**
 * tooltip/use-tooltip-schedule.ts를 hover-card용으로 정리한 복제본이다(원본 수정 금지).
 * HoverCard는 Provider 그룹(스킵 지연)이 없어(스펙: Provider 그룹 없음, YAGNI) 그 절반이 빠졌고,
 * 콘텐츠로 포인터가 넘어왔을 때 "열림은 그대로 두고 닫힘만 취소"하는 cancelClose는 같다.
 */
export function useHoverCardSchedule(
  open: boolean,
  setOpen: (next: boolean) => void,
  openDelay: number,
  closeDelay: number,
): HoverCardSchedule {
  const openTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const closeTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined);

  const openRef = useLatestRef(open);
  // 마지막으로 요청한 값. 커밋되면 실제 열림 상태로 다시 맞춰진다.
  const requestedRef = useLatestRef(open);

  React.useEffect(
    () => () => {
      clearTimeout(openTimer.current);
      clearTimeout(closeTimer.current);
    },
    [],
  );

  return React.useMemo(() => {
    // 열린 적 없는데 닫힘을 알리지 않는다. 실제 상태만 보면 열기 요청이 커밋되기 전의 닫기가 버려진다.
    const request = (next: boolean) => {
      if (next === openRef.current && next === requestedRef.current) return;
      requestedRef.current = next;
      setOpen(next);
    };

    const scheduleOpen = () => {
      clearTimeout(closeTimer.current);
      closeTimer.current = undefined;
      if (openTimer.current) return;

      if (openDelay <= 0) {
        request(true);
        return;
      }
      openTimer.current = setTimeout(() => {
        openTimer.current = undefined;
        request(true);
      }, openDelay);
    };

    const scheduleClose = () => {
      clearTimeout(openTimer.current);
      openTimer.current = undefined;
      clearTimeout(closeTimer.current);
      closeTimer.current = setTimeout(() => {
        closeTimer.current = undefined;
        request(false);
      }, closeDelay);
    };

    const cancelClose = () => {
      clearTimeout(closeTimer.current);
      closeTimer.current = undefined;
    };

    const closeImmediate = () => {
      clearTimeout(openTimer.current);
      clearTimeout(closeTimer.current);
      openTimer.current = undefined;
      closeTimer.current = undefined;
      request(false);
    };

    return { scheduleOpen, scheduleClose, cancelClose, closeImmediate };
  }, [openRef, requestedRef, setOpen, openDelay, closeDelay]);
}
