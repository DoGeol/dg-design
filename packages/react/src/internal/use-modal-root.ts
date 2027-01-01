import * as React from "react";

import { getDialogStack, pushDialog } from "./dialog-stack";
import { useControllableState } from "./use-controllable-state";
import { useLatestRef } from "./use-latest-ref";
import { usePortalContainer } from "./use-portal-container";
import { usePresence } from "./use-presence";

/** Dialog.Root·Sheet.Root가 함께 받는 prop. */
export interface ModalRootOptions {
  /** controlled 모드. 넘기면 `onOpenChange`로만 상태가 바뀐다. */
  open?: boolean;
  /** uncontrolled 모드의 초기값. */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** 열릴 때 포커스를 받을 요소. 없으면 안쪽 `autoFocus` 요소, 그것도 없으면 Content가 받는다. */
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  /** ESC로 닫히는지. 중첩이면 최상단 하나에만 적용된다. */
  closeOnEscape?: boolean;
  /** Overlay 클릭으로 닫히는지. 기본은 `true`이고, Content가 `role="alertdialog"`면 `false`다. */
  closeOnOverlayClick?: boolean;
}

type ModalPartKind = "title" | "description";

export interface ModalRoot {
  /** 논리 상태. 퇴장 애니메이션 중에는 false지만 아직 마운트돼 있다. */
  open: boolean;
  setOpen: (next: boolean) => void;
  /** 실제 마운트 여부(퇴장 애니메이션 포함). */
  present: boolean;
  /** portal 컨테이너. 마운트 전에는 null. */
  container: HTMLElement | null;
  /** presence가 퇴장 완료를 기다릴 요소 — Content가 붙인다. */
  contentRef: React.RefObject<HTMLElement | null>;
  /** 이 모달을 연 트리거 — Trigger가 눌릴 때 적는다. */
  triggerRef: React.RefObject<HTMLElement | null>;
  /** Title·Description에 id를 직접 주지 않았을 때의 기본 id. */
  titleId: string;
  descriptionId: string;
  /** Title이 실제로 렌더됐을 때만 채워진다. */
  labelledBy: string | undefined;
  /** Description이 실제로 렌더됐을 때만 채워진다. */
  describedBy: string | undefined;
  /** 실제로 쓴 id를 등록하고 해제 함수를 돌려준다 (Field.Root와 같은 관습). */
  register: (kind: ModalPartKind, id: string) => () => void;
  onOverlayPointerDown: () => void;
  onOverlayMouseDown: (event: React.MouseEvent) => void;
  onOverlayClick: () => void;
}

/** 지금 처리 중인 click·submit이 누른 조작 요소. */
function pressedControl(): HTMLElement | null {
  const event = window.event;
  if (event?.type === "submit") return (event as SubmitEvent).submitter;
  const target = event?.type === "click" ? event.target : null;
  return target instanceof Element ? target.closest<HTMLElement>('button, a[href], [tabindex]:not([tabindex="-1"])') : null;
}

/** 모달 Root의 공통 배선: 상태·presence·portal 컨테이너·스택(inert·ESC·스크롤 잠금)·포커스·aria 연결. */
export function useModalRoot({
  open,
  defaultOpen = false,
  onOpenChange,
  initialFocusRef,
  closeOnEscape = true,
  closeOnOverlayClick,
}: ModalRootOptions): ModalRoot {
  const [isOpen, setOpen] = useControllableState({
    value: open,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });
  const { present, ref: contentRef } = usePresence(isOpen);
  const container = usePortalContainer(present);

  const baseId = React.useId();
  const titleId = `${baseId}-title`;
  const descriptionId = `${baseId}-description`;

  const [parts, setParts] = React.useState<ReadonlyArray<{ kind: ModalPartKind; id: string }>>([]);
  const register = React.useCallback((kind: ModalPartKind, id: string) => {
    const part = { kind, id };
    setParts((prev) => [...prev, part]);
    return () => setParts((prev) => prev.filter((other) => other !== part));
  }, []);
  const labelledBy = parts.find((part) => part.kind === "title")?.id;
  const describedBy = parts.find((part) => part.kind === "description")?.id;

  const escapeRef = useLatestRef(() => {
    if (closeOnEscape) setOpen(false);
  });
  React.useEffect(() => {
    if (!isOpen || !container) return;
    return pushDialog({ container, onEscape: () => escapeRef.current(), modal: true });
  }, [isOpen, container, escapeRef]);

  // 열기 직전 포커스를 기억했다가 닫힐 때 되돌린다. 그 사이 대상이 사라졌으면(리스트에서
  // 열고 항목 삭제) body로 폴백한다.
  const triggerRef = React.useRef<HTMLElement | null>(null);
  React.useEffect(() => {
    if (!isOpen) return;
    const active = document.activeElement as HTMLElement | null;
    // Safari는 버튼을 눌러도 포커스를 주지 않아 body나 버튼을 품은 패널·스크롤 영역이 포커스를 갖는다.
    // 앱의 버튼이 연 창은 지금 처리 중인 누름에서 버튼을 찾고, 기다렸다가 연 창은 Trigger가 적어 둔 것을 쓴다.
    const trigger = pressedControl() ?? triggerRef.current;
    const previous = trigger && active?.contains(trigger) ? trigger : active;
    return () => (previous?.isConnected ? previous : document.body).focus();
  }, [isOpen]);

  React.useEffect(() => {
    if (!isOpen || !container) return;
    // 안쪽 autoFocus는 마운트 때 이미 포커스를 받았다.
    if (!initialFocusRef?.current && contentRef.current?.contains(document.activeElement)) return;
    (initialFocusRef?.current ?? contentRef.current)?.focus();
  }, [isOpen, container, initialFocusRef, contentRef]);

  // 위에 열린 메뉴·목록은 같은 누름의 mousedown에서 먼저 닫힌다. click 때는 이미 우리가 최상단이라,
  // 그 전 pointerdown에서 위에 무엇이 있었는지 적어 둬야 목록만 닫는다.
  // 닫히는 중에 또 누르면 우리가 이미 스택에서 빠져 있어 닫힘을 다시 알리지도 않는다.
  const coveredRef = React.useRef(false);
  const onOverlayPointerDown = React.useCallback(() => {
    coveredRef.current = getDialogStack().filter((entry) => !entry.passive).at(-1)?.container !== container;
  }, [container]);
  const closesOnPress = React.useCallback(
    () =>
      !coveredRef.current && (closeOnOverlayClick ?? contentRef.current?.getAttribute("role") !== "alertdialog"),
    [closeOnOverlayClick, contentRef],
  );
  // 닫히지 않는 누름은 포커스를 body로 빼앗지 않는다. 닫히는 누름까지 막으면 입력의 blur(값 확정)보다
  // 닫힘이 먼저 와서 마지막 입력을 잃는다.
  const onOverlayMouseDown = React.useCallback(
    (event: React.MouseEvent) => {
      if (!closesOnPress()) event.preventDefault();
    },
    [closesOnPress],
  );
  const onOverlayClick = React.useCallback(() => {
    if (closesOnPress()) setOpen(false);
    coveredRef.current = false;
  }, [closesOnPress, setOpen]);

  return React.useMemo(
    () => ({
      open: isOpen,
      setOpen,
      present,
      container,
      contentRef,
      triggerRef,
      titleId,
      descriptionId,
      labelledBy,
      describedBy,
      register,
      onOverlayPointerDown,
      onOverlayMouseDown,
      onOverlayClick,
    }),
    [
      isOpen,
      setOpen,
      present,
      container,
      contentRef,
      titleId,
      descriptionId,
      labelledBy,
      describedBy,
      register,
      onOverlayPointerDown,
      onOverlayMouseDown,
      onOverlayClick,
    ],
  );
}
