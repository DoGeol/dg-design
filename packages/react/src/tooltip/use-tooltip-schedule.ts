import * as React from "react";

import { useLatestRef } from "../internal/use-latest-ref";
import type { TooltipGroupContextValue } from "./tooltip-group-context";

export interface TooltipSchedule {
  scheduleOpen: () => void;
  scheduleClose: () => void;
  /** 대기 중인 닫힘만 취소한다 — 열림 상태는 건드리지 않는다. */
  cancelClose: () => void;
  closeImmediate: () => void;
  /** 같은 그룹의 이웃에게 자리를 넘기거나 넘겨받았다. 움직이지 않고 바로 바뀐다. */
  instant: boolean;
}

/**
 * hover/focus 진입·이탈을 openDelay·closeDelay 타이머로 열고 닫는다.
 * 그룹(Provider) 스코프에서 하나가 열려 있으면(또는 닫힌 직후 짧은 유예) openDelay를 생략한다.
 */
export function useTooltipSchedule(
  open: boolean,
  present: boolean,
  setOpen: (next: boolean) => void,
  openDelay: number,
  closeDelay: number,
  group: TooltipGroupContextValue | undefined,
): TooltipSchedule {
  const openTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const closeTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const openRef = useLatestRef(open);
  const setOpenRef = useLatestRef(setOpen);
  // 마지막으로 요청한 값. 커밋되면 실제 열림 상태로 다시 맞춰진다.
  const requestedRef = useLatestRef(open);
  const [instant, setInstant] = React.useState(false);
  const handOverRef = React.useRef(() => {
    // 떠나는 중이 아니면(포커스로 읽는 중) 이웃이 열려도 남는다.
    if (openRef.current && !closeTimer.current) return;
    setInstant(true);
    clearTimeout(closeTimer.current);
    closeTimer.current = undefined;
    if (!openRef.current) return;
    requestedRef.current = false;
    setOpenRef.current(false);
  });
  // 그룹의 열림 수는 실제 열림 상태로 센다 — 타이머 경로에서 세면 열린 채 unmount되거나
  // controlled 부모가 직접 닫을 때 onClose가 빠져 스킵이 영영 안 풀린다. 열리기 전 이탈
  // (openDelay 중 blur)은 열린 적이 없으니 세지 않는다.
  React.useEffect(() => {
    if (!open || !group) return;
    group.onOpen(handOverRef.current);
    return group.onClose;
  }, [open, group]);

  // 닫힌 뒤 옅어지는 동안에도 이웃이 열리면 바로 비켜야 해서, 열림이 아니라 그려져 있는지로 등록한다.
  React.useEffect(() => (present ? group?.register(handOverRef.current) : undefined), [present, group]);

  React.useEffect(
    () => () => {
      clearTimeout(openTimer.current);
      clearTimeout(closeTimer.current);
    },
    [],
  );

  const schedule = React.useMemo(() => {
    // 열린 적 없는데 닫힘을 알리지 않는다. 실제 상태만 보면 열기 요청이 커밋되기 전의 닫기가 버려진다.
    const request = (next: boolean) => {
      if (next === openRef.current && next === requestedRef.current) return;
      requestedRef.current = next;
      setOpen(next);
    };

    const openNow = () => {
      openTimer.current = undefined;
      request(true);
    };

    const scheduleOpen = () => {
      clearTimeout(closeTimer.current);
      closeTimer.current = undefined;
      if (openTimer.current) return;

      const skipped = group?.isSkipped() ?? false;
      if (!openRef.current) setInstant(skipped);
      const delay = skipped ? 0 : openDelay;
      if (delay <= 0) {
        openNow();
        return;
      }
      openTimer.current = setTimeout(openNow, delay);
    };

    const scheduleClose = () => {
      clearTimeout(openTimer.current);
      openTimer.current = undefined;
      clearTimeout(closeTimer.current);
      closeTimer.current = setTimeout(() => {
        closeTimer.current = undefined;
        setInstant(false);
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
      setInstant(false);
      request(false);
    };

    return { scheduleOpen, scheduleClose, cancelClose, closeImmediate };
  }, [openRef, requestedRef, setOpen, openDelay, closeDelay, group]);
  return { ...schedule, instant };
}
