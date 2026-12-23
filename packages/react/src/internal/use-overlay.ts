import type { Placement } from "@floating-ui/dom";
import * as React from "react";

import { isInsideStackedAbove, pushDialog } from "./dialog-stack";
import { useControllableState } from "./use-controllable-state";
import { useLatestRef } from "./use-latest-ref";
import { useOutsidePress } from "./use-outside-press";
import { useOverlayPosition } from "./use-overlay-position";
import { usePortalContainer } from "./use-portal-container";
import { usePresence } from "./use-presence";

interface OpenOverlay {
  close: () => void;
  /** 조상 판정 대상. 포털 이후에도 살아 있는 ref로 읽는다 — 값 복사는 리렌더에서 상한다. */
  content: React.RefObject<HTMLElement | null>;
  container: React.RefObject<HTMLElement | null>;
}

/**
 * 열려 있는 오버레이 스택 — 형제끼리는 하나만 열리지만(메뉴·셀렉트가 같은 자리를 쓴다)
 * 중첩은 쌓인다. 새로 열리는 오버레이의 트리거를 품은 항목이 나올 때까지만 위에서부터 닫는다:
 * 그보다 위는 형제이고, 그 항목부터 아래는 조상이라 살려 둔다.
 * (다이얼로그 스택과 별개다 — 저쪽은 ESC 라우팅·inert 담당이고 여기는 단일 열림 담당이다.)
 */
const openOverlays: OpenOverlay[] = [];

function closeSiblingsOf(trigger: HTMLElement | null) {
  for (let i = openOverlays.length - 1; i >= 0; i -= 1) {
    const entry = openOverlays[i];
    if (!entry) continue;
    // 뒤쪽 조건은 사이에 Dialog·Sheet가 낀 경우다 — 단일 열림에 끼지 않아 이 목록만으로는 조상인지 모른다.
    if (trigger && entry.content.current?.contains(trigger)) return;
    if (trigger && isInsideStackedAbove(entry.container.current, trigger)) return;
    // close()가 부르는 상대 effect의 cleanup은 다음 커밋에나 돈다 — 여기서 먼저 빼야 순회가 정확하다.
    openOverlays.splice(i, 1);
    entry.close();
  }
}

export interface UseOverlayOptions {
  open?: boolean;
  defaultOpen: boolean;
  onOpenChange?: (open: boolean) => void;
  placement: Placement;
  /** 패널 min-width를 트리거 너비 이상으로 (Select). */
  matchTriggerWidth?: boolean;
  /** 패널이 마운트된 뒤 포커스를 어디로 넣을지 — 오버레이마다 다르다. */
  onOpenFocus: (content: HTMLElement) => void;
  /** ESC로 닫히는지. 기본 true — DropdownMenu·Select는 넘기지 않아 기존 동작 그대로다. */
  closeOnEscape?: boolean;
  /** 바깥 클릭으로 닫히는지. 기본 true. */
  closeOnOutsideClick?: boolean;
  /**
   * 트리거 기준 floating 배치 여부. 기본 true — false면 패널이 자기 CSS 위치에 선다(Select의 Sheet 표시).
   */
  positioned?: boolean;
  /** 모달로 스택에 올려 배경 inert·스크롤 잠금을 만든다. 기본 false(팝오버). */
  modal?: boolean;
}

export interface Overlay {
  /** 논리 상태. 퇴장 애니메이션 중에는 false지만 아직 마운트돼 있다. */
  open: boolean;
  setOpen: (next: boolean) => void;
  /** 실제 마운트 여부(퇴장 애니메이션 포함). */
  present: boolean;
  /** body 직속 portal 컨테이너. 마운트 전에는 null. */
  container: HTMLElement | null;
  /** presence가 퇴장 완료를 기다릴 요소 — Content가 붙인다. */
  contentRef: React.RefObject<HTMLElement | null>;
  /** floating 기준 요소. 위치 계산 effect의 의존성이라 ref가 아니라 상태다. */
  triggerNode: HTMLElement | null;
  /** 마운트된 패널. 트리거의 aria-controls가 소비자가 준 id까지 따르려면 노드를 봐야 한다. */
  contentNode: HTMLElement | null;
  setTriggerNode: (node: HTMLElement | null) => void;
  setContentNode: (node: HTMLElement | null) => void;
  /** arrow 미들웨어가 위치를 계산할 대상(Popover). 등록 안 하면 arrow 계산은 그냥 스킵된다. */
  setArrowNode: (node: HTMLElement | null) => void;
}

/**
 * 팝오버 Root의 공통 배선: 열림 상태·presence·portal 컨테이너·floating 배치·
 * 단일 열림·비모달 스택 등록·바깥 클릭 닫힘·열림 포커스와 복귀.
 * DropdownMenu와 Select가 이 훅 하나를 공유하고 role과 초기 포커스만 달리 준다.
 */
export function useOverlay({
  open,
  defaultOpen,
  onOpenChange,
  placement,
  matchTriggerWidth,
  onOpenFocus,
  closeOnEscape = true,
  closeOnOutsideClick = true,
  positioned = true,
  modal = false,
}: UseOverlayOptions): Overlay {
  const [isOpen, setOpen] = useControllableState({
    value: open,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });
  const { present, ref: contentRef } = usePresence(isOpen);

  const [triggerNode, setTriggerNodeState] = React.useState<HTMLElement | null>(null);
  // 조상 판정은 트리거를 열림 effect와 같은 커밋에 읽어야 한다 — state 반영은 한 렌더 늦어,
  // 이미 열린 오버레이 안에서 defaultOpen으로 마운트되는 중첩이 조상을 놓친다.
  const triggerRef = React.useRef<HTMLElement | null>(null);
  const setTriggerNode = React.useCallback((node: HTMLElement | null) => {
    triggerRef.current = node;
    setTriggerNodeState(node);
  }, []);
  const [contentNode, setContentNode] = React.useState<HTMLElement | null>(null);
  const [arrowNode, setArrowNode] = React.useState<HTMLElement | null>(null);

  const container = usePortalContainer(present, triggerRef);
  const containerRef = useLatestRef(container);

  useOverlayPosition(triggerNode, positioned ? contentNode : null, isOpen, placement, matchTriggerWidth, arrowNode);

  const closeRef = useLatestRef(() => setOpen(false));
  const close = React.useMemo(() => () => closeRef.current(), [closeRef]);

  const entry = React.useMemo<OpenOverlay>(
    () => ({ close, content: contentRef, container: containerRef }),
    [close, contentRef, containerRef],
  );

  React.useEffect(() => {
    if (!isOpen) return;
    closeSiblingsOf(triggerRef.current);
    openOverlays.push(entry);
    return () => {
      const index = openOverlays.indexOf(entry);
      if (index !== -1) openOverlays.splice(index, 1);
    };
  }, [isOpen, entry]);

  /** 바깥을 눌러 닫는 중인지 — 포커스 복귀가 페이지를 움직여도 되는지 가른다. */
  const pressedOutsideRef = React.useRef(false);

  // 기본은 비모달로 스택에 올라 ESC 순서에만 참여한다 — 배경 inert도, 스크롤 잠금도 만들지 않는다.
  // closeOnEscape가 false면 최상단 자리는 그대로 차지하되 아무 것도 하지 않는다(Dialog와 같은 관례) —
  // 그 아래 오버레이로 ESC가 흘러 내려가지는 않는다.
  React.useEffect(() => {
    if (!isOpen || !container) return;
    return pushDialog({
      container,
      onEscape: () => {
        if (!closeOnEscape) return;
        pressedOutsideRef.current = false;
        close();
      },
      modal,
    });
  }, [isOpen, container, close, closeOnEscape, modal]);

  // 바깥 클릭 닫힘. mousedown 단계에서 판정하되 트리거는 제외한다 — 트리거에서 닫으면
  // 이어지는 click이 다시 열어 토글이 먹통이 된다. 트리거 재클릭은 Trigger의 토글이 처리한다.
  useOutsidePress({
    enabled: isOpen && closeOnOutsideClick,
    container,
    isInside: (target) => {
      if (contentRef.current?.contains(target) || triggerNode?.contains(target)) return true;
      // 라벨을 누르면 브라우저가 트리거를 대신 누른다 — 여기서 닫으면 그 클릭이 곧바로 다시 연다.
      const control = triggerNode?.querySelector('[role="combobox"]') ?? triggerNode;
      const labels = (control as HTMLButtonElement | null)?.labels;
      return labels ? Array.from(labels).some((label) => label.contains(target)) : false;
    },
    onOutside: () => {
      pressedOutsideRef.current = true;
      close();
    },
  });

  const focusRef = useLatestRef(onOpenFocus);

  // 열리면 지정된 항목으로 들어가고, 닫힐 때 포커스가 아직 패널 안에 있으면 트리거로 돌려준다.
  // 바깥 클릭처럼 포커스가 이미 다른 곳으로 옮겨간 경우는 뺏지 않는다.
  React.useEffect(() => {
    if (!isOpen || !contentNode) return;
    pressedOutsideRef.current = false;
    contentNode.removeAttribute("inert");
    focusRef.current(contentNode);
    return () => {
      if (contentNode.contains(document.activeElement)) {
        // 바깥을 누른 순간 화면이 트리거로 튀면 mouseup이 다른 곳에 떨어져 그 클릭이 사라진다.
        // 키보드로 닫을 때는 트리거가 보여야 한다.
        triggerRef.current?.focus({ preventScroll: pressedOutsideRef.current });
      }
      // Tab으로 닫으면 브라우저의 Tab이 트리거에서 이어진다. 트리거가 페이지의 마지막 자리면 그다음은
      // 문서 끝에서 사라지는 중인 이 패널이라, 들어갔다가 패널과 함께 포커스를 잃는다.
      if ((window.event as KeyboardEvent | undefined)?.key === "Tab") contentNode.setAttribute("inert", "");
    };
    // 트리거가 교체됐다고 다시 돌면 패널 안 입력의 포커스를 빼앗는다 — 그래서 ref로 읽는다.
  }, [isOpen, contentNode, focusRef]);

  return React.useMemo(
    () => ({
      open: isOpen,
      setOpen,
      present,
      container,
      contentRef,
      triggerNode,
      contentNode,
      setTriggerNode,
      setContentNode,
      setArrowNode,
    }),
    [isOpen, setOpen, present, container, contentRef, triggerNode, contentNode],
  );
}
