/** computed style의 시간 목록(`"150ms, 0s"`)에서 가장 긴 값을 ms로 돌려준다. */
export function longestMs(list: string | undefined): number {
  if (!list) return 0;
  const values = list.split(",").map((raw) => {
    const trimmed = raw.trim();
    const parsed = Number.parseFloat(trimmed);
    if (Number.isNaN(parsed)) return 0;
    return trimmed.endsWith("ms") ? parsed : parsed * 1000;
  });
  return Math.max(0, ...values);
}

/**
 * WAAPI는 CSS 변수를 못 읽는다. 요소에 걸린 값을 읽어, 앱이 덮은 값과 `linear()`를 못 쓰는
 * 브라우저의 대체 곡선을 CSS 애니메이션과 똑같이 따른다. 뒤의 값은 토큰 CSS가 없을 때만 쓰인다.
 */
function timing(node: Element, duration: string, easing: string) {
  const style = getComputedStyle(node);
  return {
    duration: longestMs(style.getPropertyValue(`--dds-duration-${duration}`)) || 150,
    easing: style.getPropertyValue(`--dds-easing-${easing}`).trim() || "cubic-bezier(0, 0, 0.2, 1)",
  };
}
export const springTiming = (node: Element, curve: "spring" | "glide") => timing(node, "spring", curve);
export const tokenTiming = (node: Element, duration: "fast" | "base") => timing(node, duration, "out");

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

/**
 * 요소 안의 CSS 전환이 모두 끝났는가. 투명도(fast)가 스프링 확대보다 먼저 끝나므로 첫 transitionend에
 * 모션을 끄면 확대가 중간에 잘린다. jsdom에는 getAnimations가 없다.
 */
export function transitionsSettled(node: Element): boolean {
  return !node.getAnimations?.({ subtree: true }).some((animation) => "transitionProperty" in animation);
}
