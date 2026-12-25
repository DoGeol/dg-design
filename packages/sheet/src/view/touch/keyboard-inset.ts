/**
 * 화면 키보드가 요소의 아래쪽을 가린 높이(px).
 * iOS와 Android Chrome은 키보드가 떠도 페이지의 높이를 그대로 두고 `visualViewport`만 줄인다.
 */
export function keyboardInset(element: Element): number {
  const viewport = window.visualViewport;
  if (!viewport) return 0;
  // 페이지의 끝 아래로 내려간 부분은 키보드가 가린 것이 아니다.
  const bottom = Math.min(element.getBoundingClientRect().bottom, document.documentElement.clientHeight);
  return Math.max(0, bottom - viewport.offsetTop - viewport.height);
}
