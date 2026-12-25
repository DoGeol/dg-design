import { type HTMLAttributes, type MouseEvent, type TextareaHTMLAttributes, useEffect, useRef, useState } from "react";
import { getSelection } from "../../editor/selection";
import type { CellRef } from "../../model/types";
import type { GridContext } from "../grid/types";
import type { GridInput } from "../input/use-grid-input";
import { type GridPointer, isFinger, wholeOf } from "../pointer/use-grid-pointer";

/** 같은 칸을 이 안(ms)에 다시 누르면 편집을 연다. */
const DOUBLE_TAP = 350;

export interface GridTouch {
  /** 마지막에 누른 것이 손가락인가. 선택 손잡이를 보인다. */
  isTouch: boolean;
  rootProps: Pick<HTMLAttributes<HTMLDivElement>, "onPointerDownCapture" | "onClick">;
  inputProps: Pick<TextareaHTMLAttributes<HTMLTextAreaElement>, "inputMode">;
}

/** 손가락은 눌렀다 뗄 때 고른다. 누를 때 고르면 스크롤하려고 끌 때마다 선택이 바뀐다. 손잡이를 끄는 일은 `useGridPointer`가 한다. */
export function useTouch({ editor, input: box }: GridContext, input: GridInput, pointer: GridPointer): GridTouch {
  const { isEditing } = input;
  const [isTouch, setIsTouch] = useState(false);
  const pressed = useRef<Element>(null);
  const lastTap = useRef<{ cell: CellRef; time: number }>(null);

  // 앱의 버튼도 누른 뒤에 포커스를 표로 돌려준다. 표 밖을 누를 때부터 알아야 그때 화면 키보드가 뜨지 않는다.
  useEffect(() => {
    const onPress = (event: PointerEvent) => setIsTouch(isFinger(event));
    document.addEventListener("pointerdown", onPress, true);
    return () => document.removeEventListener("pointerdown", onPress, true);
  }, []);

  // 화면 키보드가 올라오면 고치는 칸을 가리지 않은 곳으로 옮긴다.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!isEditing || !viewport) return;
    let { scale } = viewport;
    const onResize = () => {
      // 두 손가락으로 확대할 때도 온다. 그때 옮기면 보려던 곳에서 끌려온다.
      if (viewport.scale === scale) {
        input.reveal();
        // 키보드가 표를 통째로 가렸으면 페이지를 움직여야 보인다.
        box.current!.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
      scale = viewport.scale;
    };
    viewport.addEventListener("resize", onResize);
    return () => viewport.removeEventListener("resize", onResize);
  });

  function onClick(event: MouseEvent): void {
    // `click`의 `pointerType`은 WebKit에서 틀린다. `pointerdown`에서 안 것을 쓴다.
    if (!isTouch || pointer.hasDragged.current) return;
    const whole = pressed.current && wholeOf(pressed.current);
    if (!whole || !input.commit()) return;
    pointer.press(event, whole);
    const { active } = getSelection(editor);
    const last = lastTap.current;
    const isSecond =
      last !== null && event.timeStamp - last.time < DOUBLE_TAP && last.cell.row === active.row && last.cell.col === active.col;
    lastTap.current = whole === "none" && !isSecond ? { cell: active, time: event.timeStamp } : null;
    if (!isSecond) return;
    // 이미 포커스가 있는 칸은 속성을 바꿔도 화면 키보드가 오르지 않는 기기가 있다. 뗐다가 `startEdit`이 다시 준다.
    box.current!.setAttribute("inputmode", "text");
    box.current!.blur();
    input.startEdit();
  }

  return {
    isTouch,
    rootProps: {
      onPointerDownCapture(event) {
        pressed.current = event.target as Element;
      },
      onClick,
    },
    // 고르기만 할 때는 화면 키보드를 부르지 않는다.
    inputProps: { inputMode: isTouch && !isEditing ? "none" : undefined },
  };
}
