import type * as React from "react";

import { scrollerOf } from "../../internal/scroller-of";

/** 포커스 링(2px + 간격 2px)까지 보이게 두는 여유. */
const RING = 4;

const isPinned = (cell: Element) => cell.classList.contains("dds-data-table__pinned");

/**
 * 고정 열·머리글에 덮인 칸도 브라우저에는 스크롤 영역 안이라, 포커스가 그 뒤에 멈춘다 — 드러날 만큼 더 스크롤한다.
 * CSS로는 안 된다: scroll-padding은 고정 칸이 포커스될 때도 표를 되감고, Chromium은 포커스 때 scroll-margin을 보지 않는다.
 */
export function revealFocus({ currentTarget: view, target }: React.FocusEvent<HTMLDivElement>): void {
  const cell = target.closest("td, th");
  // 누르는 도중 표가 움직이면 클릭이 빗나간다. 열린 필터는 다른 버튼을 누른 순간 자기 버튼으로 포커스를 돌려주니
  // 포커스 대상만이 아니라 표 안에서 눌린 것이 있는지를 본다.
  if (!cell?.parentElement || !view.contains(cell) || !target.matches(":focus-visible") || view.querySelector(":active")) return;
  const box = target.getBoundingClientRect();

  if (!isPinned(cell)) {
    const row = [...cell.parentElement.children];
    const index = row.indexOf(cell);
    const viewLeft = view.getBoundingClientRect().left;
    const start = Math.max(viewLeft, ...row.slice(0, index).filter(isPinned).map((item) => item.getBoundingClientRect().right));
    const end = Math.min(viewLeft + view.clientWidth, ...row.slice(index + 1).filter(isPinned).map((item) => item.getBoundingClientRect().left));
    const before = start + RING - box.left;
    const after = box.right + RING - end;
    // 보이는 폭보다 넓으면 앞쪽을 맞춘다.
    if (before > 0) view.scrollLeft -= before;
    else if (after > 0) view.scrollLeft += Math.min(after, -before);
  }

  if (cell.closest("tbody")) {
    // 넓은 표는 th가, 좁은 목록은 thead가 위에 붙는다.
    const heads = view.querySelectorAll("thead, thead th");
    const above = Math.max(...[...heads].map((head) => head.getBoundingClientRect().bottom)) + RING - box.top;
    // 페이지에 붙인 표(stickyHeader)는 표를 담은 쪽을, 나머지는 표를 스크롤한다. 표의 행에서 찾으면 둘 다 나온다.
    if (above > 0) scrollerOf(cell.parentElement).scrollTop -= above;
  }
}
