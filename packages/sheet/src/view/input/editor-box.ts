import { type TextareaHTMLAttributes, useEffect, useLayoutEffect, useRef, useState } from "react";
import { editText } from "../../commands/values/input";
import { setCell } from "../../commands/values/set-cell";
import { activeSheet } from "../../editor/editor";
import { redo, undo } from "../../editor/history";
import { getSelection, setSelection } from "../../editor/selection";
import type { CellRef, SheetId, Workbook } from "../../model/types";
import { findSheet } from "../../model/workbook";
import type { GridContext } from "../grid/types";
import type { EditMode } from "./key-map";

/** 고치는 칸. 편집을 연 때의 자리다. */
interface Edit extends CellRef {
  mode: EditMode;
  workbook: Workbook;
  sheetId: SheetId;
}

/**
 * 늘 포커스를 갖는 입력 칸 하나로 편집을 열고 닫는다.
 * 조합이 끊기지 않게 요소를 다시 만들지 않고, 치는 동안 `value`를 건드리지 않는다.
 */
export function useEditorBox({ editor, selection, activeBox, root, input, reveal, onReject }: GridContext) {
  const [isEditing, setIsEditing] = useState(false);
  // 한 이벤트 안에서 확정하고 옮기므로 다시 그리기를 기다리지 않는 값이 필요하다.
  const edit = useRef<Edit>(null);
  const isComposing = useRef(false);

  const focus = () => input.current!.focus({ preventScroll: true });

  function open(mode: EditMode): void {
    if (edit.current) return;
    const { workbook } = editor;
    const { sheetId, active } = getSelection(editor);
    edit.current = { ...active, mode, workbook, sheetId };
    setIsEditing(true);
    if (mode === "edit") {
      const text = editText(workbook, activeSheet(editor), active.row, active.col);
      input.current!.value = text;
      input.current!.setSelectionRange(text.length, text.length);
    }
    focus();
    reveal(active);
  }

  function close(): void {
    edit.current = null;
    input.current!.value = "";
    setIsEditing(false);
  }

  /** 커서를 그 줄의 처음이나 끝으로 옮긴다. `extend`면 거기까지 고른다. */
  function moveCaret(toEnd: boolean, extend: boolean): void {
    const element = input.current!;
    const { value, selectionStart, selectionEnd, selectionDirection } = element;
    const [anchor, caret] = selectionDirection === "backward" ? [selectionEnd, selectionStart] : [selectionStart, selectionEnd];
    const lineEnd = value.indexOf("\n", caret);
    const to = !toEnd ? value.slice(0, caret).lastIndexOf("\n") + 1 : lineEnd < 0 ? value.length : lineEnd;
    const from = extend ? anchor : to;
    element.setSelectionRange(Math.min(from, to), Math.max(from, to), to < from ? "backward" : "forward");
    // 코드로 옮긴 커서는 브라우저가 따라가 보이지 않는다.
    // shortcut: 가장 긴 줄의 끝까지 간다. 여러 줄 가운데 짧은 줄이면 커서가 안 보일 수 있다. 불편하면 줄의 폭을 재서 맞춘다.
    element.scrollLeft = toEnd ? element.scrollWidth : 0;
  }

  /** 앱이 선택이나 문서를 바꿔 고치던 칸이 활성 셀이 아니게 됐는가. */
  function isDisplaced({ workbook, sheetId, row, col }: Edit): boolean {
    const now = getSelection(editor);
    return editor.workbook !== workbook || now.sheetId !== sheetId || now.active.row !== row || now.active.col !== col;
  }

  function commit(): boolean {
    if (edit.current && isComposing.current) {
      // 조합 중에 `value`를 비우면 IME가 쥔 글자가 다음 칸에 남을 수 있다. 포커스를 떼면 조합이 끝나고 `onBlur`가 확정한다.
      isComposing.current = false;
      input.current!.blur();
      focus();
    }
    const target = edit.current;
    if (!target) return true;
    edit.current = null;
    const { workbook, sheetId } = target;
    // 문서를 새로 열었거나 시트가 지워졌으면 넣을 곳이 없다.
    if (editor.workbook === workbook && findSheet(workbook, sheetId)) {
      const now = getSelection(editor);
      const isElsewhere = isDisplaced(target);
      if (isElsewhere) setSelection(editor, { sheetId, anchor: target, focus: target, whole: "none" });
      const result = setCell(editor, target, input.current!.value);
      if (!result.ok) {
        // 고쳐서 다시 확정할 수 있게 글자를 남긴다. 칸이 지워졌으면 남겨도 넣을 수 없다.
        const isRetryable = result.code !== "out-of-range";
        if (isRetryable) edit.current = target;
        onReject?.(result);
        if (isRetryable) return false;
      }
      if (isElsewhere) setSelection(editor, now);
    }
    close();
    return true;
  }

  useLayoutEffect(() => {
    if (edit.current && isDisplaced(edit.current)) commit();
  }, [selection]);

  // 편집기가 바뀌거나 표가 사라질 때도 친 글자를 넣는다.
  useLayoutEffect(() => () => void commit(), [editor]);

  // 툴바는 `mousedown`을 막아 포커스를 표에 두기도 한다. 그러면 `blur`가 없어, 고치던 글자가 빠진 채 명령이 돈다.
  useEffect(() => {
    if (!isEditing) return;
    const onPress = (event: PointerEvent) => {
      if (!root.current!.contains(event.target as Node)) commit();
    };
    document.addEventListener("pointerdown", onPress, true);
    return () => document.removeEventListener("pointerdown", onPress, true);
  });

  const inputProps: TextareaHTMLAttributes<HTMLTextAreaElement> = {
    style: { ...activeBox },
    // 편집은 키가 아니라 여기서 시작한다. 그래야 첫 자모부터 조합이 산다.
    onCompositionStart() {
      isComposing.current = true;
      open("type");
    },
    onCompositionEnd() {
      isComposing.current = false;
    },
    onInput({ currentTarget, nativeEvent }) {
      const { inputType } = nativeEvent as InputEvent;
      if (inputType === "historyUndo" || inputType === "historyRedo") {
        // 브라우저의 메뉴로 부른 실행 취소는 입력 칸의 옛 기록을 되돌린다. 편집을 열면 빈 글자가 칸을 지우므로 표의 것을 되돌린다.
        if (!edit.current) {
          currentTarget.value = "";
          (inputType === "historyUndo" ? undo : redo)(editor);
          return;
        }
        // 치기 시작한 것을 모두 물렸으면 편집을 연 적이 없는 것이다.
        if (edit.current.mode === "type" && !currentTarget.value) return close();
      }
      open("type");
    },
    onBlur({ currentTarget }) {
      // 다른 창으로 갔을 뿐이면 포커스가 문서에 남는다. 확정하면 돌아와 이어 친 글자가 앞의 글자를 덮어쓴다.
      if (document.activeElement === currentTarget) return;
      // 조합은 포커스와 함께 끝난다. 남겨 두면 `commit`이 포커스를 되가져온다.
      isComposing.current = false;
      commit();
    },
  };

  return { isEditing, edit, open, cancel: close, commit, focus, moveCaret, inputProps };
}
