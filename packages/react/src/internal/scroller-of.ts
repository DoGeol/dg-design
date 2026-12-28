/** 이 요소를 담아 세로로 스크롤하는 가장 가까운 것. 없으면 페이지다. */
export function scrollerOf(element: HTMLElement): HTMLElement {
  for (let node = element.parentElement; node && node !== document.body; node = node.parentElement) {
    if (node.scrollHeight > node.clientHeight && /auto|scroll/.test(getComputedStyle(node).overflowY)) return node;
  }
  return (document.scrollingElement ?? document.documentElement) as HTMLElement;
}
