/** 고른 항목 옆으로 남겨 보이는 이웃 항목의 폭(px). 가로 휠이 없는 마우스로도 다음 항목을 누를 수 있다. */
const PEEK = 48;

/**
 * 가로로 스크롤되는 줄에서 항목을 보이게 한다. scrollIntoView는 바깥 페이지까지 세로로 움직인다.
 * offset 계열로 잰다 — Dialog가 확대되며 열리는 중의 rect는 축소된 값이다.
 */
export function revealInRow(row: HTMLElement, item: HTMLElement) {
  const start = item.offsetLeft - PEEK;
  const end = item.offsetLeft + item.offsetWidth + PEEK;
  if (start < row.scrollLeft) row.scrollLeft = start;
  else if (end > row.scrollLeft + row.clientWidth) row.scrollLeft = Math.min(start, end - row.clientWidth);
}
