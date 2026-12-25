import type { FormEvent } from "react";
import {
  type CommandResult,
  type Editor,
  deleteColumns,
  deleteRows,
  getSelection,
  insertColumns,
  insertRows,
  mergeCells,
  selectColumns,
  selectRows,
  setColumnWidth,
  setRowHeight,
  unmergeCells,
} from "@dg-design/sheet";

export interface ToolsProps {
  editor: Editor;
  /** 치던 글자를 확정한 뒤 명령을 돌리고, 거절되면 까닭을 보인다. */
  run: (command: () => CommandResult | void) => void;
}

const LINES = {
  row: { name: "행", size: "높이", initial: 32, max: 546, insert: insertRows, remove: deleteRows, selectLines: selectRows, resize: setRowHeight },
  col: { name: "열", size: "너비", initial: 120, max: 1785, insert: insertColumns, remove: deleteColumns, selectLines: selectColumns, resize: setColumnWidth },
};

/** 고른 행이나 열에 하는 일. 명령에 줄 번호를 주지 않으면 고른 줄이다. */
export function LineTools({ editor, run, axis }: ToolsProps & { axis: "row" | "col" }) {
  const { name, size, initial, max, insert, remove, selectLines, resize } = LINES[axis];

  function selectWhole(): void {
    // 병합까지 넓힌 `range`를 쓰면 고르지 않은 줄까지 잡힌다.
    const { anchor, focus } = getSelection(editor);
    selectLines(editor, Math.min(anchor[axis], focus[axis]), Math.abs(anchor[axis] - focus[axis]) + 1);
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const px = Number(new FormData(event.currentTarget).get("px"));
    run(() => resize(editor, px));
  }

  return (
    <div role="group" aria-label={name}>
      <span>{name}</span>
      <button aria-label={`${name} 넣기`} onClick={() => run(() => insert(editor))}>
        넣기
      </button>
      <button aria-label={`${name} 지우기`} onClick={() => run(() => remove(editor))}>
        지우기
      </button>
      <button aria-label={`${name} 전체 고르기`} onClick={() => run(selectWhole)}>
        전체 고르기
      </button>
      <form onSubmit={submit}>
        <label>
          {size}(px){" "}
          <input name="px" type="number" min={1} max={max} required defaultValue={initial} aria-label={`${name} ${size}(px)`} />
        </label>
        <button aria-label={`${name} ${size} 적용`}>적용</button>
      </form>
    </div>
  );
}

export function MergeTools({ editor, run }: ToolsProps) {
  return (
    <div role="group" aria-label="병합">
      <button onClick={() => run(() => mergeCells(editor))}>셀 병합</button>
      <button onClick={() => run(() => unmergeCells(editor))}>병합 해제</button>
    </div>
  );
}
