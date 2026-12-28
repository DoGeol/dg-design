import {
  type CSSProperties,
  type Ref,
  forwardRef,
  useCallback,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import { activeSheet, subscribe } from "../../editor/editor";
import { getSelection } from "../../editor/selection";
import { cellName, columnName } from "../../model/address";
import { findMerge } from "../../model/merges";
import type { CommandErrorCode, Editor, Fail } from "../../model/types";
import { useGridInput } from "../input/use-grid-input";
import { colAxis, rowAxis, spanPx } from "../layout/axis";
import { visibleRows } from "../layout/visible-cells";
import { useGridPointer } from "../pointer/use-grid-pointer";
import { useTouch } from "../touch/use-touch";
import { Overlay, boxOf } from "./Overlay";
import { Row, cellId } from "./Row";
import type { GridContext } from "./types";
import { useViewport } from "./use-viewport";
import "./sheet.css";

/** 앱이 버튼에서 부르는 것. */
export interface SheetGridHandle {
  /** 치던 글자를 확정한다. 거절되면 false. 받기·저장 앞에 부른다. */
  commitEdit(): boolean;
  /** 앱의 버튼을 누른 뒤 표로 돌아간다. */
  focus(): void;
  /** `select`로 고른 칸이 보이게 스크롤한다. */
  reveal(): void;
}

export interface SheetGridProps {
  editor: Editor;
  className?: string;
  /** 높이는 앱이 준다. */
  style?: CSSProperties;
  /** 표의 이름. */
  "aria-label"?: string;
  /** 왼쪽 위 모서리 칸의 이름. 누르면 전체가 선택되는 칸이다. 화면에는 보이지 않고 화면 낭독기가 읽는다. */
  cornerLabel?: string;
  /** 표 안의 키와 붙여넣기가 거절됐을 때. */
  onReject?: (failure: Fail<CommandErrorCode>) => void;
  ref?: Ref<SheetGridHandle>;
}

/** 지금 선택과, 문서가 바뀔 때마다 느는 수. */
function useEditorState(editor: Editor) {
  const version = useRef(0);
  const watch = useCallback(
    (notify: () => void) => {
      // 처음 그린 뒤 구독하기 전에 바뀐 문서를 놓치지 않는다.
      version.current++;
      return subscribe(editor, ({ type }) => {
        if (type === "document") version.current++;
        notify();
      });
    },
    [editor],
  );
  const read = () => getSelection(editor);
  return { selection: useSyncExternalStore(watch, read, read), version: version.current };
}

// React 18의 함수 부품은 `ref`를 prop으로 받지 못한다.
export const SheetGrid = forwardRef<SheetGridHandle, SheetGridProps>(function SheetGrid(
  { editor, className, style, "aria-label": label, cornerLabel, onReject },
  ref,
) {
  const gridId = useId();
  const { selection, version } = useEditorState(editor);
  const { workbook } = editor;
  const sheet = activeSheet(editor);
  const { active, range } = selection;

  const rows = useMemo(() => rowAxis(sheet), [sheet, version]);
  const cols = useMemo(() => colAxis(sheet), [sheet, version]);
  const { corner, window, ...viewport } = useViewport(sheet, rows, cols);
  const drawnRows = useMemo(() => visibleRows(sheet.merges, window), [sheet, version, window]);
  const drawnCols = Array.from({ length: window.c2 - window.c1 + 1 }, (_, i) => window.c1 + i);

  const activeCell = findMerge(sheet.merges, active.row, active.col) ?? { r1: active.row, c1: active.col, r2: active.row, c2: active.col };
  const grid: GridContext = {
    ...viewport,
    editor,
    sheet,
    selection,
    activeBox: boxOf(rows, cols, activeCell),
    rows,
    cols,
    input: useRef<HTMLTextAreaElement>(null),
    guide: useRef<HTMLDivElement>(null),
    onReject,
  };
  const input = useGridInput(grid);
  const pointer = useGridPointer(grid, input);
  const touch = useTouch(grid, input, pointer);

  // 손잡이는 한 번만 만든다. 그릴 때마다 새로 주면 `ref={setState}`로 받은 앱이 끝없이 다시 그린다.
  const latest = useRef(input);
  useLayoutEffect(() => {
    latest.current = input;
  });
  useImperativeHandle(
    ref,
    () => ({
      commitEdit: () => latest.current.commit(),
      focus: () => latest.current.focus(),
      reveal: () => latest.current.reveal(),
    }),
    [],
  );

  return (
    <div
      ref={grid.root}
      className={className ? `sheet ${className}` : "sheet"}
      style={style}
      data-touch={touch.isTouch || undefined}
      {...input.rootProps}
      {...pointer.rootProps}
      {...touch.rootProps}
    >
      <div
        className="sheet-sizer"
        style={{
          width: `calc(${cols.offsets[cols.count]}px + var(--sheet-rowhead-width))`,
          height: `calc(${rows.offsets[rows.count]}px + var(--sheet-head-height))`,
        }}
      >
        <div
          id={gridId}
          role="grid"
          className="sheet-grid"
          aria-label={label}
          aria-rowcount={sheet.rowCount + 1}
          aria-colcount={sheet.colCount + 1}
          aria-multiselectable
        >
          <div role="row" aria-rowindex={1} className="sheet-head">
            <div ref={corner} role="columnheader" aria-colindex={1} className="sheet-corner">
              {cornerLabel && <span>{cornerLabel}</span>}
            </div>
            {drawnCols.map((col) => (
              <div
                key={col}
                role="columnheader"
                aria-colindex={col + 2}
                className={col >= range.c1 && col <= range.c2 ? "sheet-colhead is-selected" : "sheet-colhead"}
                style={{ left: cols.offsets[col], width: spanPx(cols, col, col) }}
              >
                {columnName(col)}
                {/* 옆 열이 좁아도 누를 자리가 남게, 경계를 두 열이 반쪽씩 갖는다. 행도 같다. */}
                <div className="sheet-col-resizer" data-resize-col={col} />
                {col > 0 && <div className="sheet-col-resizer is-previous" data-resize-col={col - 1} />}
              </div>
            ))}
          </div>
          {drawnRows.map(({ row, cells }) => {
            const isSelected = row >= range.r1 && row <= range.r2;
            return (
              <Row
                key={row}
                {...{ gridId, workbook, sheet, version, rows, cols, row, cells }}
                selectedFrom={isSelected ? range.c1 : 0}
                selectedTo={isSelected ? range.c2 : -1}
              />
            );
          })}
        </div>
        <Overlay
          range={boxOf(rows, cols, range)}
          whole={selection.whole}
          active={grid.activeBox}
          guide={grid.guide}
          isEditing={input.isEditing}
        />
        <textarea
          ref={grid.input}
          className="sheet-editor"
          rows={1}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-label={cellName(active)}
          aria-controls={gridId}
          aria-activedescendant={cellId(gridId, active.row, active.col)}
          data-editing={input.isEditing || undefined}
          {...touch.inputProps}
          {...input.inputProps}
        />
      </div>
    </div>
  );
});
