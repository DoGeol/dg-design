import { isFocusGuard, placeFocusGuards } from "./focus-guards";

/**
 * 열린 오버레이의 모듈 레벨 싱글턴 스택.
 *
 * 여기서만 하는 일: ESC를 최상단 하나로 라우팅, 스크롤 잠금 refcount,
 * 배경(= 최상단 모달의 컨테이너와 그 조상을 뺀 전부) inert 부여·복원과 Tab 가두기.
 * 중첩 시 "스택상 이전 다이얼로그"도 형제라 같은 규칙에 자동으로 걸린다.
 *
 * ESC 라우팅은 모달·비모달이 함께 쓰지만, inert와 스크롤 잠금은 모달 엔트리만 만든다 —
 * DropdownMenu 같은 비모달은 배경을 죽이지 않고 ESC 순서에만 끼어든다.
 *
 * 예외로 `registerNotificationLayer`로 등록한 컨테이너와 앱이 `data-dds-inert-exempt`를 단 노드는
 * 스택과 무관하게 inert에서 빠진다.
 */

export interface DialogStackEntry {
  /** 이 오버레이의 portal 컨테이너. 평소에는 body 직속, 전체 화면 요소·네이티브 dialog 안에서는 그 요소의 자식이다. */
  container: HTMLElement;
  /** 이 오버레이가 최상단일 때 ESC가 호출한다. 무시하고 싶으면 아무것도 하지 않으면 된다. */
  onEscape: () => void;
  /** 배경 inert·스크롤 잠금을 만드는지. 비모달은 ESC 라우팅에만 참여한다. */
  modal: boolean;
  /** 스스로 사라지는 것(Tooltip). 위에 떠 있어도 아래 모달의 바깥 누름을 가로채지 않는다. */
  passive?: boolean;
}

const stack: DialogStackEntry[] = [];
/** 우리가 부여한 inert만 기억한다 — 원래 inert였던 요소는 건드리지도, 복원하지도 않는다. */
const inerted = new Set<HTMLElement>();
/**
 * inert에서 항상 빠지는 알림 레이어(Toast viewport). 모달 안 작업의 결과를 알리는
 * 흐름 때문에 모달이 열려도 조작·낭독이 가능해야 한다.
 *
 * 명시 등록분만 면제한다 — 조건을 조금이라도 넓히면(예: 특정 클래스·속성 기준)
 * 소비 앱의 아무 요소나 모달 격리를 빠져나갈 수 있다.
 */
const notificationLayers = new Set<HTMLElement>();
/**
 * 스택에서 빠졌지만 퇴장 애니메이션 때문에 아직 body에 남아 있는 컨테이너.
 * 면제하지 않으면 닫히는 오버레이가 자기 퇴장 동안 inert 상태로 페이드아웃한다
 * (다이얼로그 안 메뉴를 ESC로 닫는 흔한 경우). 연결이 끊기면 자동으로 정리된다.
 */
const leaving = new Set<HTMLElement>();
/** 앱이 미리 둔 portal 노드(외부 자동완성 목록 등)를 모달 안에서 쓰게 하는 공개 속성. body 직속 노드에 단다. */
const INERT_EXEMPT = "data-dds-inert-exempt";
let unlockScroll: (() => void) | null = null;

/** 테스트·디버깅용 읽기 전용 뷰. */
export function getDialogStack(): readonly DialogStackEntry[] {
  return stack;
}

function modalCount(): number {
  return stack.reduce((count, entry) => count + (entry.modal ? 1 : 0), 0);
}

/**
 * 우리보다 나중에 스택에 오른 오버레이 안인지. 자손 패널은 각자 body 직속 portal이라 DOM상 우리 content
 * 바깥이다: 이 확인이 없으면 자손 안을 누르거나 거기서 또 열 때마다 조상이 스스로 닫힌다.
 */
export function isInsideStackedAbove(container: HTMLElement | null, target: Node): boolean {
  const index = stack.findIndex((entry) => entry.container === container);
  if (index === -1) return false;
  return stack.slice(index + 1).some((above) => above.container.contains(target));
}

/** 알림(Toast) 안인지 — 비모달 패널은 그 안을 눌러도 바깥 클릭으로 보지 않는다. */
export function isInNotificationLayer(target: Node): boolean {
  return Array.from(notificationLayers).some((layer) => layer.contains(target));
}

function lockScroll(): () => void {
  const { body, documentElement: root } = document;
  const rootStyle = getComputedStyle(root);
  // html에 overflow가 있으면 body의 값은 뷰포트로 전파되지 않아 html을 잠가야 한다. 그때 body까지
  // 잠그면 body가 따로 스크롤 상자가 되어 높이를 고정한 페이지가 잘린다.
  const propagates = [rootStyle.overflowX, rootStyle.overflowY].every((value) => !value || value === "visible");
  const { style } = propagates ? body : root;
  const { overflow, overflowX, overflowY } = style;
  const { paddingRight } = body.style;

  // 잠금으로 스크롤바가 사라지면 그 폭만큼 페이지가 좌우로 덜컹인다 — 폭을 보정한다.
  // 루트가 scrollbar-gutter: stable이면 잠근 뒤에도 자리가 남아 보정하면 오히려 밀린다.
  // 이 속성을 모르는 브라우저는 undefined를 돌려준다.
  const gutterKept = rootStyle.scrollbarGutter?.startsWith("stable");
  const scrollbarWidth = window.innerWidth - root.clientWidth;
  if (scrollbarWidth > 0 && !gutterKept) {
    const current = parseFloat(getComputedStyle(body).paddingRight) || 0;
    body.style.paddingRight = `${current + scrollbarWidth}px`;
  }
  style.overflow = "hidden";

  return () => {
    style.overflow = overflow;
    // 한 축만 인라인으로 준 앱은 shorthand가 빈 값이라 따로 되돌린다.
    if (!overflow) {
      style.overflowX = overflowX;
      style.overflowY = overflowY;
    }
    body.style.paddingRight = paddingRight;
  };
}

export function pushDialog(entry: DialogStackEntry): () => void {
  // 퇴장 중 재열림 — 다시 스택에 들어왔으니 떠나는 중이 아니다.
  leaving.delete(entry.container);
  stack.push(entry);
  if (stack.length === 1) document.addEventListener("keydown", onKeyDown);
  if (entry.modal && modalCount() === 1) unlockScroll = lockScroll();
  syncInert();

  let popped = false;
  return () => {
    if (popped) return;
    popped = true;

    const index = stack.indexOf(entry);
    if (index !== -1) stack.splice(index, 1);
    // 퇴장 애니메이션이 도는 동안은 아직 body에 있다 — 그 사이 inert가 걸리면 안 된다.
    if (entry.container.isConnected) leaving.add(entry.container);

    if (stack.length === 0) document.removeEventListener("keydown", onKeyDown);
    if (entry.modal && modalCount() === 0) {
      unlockScroll?.();
      unlockScroll = null;
    }
    syncInert();
  };
}

/**
 * `container`를 알림 레이어로 등록한다(body 직속 자식). 반환값으로 해제한다.
 * 스택 엔트리가 아니므로 ESC 라우팅·스크롤 잠금에는 관여하지 않는다.
 */
export function registerNotificationLayer(container: HTMLElement): () => void {
  notificationLayers.add(container);
  // 이미 열려 있던 모달이 걸어둔 inert를 즉시 걷어낸다.
  syncInert();

  let unregistered = false;
  return () => {
    if (unregistered) return;
    unregistered = true;
    notificationLayers.delete(container);
    syncInert();
  };
}

function onKeyDown(event: KeyboardEvent) {
  // 앱이 이미 쓴 Escape(검색어 지우기 등)와 한글 조합 취소는 닫기가 아니다.
  // Safari는 조합을 끝내는 키를 isComposing=false로 보내 keyCode 229까지 본다.
  if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
  const top = stack[stack.length - 1];
  if (!top) return;
  // 막지 않으면 같은 Escape로 감싼 네이티브 dialog까지 닫힌다.
  if (top.container.closest("dialog[open]")) event.preventDefault();
  top.onEscape();
}

/** 스택이 그대로여도 컨테이너가 옮겨지면(전체 화면 전환) 다시 불러야 한다. */
export function syncInert() {
  for (const element of inerted) element.removeAttribute("inert");
  inerted.clear();
  // 퇴장이 끝나 DOM에서 빠진 것은 더 들고 있을 이유가 없다(분리된 노드 잔류 방지).
  for (const element of leaving) if (!element.isConnected) leaving.delete(element);

  let topModal = -1;
  for (let i = stack.length - 1; i >= 0; i -= 1) {
    if (stack[i]?.modal) {
      topModal = i;
      break;
    }
  }
  placeFocusGuards(stack[topModal]?.container.parentElement ?? null);
  if (topModal === -1) return;

  // 최상단 모달 위에 쌓인 비모달(모달 안에서 연 메뉴)도 면제한다 — 그것까지 inert면
  // 다이얼로그 안 메뉴가 열리자마자 조작 불가가 된다.
  const exempt = new Set(stack.slice(topModal).map((entry) => entry.container));
  inertOutside(document.body, exempt);
}

function inertOutside(parent: Element, exempt: Set<HTMLElement>) {
  for (const child of Array.from(parent.children)) {
    if (!(child instanceof HTMLElement)) continue;
    if (exempt.has(child) || notificationLayers.has(child) || leaving.has(child) || isFocusGuard(child)) continue;
    // 앱의 전체 화면 요소·dialog 안에 붙은 오버레이는 조상을 막으면 자기도 막힌다 — 한 단계 내려가 형제만 막는다.
    if (Array.from(exempt).some((container) => child.contains(container))) {
      inertOutside(child, exempt);
      continue;
    }
    if (child.hasAttribute("inert") || child.hasAttribute(INERT_EXEMPT)) continue;
    child.setAttribute("inert", "");
    inerted.add(child);
  }
}
