import { expect, it } from "vitest";
import { type EditMode, keyAction } from "./key-map";

/** `Ctrl+Shift+End` 꼴로 준다. */
function press(keys: string, mode?: EditMode, code = "") {
  const parts = keys.split("+");
  const key = parts.pop()!;
  const has = (name: string) => parts.includes(name);
  return keyAction({ key, code, shiftKey: has("Shift"), ctrlKey: has("Ctrl"), metaKey: has("Meta"), altKey: has("Alt") }, mode);
}
const move = (rows: number, cols: number, extend = false) => ({ type: "move", rows, cols, extend });

it("고르기만 할 때의 키", () => {
  expect(press("ArrowUp")).toEqual(move(-1, 0));
  expect(press("Shift+ArrowRight")).toEqual(move(0, 1, true));
  expect(press("PageUp")).toEqual({ type: "page", direction: -1, extend: false });
  expect(press("Shift+PageDown")).toEqual({ type: "page", direction: 1, extend: true });
  expect(press("Ctrl+Home")).toEqual({ type: "corner", end: false, extend: false });
  expect(press("Meta+Shift+End")).toEqual({ type: "corner", end: true, extend: true });
  for (const key of ["Enter", "Shift+Enter", "Alt+Enter", "F2"]) expect(press(key)).toEqual({ type: "edit" });
  for (const key of ["Delete", "Backspace"]) expect(press(key)).toEqual({ type: "clear" });
  for (const mod of ["Ctrl", "Meta"]) {
    expect(press(`${mod}+a`)).toEqual({ type: "select-all" });
    expect(press(`${mod}+z`)).toEqual({ type: "undo" });
    expect(press(`${mod}+Shift+Z`)).toEqual({ type: "redo" });
    expect(press(`${mod}+y`)).toEqual({ type: "redo" });
  }
});

it("한글 자판에서도 단축키가 듣는다", () => {
  expect(press("Meta+ㅋ", undefined, "KeyZ")).toEqual({ type: "undo" });
  expect(press("Ctrl+ㅁ", undefined, "KeyA")).toEqual({ type: "select-all" });
  // Dvorak처럼 자리가 다른 자판은 글자를 따른다.
  expect(press("Ctrl+z", undefined, "Slash")).toEqual({ type: "undo" });
});

it("표가 쓰지 않는 키는 브라우저에 맡긴다", () => {
  const keys = ["Tab", "Shift+Tab", "Escape", "a", "Home", "Ctrl+c", "Meta+v", "Ctrl+Alt+z", "Alt+ArrowLeft", "Meta+ArrowLeft", "Shift+Delete", "Ctrl+s"];
  for (const key of keys) expect(press(key), key).toBeNull();
});

it("편집 중의 키", () => {
  for (const mode of ["type", "edit"] as const) {
    expect(press("Enter", mode)).toEqual(move(1, 0));
    expect(press("Shift+Enter", mode)).toEqual(move(-1, 0));
    expect(press("Tab", mode)).toEqual(move(0, 1));
    expect(press("Shift+Tab", mode)).toEqual(move(0, -1));
    expect(press("Escape", mode)).toEqual({ type: "cancel" });
    expect(press("Home", mode)).toEqual({ type: "caret", end: false, extend: false });
    expect(press("Shift+End", mode)).toEqual({ type: "caret", end: true, extend: true });
    for (const key of ["PageUp", "PageDown"]) expect(press(key, mode)).toEqual({ type: "stay" });
    for (const key of ["Backspace", "Delete", "Ctrl+a", "Meta+z", "F2", "Ctrl+Home", "Shift+ArrowLeft", "Ctrl+ArrowLeft"])
      expect(press(key, mode), key).toBeNull();
  }
  expect(press("ArrowLeft", "type")).toEqual(move(0, -1));
  for (const key of ["Ctrl+s", "Meta+Shift+S"]) expect(press(key, "type")).toEqual({ type: "commit" });
  expect(press("Meta+ㄴ", "edit", "KeyS")).toEqual({ type: "commit" });
  expect(press("ArrowLeft", "edit")).toBeNull();
});
