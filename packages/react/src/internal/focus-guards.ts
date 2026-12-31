import type { CSSProperties } from "react";

import { getTabbables } from "./overlay-tab";

export const FOCUS_GUARD = "data-dds-focus-guard";
/** absolute면 문서 높이를 늘리고 초점을 받을 때 페이지를 움직인다. */
export const GUARD_STYLE: CSSProperties = {
  position: "fixed",
  top: 0,
  left: 0,
  width: "1px",
  height: "1px",
  outline: "none",
  opacity: 0,
  pointerEvents: "none",
};

function createGuard(isStart: boolean): HTMLElement {
  const guard = document.createElement("span");
  guard.tabIndex = 0;
  guard.setAttribute("aria-hidden", "true");
  guard.setAttribute(FOCUS_GUARD, "");
  Object.assign(guard.style, GUARD_STYLE);
  guard.addEventListener("focus", (event) => {
    const from = event.relatedTarget as HTMLElement | null;
    const items = getTabbables(guard.parentElement ?? document.body).filter((item) => !isFocusGuard(item));
    // 주소창에서 들어온 초점은 온 곳이 없다 — 앞에서부터 시작한다. 갈 곳이 없으면 있던 자리로 돌려준다.
    (items.at(isStart && from ? -1 : 0) ?? from)?.focus();
  });
  return guard;
}

let guards: [HTMLElement, HTMLElement] | undefined;

export function isFocusGuard(element: Element): boolean {
  return element.hasAttribute(FOCUS_GUARD);
}

/**
 * 모달이 열려 있는 동안 Tab을 페이지 안에서 돌게 하는 보이지 않는 칸 한 쌍을 `host`의 양 끝에 둔다. `null`이면 뺀다.
 * 배경 inert만으로는 마지막 버튼 다음에 초점이 브라우저 주소창으로 나간다.
 *
 * Tab 키가 아니라 초점을 듣는다. Safari는 설정에 따라 Tab에서 버튼을 건너뛰어 어디가 마지막인지 알 수 없고,
 * iframe 안에서 누른 키는 오지 않는다. 모달이 아니라 host의 끝에 두는 것은 inert가 아닌 알림(Toast)에도
 * Tab으로 닿아야 해서다.
 */
export function placeFocusGuards(host: Element | null): void {
  if (!host) {
    guards?.forEach((guard) => guard.remove());
    return;
  }
  guards ??= [createGuard(true), createGuard(false)];
  if (host.firstChild !== guards[0]) host.prepend(guards[0]);
  if (host.lastChild !== guards[1]) host.append(guards[1]);
}
