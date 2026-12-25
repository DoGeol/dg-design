import type { KeyboardEvent } from "react";

/** `type`은 글자를 쳐서, `edit`는 원래 글자로 연 편집이다. 앞에서는 방향키가 확정하고 옮기고, 뒤에서는 커서를 옮긴다. */
export type EditMode = "type" | "edit";

export type KeyAction =
  | { type: "move"; rows: number; cols: number; extend: boolean }
  | { type: "page"; direction: 1 | -1; extend: boolean }
  /** `end`면 값이 든 마지막 칸, 아니면 첫 칸으로 간다. */
  | { type: "corner"; end: boolean; extend: boolean }
  /** 고치는 글자의 커서를 그 줄의 처음이나 끝으로 옮긴다. */
  | { type: "caret"; end: boolean; extend: boolean }
  /** 키를 받기만 한다. */
  | { type: "stay" }
  | { type: "select-all" | "edit" | "cancel" | "clear" | "undo" | "redo" }
  /** 키는 앱의 저장 단축키이고 표는 확정만 한다. */
  | { type: "commit" };

const ARROWS: Record<string, [rows: number, cols: number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/** 누른 자판의 글자. 한글 자판에서는 `key`가 `ㅋ`처럼 올 수 있어 자리로 읽는다. */
const letterOf = ({ key, code }: Pick<KeyboardEvent, "key" | "code">) =>
  /^[a-z]$/i.test(key) ? key.toLowerCase() : code.replace("Key", "").toLowerCase();

/** 누른 키가 할 일. null이면 브라우저에 맡긴다. 고르기만 할 때의 Tab도 그래서 표를 빠져나간다. */
export function keyAction(
  { key, code, shiftKey, ctrlKey, metaKey, altKey }: Pick<KeyboardEvent, "key" | "code" | "shiftKey" | "ctrlKey" | "metaKey" | "altKey">,
  mode?: EditMode,
): KeyAction | null {
  const isPlain = !ctrlKey && !metaKey && !altKey;
  const arrow = isPlain ? ARROWS[key] : undefined;
  if (mode) {
    const step = shiftKey ? -1 : 1;
    if (key === "Enter") return { type: "move", rows: step, cols: 0, extend: false };
    if (key === "Tab") return { type: "move", rows: 0, cols: step, extend: false };
    if (key === "Escape") return { type: "cancel" };
    if ((ctrlKey || metaKey) && !altKey && letterOf({ key, code }) === "s") return { type: "commit" };
    // macOS의 브라우저는 이 키들로 커서가 아니라 표를 스크롤한다. 맡기면 고치던 칸이 화면에서 달아난다.
    if (isPlain && (key === "Home" || key === "End")) return { type: "caret", end: key === "End", extend: shiftKey };
    if (isPlain && (key === "PageUp" || key === "PageDown")) return { type: "stay" };
    return arrow && mode === "type" && !shiftKey ? { type: "move", rows: arrow[0], cols: arrow[1], extend: false } : null;
  }
  if (arrow) return { type: "move", rows: arrow[0], cols: arrow[1], extend: shiftKey };
  // 보조 키와 함께 눌러도 연다. 브라우저에 맡기면 줄바꿈이 들어가 칸을 덮어쓴다.
  if (key === "Enter" || key === "F2") return { type: "edit" };
  if (isPlain) {
    if (key === "PageDown" || key === "PageUp") return { type: "page", direction: key === "PageDown" ? 1 : -1, extend: shiftKey };
    // Windows의 Shift+Delete는 잘라내기다.
    return (key === "Delete" || key === "Backspace") && !shiftKey ? { type: "clear" } : null;
  }
  // AltGr은 Ctrl+Alt로 온다. 글자를 치는 키다.
  if (altKey) return null;
  if (key === "Home" || key === "End") return { type: "corner", end: key === "End", extend: shiftKey };
  switch (letterOf({ key, code })) {
    case "a":
      return { type: "select-all" };
    case "z":
      return { type: shiftKey ? "redo" : "undo" };
    case "y":
      return { type: "redo" };
    default:
      return null;
  }
}
