import type * as React from "react";

/** 행의 아무 곳이나 눌러 대신 누를 것이 든 칸. `rowAction` 열이나 표가 그린 "열기" 칸이다. */
export const ROW_ACTION = "data-row-action";

/** 스스로 눌리는 것. 체크박스 칸과 펼치기 칸은 빗맞힌 누름이 행을 열지 않게 칸째 뺀다. */
const OWN_PRESS = "a, button, input, select, textarea, label, summary, [tabindex], [contenteditable], .dds-data-table__select, .dds-data-table__expand";

/** 이 누름이 대신 누를 링크나 버튼. 행이 열리면 안 되는 누름이면 undefined. */
function actionFor({ currentTarget: row, target }: React.MouseEvent<HTMLTableRowElement>): HTMLElement | undefined {
  // 칸에서 연 메뉴·창의 누름도 React 트리를 타고 온다.
  if (!(target instanceof Element) || !row.contains(target)) return undefined;
  const own = target.closest(OWN_PRESS);
  if (own && row.contains(own)) return undefined;
  return row.querySelector<HTMLElement>(`[${ROW_ACTION}] :is(a[href], button:not(:disabled))`) ?? undefined;
}

export function onRowClick(event: React.MouseEvent<HTMLTableRowElement>): void {
  const action = event.defaultPrevented ? undefined : actionFor(event);
  // 글자를 끌어 고르고 놓은 것도 click으로 온다.
  if (!action || String(window.getSelection())) return;
  if (action instanceof HTMLAnchorElement && (event.metaKey || event.ctrlKey || event.shiftKey)) {
    openTab(action);
    return;
  }
  // 직접 누른 것처럼 포커스도 옮긴다. 연 창을 닫으면 여기로 돌아온다.
  action.focus({ preventScroll: true });
  action.click();
}

/** 가운데 버튼은 click이 아니라 auxclick으로 온다. */
export function onRowAuxClick(event: React.MouseEvent<HTMLTableRowElement>): void {
  const action = event.button === 1 ? actionFor(event) : undefined;
  if (action instanceof HTMLAnchorElement) openTab(action);
}

/** Windows에서 가운데 버튼을 누르면 새 탭 대신 페이지 자동 스크롤이 켜진다. */
export function onRowMouseDown(event: React.MouseEvent<HTMLTableRowElement>): void {
  if (event.button === 1 && actionFor(event) instanceof HTMLAnchorElement) event.preventDefault();
}

/** 수식키를 실은 click을 링크에 넘기면 Safari는 새 탭 대신 지금 화면을 옮긴다. */
function openTab(link: HTMLAnchorElement): void {
  window.open(link.href, "_blank", "noopener");
}
