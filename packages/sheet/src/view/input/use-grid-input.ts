import { type HTMLAttributes, type KeyboardEvent, type TextareaHTMLAttributes, useLayoutEffect, useRef } from "react";
import { clearRange } from "../../commands/values/clear";
import { getUsedRange } from "../../commands/values/read-values";
import { isReplayed, redo, undo } from "../../editor/history";
import { extendSelection, getSelection, moveSelection, select, selectAll } from "../../editor/selection";
import type { CellRef, CommandResult, Selection } from "../../model/types";
import type { GridContext } from "../grid/types";
import { indexAt } from "../layout/axis";
import { clipboardEvents } from "./clipboard-events";
import { useEditorBox } from "./editor-box";
import { type KeyAction, keyAction } from "./key-map";

export interface GridInput {
  isEditing: boolean;
  /** 활성 셀을 원래 글자로 고치기 시작한다. */
  startEdit(): void;
  /** 고치던 것을 확정한다. 거절돼 편집이 남으면 false. 편집 중이 아니면 할 일 없이 true. */
  commit(): boolean;
  /** 입력 칸에 포커스를 준다. */
  focus(): void;
  /** 고른 칸을 보인다. 방금 골라 아직 그리지 않았으면 그린 뒤에 보인다. */
  reveal(): void;
  rootProps: Pick<HTMLAttributes<HTMLDivElement>, "onKeyDown" | "onFocus" | "onCopy" | "onCut" | "onPaste">;
  /** 자리(`style`)와 조합·입력 이벤트. */
  inputProps: TextareaHTMLAttributes<HTMLTextAreaElement>;
}

export function useGridInput(grid: GridContext): GridInput {
  const { editor, selection, rows, root, head, reveal, onReject } = grid;
  const box = useEditorBox(grid);
  const { isEditing, commit, focus, inputProps } = box;
  const pending = useRef<{ selection: Selection; cell: CellRef }>(null);

  /** 다시 그린 뒤에 칸을 보인다. 붙여넣기가 표를 늘리면 지금의 크기로는 갈 수 없다. */
  function show(end: "active" | "focus"): void {
    const now = getSelection(editor);
    pending.current = { selection: now, cell: now[end] };
  }

  function scrollTo(cell: CellRef): void {
    const { scrollTop, scrollLeft } = root.current!;
    const { whole } = selection;
    reveal(cell);
    // 줄 전체는 그 줄 쪽으로만 스크롤한다. 끝 칸을 따라가면 표의 반대쪽 끝으로 튄다.
    if (whole === "columns" || whole === "all") root.current!.scrollTop = scrollTop;
    if (whole === "rows" || whole === "all") root.current!.scrollLeft = scrollLeft;
  }

  useLayoutEffect(() => {
    const cell = pending.current?.selection === selection ? pending.current.cell : isReplayed(editor) && selection.active;
    if (cell) scrollTo(cell);
  }, [selection]);

  function report(result: CommandResult): void {
    if (result.ok) show("active");
    else onReject?.(result);
  }

  /** 한 화면만큼 옮길 행 수. 한 행이 화면보다 커도 한 줄은 간다. */
  function pageRows(from: number, direction: 1 | -1): number {
    const height = root.current!.clientHeight - head.current.height;
    return direction * Math.max(1, Math.abs(indexAt(rows, rows.offsets[from]! + direction * height) - from));
  }

  function run(action: Exclude<KeyAction, { type: "commit" }>): void {
    const { active, anchor, focus: end } = getSelection(editor);
    switch (action.type) {
      case "edit":
        return box.open("edit");
      case "cancel":
        return box.cancel();
      case "stay":
        return;
      case "caret":
        return box.moveCaret(action.end, action.extend);
      case "clear":
        return report(clearRange(editor));
      case "select-all":
        return selectAll(editor);
      case "undo":
      case "redo":
        (action.type === "undo" ? undo : redo)(editor);
        return;
      case "corner": {
        const used = action.end ? getUsedRange(editor.workbook, getSelection(editor).sheetId) : null;
        const to = { row: used?.r2 ?? 0, col: used?.c2 ?? 0 };
        select(editor, action.extend ? { r1: anchor.row, c1: anchor.col, r2: to.row, c2: to.col } : to);
        break;
      }
      default: {
        if (!commit()) return;
        const [count, cols] =
          action.type === "page" ? [pageRows(action.extend ? end.row : active.row, action.direction), 0] : [action.rows, action.cols];
        (action.extend ? extendSelection : moveSelection)(editor, count, cols);
      }
    }
    show(action.extend ? "focus" : "active");
  }

  function onKeyDown(event: KeyboardEvent): void {
    const action = keyAction(event, box.edit.current?.mode);
    if (action?.type === "commit") {
      // 앱의 저장 단축키다. 먼저 확정해야 치던 글자가 저장에 들어간다. 거절되면 옛 값이 저장되지 않게 막는다.
      if (commit()) return;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    // 조합 중의 키는 IME의 것이다. Safari는 조합을 끝낸 뒤에 229를 보내 `isComposing`만으로는 모자라다.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (!action) return;
    event.preventDefault();
    run(action);
  }

  return {
    isEditing,
    startEdit: () => box.open("edit"),
    commit,
    focus,
    reveal: () => (getSelection(editor) === selection ? scrollTo(selection.active) : show("active")),
    rootProps: {
      onKeyDown,
      onFocus(event) {
        // Chromium의 `showModal()`은 스크롤 영역인 표 자체에 포커스를 준다. 그대로 두면 친 글자가 사라진다.
        if (event.target === event.currentTarget) focus();
      },
      ...clipboardEvents(editor, () => box.edit.current !== null, report),
    },
    inputProps,
  };
}
