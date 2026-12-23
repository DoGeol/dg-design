import * as React from "react";

import { getDialogStack, isInsideStackedAbove, syncInert } from "./dialog-stack";

const THEME = "data-dds-theme";

/** `:modal`은 구형 선택자 엔진에서 예외를 던진다 — 열린 dialog를 만났을 때만 묻는다. */
function isModalDialog(element: Element): boolean {
  return element.matches("dialog[open]") && element.matches(":modal");
}

/**
 * 컨테이너를 붙일 곳. 전체 화면 요소와 `showModal()`한 dialog는 브라우저의 최상위 레이어에 있어
 * 그 밖(body)에 붙은 것은 z-index와 무관하게 가려진다. 그 안에서 연 것은 그 안에 붙이고, 아니면 body다.
 */
function findHost(anchor: Element | null, isModal: boolean): Element {
  for (let node = anchor; node && node !== document.documentElement; node = node.parentElement) {
    if (node === document.fullscreenElement || isModalDialog(node)) return node;
  }
  if (!isModal) return document.body;
  // 모달은 연 곳을 몰라도(코드로 열기, 버튼에 포커스를 주지 않는 Safari) 맨 위 레이어 안에 있어야 보인다.
  // shortcut: 열린 순서 대신 문서 순서의 마지막을 고른다, 형제 dialog끼리 거꾸로 여는 앱이 나오면 바꾼다
  const top =
    Array.from(document.querySelectorAll("dialog[open]")).filter(isModalDialog).at(-1) ?? document.fullscreenElement;
  return top && top !== document.documentElement ? top : document.body;
}

/**
 * 떠 있는 동안만 portal 컨테이너를 둔다. 스택의 inert 판정이 컨테이너 단위라 오버레이마다 하나씩 있어야 한다.
 * 평소에는 body 직속이고, 최상위 레이어 안에서 열 때만 그 안에 붙는다(`findHost`).
 *
 * `anchorRef`(트리거)를 주면 그 요소가 속한 중첩 테마를 이어받는다 — body 직속이라 상속이 끊긴다.
 * 모달(Dialog·Sheet)은 주지 않는다: 어디에 붙든 문서 테마를 따른다.
 */
export function usePortalContainer(
  present: boolean,
  anchorRef?: React.RefObject<Element | null>,
): HTMLElement | null {
  const [container, setContainer] = React.useState<HTMLElement | null>(null);
  React.useEffect(() => {
    if (!present) return;
    const element = document.createElement("div");
    // Chromium은 전체 화면이 켜지는 순간 그 밖의 포커스를 먼저 버리고, 감싼 dialog가 언마운트되면 focusout도
    // 오지 않는다 — 마지막 자리를 적어 둬야 되돌린다.
    let last: HTMLElement | null = null;
    element.addEventListener("focusin", (event) => {
      last = event.target as HTMLElement;
    });
    element.addEventListener("focusout", (event) => {
      if (event.relatedTarget) last = null;
    });
    // 감싼 dialog가 close() 없이 언마운트되면 이벤트가 없다 — 우리 컨테이너가 문서에서 빠진 것을 직접 본다.
    const observer = new MutationObserver(() => {
      if (!element.isConnected) move();
    });

    const place = (host: Element) => {
      host.appendChild(element);
      // 앱의 요소 안에서는 자리를 차지하지 않는다 — flex·grid의 gap이나 자식 선택자의 여백이 붙는다.
      element.style.display = host === document.body ? "" : "contents";
      // 이미 그 구역 안이면 그대로 상속된다. 복사하면 열린 채 앱이 테마를 바꿔도 따라가지 못한다.
      const scope = (anchorRef?.current ?? document.body).closest(`[${THEME}]`);
      if (scope === host.closest(`[${THEME}]`)) element.removeAttribute(THEME);
      else element.setAttribute(THEME, scope?.getAttribute(THEME) ?? "light");
      observer.disconnect();
      if (host !== document.body) observer.observe(document, { childList: true, subtree: true });
    };
    const currentHost = () => findHost(anchorRef ? anchorRef.current : document.activeElement, !anchorRef);

    const move = () => {
      const host = currentHost();
      // 전체 화면이 된 것이 우리 안(모달 안의 영상)이나 우리 위에 겹친 창 안이면 그대로 둔다 —
      // 따라 들어가면 보려던 것을 덮고, 나올 때 겹친 순서도 뒤집힌다.
      if (host === element.parentElement || element.contains(host) || isInsideStackedAbove(element, host)) return;
      const active = document.activeElement;
      const focused = element.contains(active) ? (active as HTMLElement) : active === document.body ? last : null;
      // 다시 붙인 요소는 스크롤이 맨 위로 돌아간다.
      const scrolled = Array.from(element.querySelectorAll("*"), (el) => [el, el.scrollTop, el.scrollLeft] as const)
        .filter(([, top, left]) => top || left);
      place(host);
      for (const [el, top, left] of scrolled) {
        el.scrollTop = top;
        el.scrollLeft = left;
      }
      syncInert();
      focused?.focus({ preventScroll: true });
    };
    // 감싼 dialog가 먼저 닫히면 모달은 보이지 않은 채 페이지만 막으므로 밖으로 꺼낸다(Sheet로 띄운 Select 포함).
    // 비모달은 두어야 한다 — 꺼내면 트리거가 사라진 패널이 화면 구석에 뜬다.
    const onClose = (event: Event) => {
      const modal = !anchorRef || getDialogStack().some((entry) => entry.container === element && entry.modal);
      if (modal && (event.target as Element).contains(element)) move();
    };

    // 처음 붙일 때 inert를 다시 맞추면 아직 스택에 없는 우리가 inert를 얻어 안쪽 autoFocus가 막힌다.
    place(currentHost());
    setContainer(element);
    // 연 채로 전체 화면을 켜고 끄면 따라 옮긴다. close는 버블링하지 않아 capture로 받는다.
    document.addEventListener("fullscreenchange", move);
    document.addEventListener("close", onClose, true);
    return () => {
      observer.disconnect();
      document.removeEventListener("fullscreenchange", move);
      document.removeEventListener("close", onClose, true);
      element.remove();
      setContainer(null);
    };
  }, [present, anchorRef]);
  return container;
}
