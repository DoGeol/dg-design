import type * as React from "react";
import { flushSync } from "react-dom";

const TABBABLE = [
  "a[href]",
  "area[href]",
  "button",
  'input:not([type="hidden"])',
  "select",
  "textarea",
  "summary",
  "iframe",
  "audio[controls]",
  "video[controls]",
  '[contenteditable]:not([contenteditable="false"])',
  "[tabindex]",
].join(", ");

export function getTabbables(content: Element): HTMLElement[] {
  const items = Array.from(content.querySelectorAll<HTMLElement>(TABBABLE)).filter(
    (element) =>
      element.tabIndex >= 0 &&
      !element.matches(":disabled") &&
      !element.closest("[inert]") &&
      // jsdom과 옛 브라우저에는 없다.
      (element.checkVisibility?.({ visibilityProperty: true }) ?? true),
  );
  // 고른 것이 있는 라디오 묶음은 그 하나만 Tab 자리다.
  return items.filter(
    (item) =>
      !(item instanceof HTMLInputElement) ||
      item.checked ||
      !items.some((other) => isSameRadioGroup(item, other) && (other as HTMLInputElement).checked),
  );
}

/** 같은 묶음의 라디오는 Tab 자리 하나를 함께 쓴다. */
function isSameRadioGroup(a: Element, b: Element): boolean {
  return (
    a instanceof HTMLInputElement &&
    b instanceof HTMLInputElement &&
    a.type === "radio" &&
    b.type === "radio" &&
    a.name !== "" &&
    a.name === b.name &&
    a.form === b.form
  );
}

/**
 * Ctrl·⌘가 있는 Tab은 탭·창 전환이고, keyCode 229는 입력기가 가져간 키라 둘 다 포커스를 옮기지 않는다.
 * Alt는 막지 않는다 — Safari에서는 Option+Tab이 버튼까지 옮기는 키다. Windows의 Alt+Tab은 페이지에 오지 않는다.
 */
function isPlainTab(event: React.KeyboardEvent): boolean {
  if (event.key !== "Tab" || event.keyCode === 229) return false;
  return !event.defaultPrevented && !event.ctrlKey && !event.metaKey;
}

/**
 * 포커스를 가진 패널(Popover)의 Tab 정책 — Content의 onKeyDown에서 부른다. 패널이 문서 끝에 있어
 * 그냥 두면 끝에서 Tab이 페이지 밖으로 빠진다. 닫고 트리거로 돌린 뒤 브라우저의 Tab이 거기서 잇게 한다.
 * Shift+Tab은 패널 바로 앞자리인 트리거에서 멈춘다.
 *
 * 항목이 roving인 목록·메뉴는 어디서 눌러도 나가는 것이라 select-core의 `closeOnTab`을 쓴다.
 */
export function leavePanelOnTab(
  event: React.KeyboardEvent,
  { content, trigger, close }: {
    content: HTMLElement | null;
    trigger: HTMLElement | null;
    /** 없으면 열어 둔 채 포커스만 내보낸다. */
    close?: () => void;
  },
): void {
  const active = document.activeElement;
  // 안에서 연 오버레이의 Tab도 React 트리를 타고 온다 — 포커스가 이 패널 안일 때만 본다.
  if (!isPlainTab(event) || !active || !content?.contains(active)) return;

  const side = event.shiftKey ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
  const staysInside = getTabbables(content).some(
    (element) => active.compareDocumentPosition(element) & side && !isSameRadioGroup(active, element),
  );
  if (staysInside) return;

  if (close) flushSync(close);
  trigger?.focus();
  if (event.shiftKey && trigger) event.preventDefault();
}

/** 트리거에서 Tab이면 열린 패널로 들어간다 — 포커스를 옮기지 않고 연 패널은 문서 끝까지 가야 닿는다. */
export function enterPanelOnTab(event: React.KeyboardEvent, content: HTMLElement | null): void {
  if (!isPlainTab(event) || event.shiftKey || !content) return;
  const first = getTabbables(content)[0];
  if (!first) return;
  event.preventDefault();
  first.focus();
}
