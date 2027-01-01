import * as React from "react";

import { prefersReducedMotion, tokenTiming } from "../internal/motion-tokens";
import { useIsomorphicLayoutEffect } from "../internal/use-isomorphic-layout-effect";
import { useLatestRef } from "../internal/use-latest-ref";

export const BUBBLE = "dds-chat__bubble";
export const MARKER = "dds-chat__marker";
/** 이만큼 안에 있으면 맨 아래를 보고 있는 것으로 친다. */
const NEAR_END = 40;
/** 맨 위에 닿기 전에 지난 글을 부르기 시작하는 거리. */
const NEAR_START = 200;
/** 올리는 휠이 화면에 나타날 때까지 기다려 주는 시간. 말풍선 안의 다른 상자를 굴린 것이면 이 뒤에 다시 따라간다. */
const WHEEL_MS = 200;

/**
 * 끝에 새로 더해진 것. 쓰는 중 표시가 답으로, 임시 글이 서버의 글로 바뀐 것은 더해진 것이 아니다.
 * 남은 것이 하나도 없으면 다른 대화로 바뀐 것이라 null이다.
 */
export function appended(before: Element[], after: Element[]): Element[] | null {
  let kept = before.length - 1;
  while (kept >= 0 && !before[kept]!.isConnected) kept -= 1;
  if (kept < 0) return null;
  const replaced = before.length - 1 - kept;
  return after.slice(after.lastIndexOf(before[kept]!) + 1 + replaced);
}

const isMine = (bubble: Element) => bubble.closest('[data-side="end"]') !== null;
const fromEnd = (log: Element) => log.scrollHeight - log.scrollTop - log.clientHeight;
/** 스크롤과 무관한, 내용 안에서의 자리. */
const placeIn = (log: Element, node: Element) => node.getBoundingClientRect().top - log.getBoundingClientRect().top + log.scrollTop;

function firstVisible(log: Element) {
  const top = log.getBoundingClientRect().top;
  for (const node of log.querySelectorAll(`.${BUBBLE}, .${MARKER}`)) if (node.getBoundingClientRect().bottom > top) return { node, place: placeIn(log, node) };
  return null;
}

/** 새 글을 따라가고, 위를 읽는 중이면 읽던 자리를 지킨다. */
export function useChatScroll(onReachStart: (() => void) | undefined) {
  const logRef = React.useRef<HTMLDivElement>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const onReachStartRef = useLatestRef(onReachStart);
  const bubbles = React.useRef<Element[]>([]);
  const following = React.useRef(true);
  const canReachStart = React.useRef(true);
  const lastTop = React.useRef(0);
  const wheeledUpAt = React.useRef(-Infinity);
  const anchor = React.useRef<ReturnType<typeof firstVisible>>(null);
  const [isAway, setIsAway] = React.useState(false);
  const [unseen, setUnseen] = React.useState(0);

  const settle = React.useCallback(() => {
    const log = logRef.current;
    if (!log) return;
    lastTop.current = log.scrollTop;
    anchor.current = following.current ? null : firstVisible(log);
    const isFar = fromEnd(log) > NEAR_END;
    setIsAway(isFar);
    if (!isFar) setUnseen(0);
    if (log.scrollTop > NEAR_START) canReachStart.current = true;
    else if (canReachStart.current && bubbles.current.length > 0 && onReachStartRef.current) {
      canReachStart.current = false;
      onReachStartRef.current();
    }
  }, [onReachStartRef]);

  const noteScroll = React.useCallback((log: Element) => {
    const rest = fromEnd(log);
    // 조금이라도 올리면 곧바로 놓아준다. 40px 안이라고 계속 따라가면, 답을 받아 적는 동안 천천히 올리는 손을 매번 끌어내린다.
    if (rest <= 1) {
      if (log.scrollTop !== lastTop.current || performance.now() - wheeledUpAt.current > WHEEL_MS) following.current = true;
    } else if (log.scrollTop < lastTop.current) following.current = false;
    else if (log.scrollTop > lastTop.current && rest <= NEAR_END) following.current = true;
  }, []);

  const sync = React.useCallback(() => {
    const log = logRef.current;
    if (!log) return;
    // 올린 것을 scroll 이벤트가 알리기 전에 새 글이 먼저 올 수 있다(WebKit).
    noteScroll(log);
    const before = bubbles.current;
    const after = Array.from(log.getElementsByClassName(BUBBLE));
    bubbles.current = after;
    if (after[0] !== before[0]) canReachStart.current = true;

    const added = appended(before, after);
    if (added === null || added.some(isMine)) following.current = true;
    if (following.current) log.scrollTop = log.scrollHeight;
    else {
      // 위에 지난 글이 더해졌거나 늦게 온 그림이 자랐으면 그만큼 내려 읽던 줄을 제자리에 둔다.
      if (anchor.current?.node.isConnected) log.scrollTop += placeIn(log, anchor.current.node) - anchor.current.place;
      if (added?.length) setUnseen((count) => count + added.length);
    }
    for (const bubble of added ?? []) {
      const row = bubble.parentElement!;
      row.animate?.([{ opacity: 0, ...(prefersReducedMotion() ? {} : { translate: "0 8px" }), offset: 0 }], tokenTiming(row, "base"));
    }
    settle();
  }, [noteScroll, settle]);

  useIsomorphicLayoutEffect(sync);
  // 받아 적는 글, 늦게 온 그림, 화면 키보드처럼 다시 그리지 않고 높이가 바뀌는 것.
  React.useEffect(() => {
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(sync);
    observer.observe(logRef.current!);
    observer.observe(contentRef.current!);
    return () => observer.disconnect();
  }, [sync]);

  const onScroll = () => {
    noteScroll(logRef.current!);
    settle();
  };

  // 따라가며 맞추는 스크롤이 막 시작한 휠을 삼킬 수 있다(WebKit). 올리려는 뜻만으로 놓아준다.
  const onWheel = (event: React.WheelEvent) => {
    const log = logRef.current!;
    if (event.deltaY >= 0 || log.scrollTop <= 0) return;
    following.current = false;
    wheeledUpAt.current = performance.now();
  };

  const scrollToEnd = () => {
    const log = logRef.current!;
    following.current = true;
    log.scrollTo({ top: log.scrollHeight, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  };

  return { logRef, contentRef, isAway, unseen, onScroll, onWheel, scrollToEnd };
}
