import { type HTMLAttributes, type PointerEvent, type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import { setColumnWidth, setRowHeight } from "../../commands/size/size";
import { getSelection, setSelection } from "../../editor/selection";
import { findMerge } from "../../model/merges";
import type { CellRef, Selection } from "../../model/types";
import { boxOf } from "../grid/Overlay";
import type { GridContext } from "../grid/types";
import type { GridInput } from "../input/use-grid-input";
import { indexAt, spanPx } from "../layout/axis";
import type { Axis } from "../layout/types";

/** 끌어서 줄일 수 있는 끝(px). 더 좁으면 경계를 다시 잡기 어렵다. */
const MIN_SIZE = 8;

/** 끌기 스크롤의 빠르기(px/초). 표 밖으로 1px 멀어질 때마다 `perPx`만큼 는다. */
const SPEED = { min: 200, perPx: 15, max: 3000 };
/** 느린 프레임에서도 한 번에 미리 그려 둔 줄보다 멀리 가지 않게 하는 상한(ms). */
const MAX_FRAME = 32;

/** 손잡이는 끝 줄의 가운데나 이만큼(px) 안쪽을 잡은 것으로 친다. 손가락이 조금 흔들려도 옆 줄로 넘어가지 않는다. */
const GRIP_INSET = 22;
/** 손가락은 표가 화면 끝에 닿으면 밖으로 나갈 수 없다. 손잡이를 끌 때는 이만큼(px) 안쪽부터 스크롤한다. */
const EDGE = 24;
/** 가장자리에 있는 손잡이를 잡자마자 스크롤하지 않게, 잡은 자리에서 이만큼(px)은 더 가야 한다. */
const SLOP = 8;

/** 가장자리를 넘은 거리. 화면 끝에 붙은 표에서는 포인터가 더 나갈 수 없어 마지막 1px부터 센다. */
const beyond = (at: number, first: number, last: number) => (at < first ? at - first : Math.max(0, at - last + 1));

/** 펜도 끌면 스크롤이고 화면 키보드를 부른다. */
export const isFinger = ({ pointerType }: { pointerType: string }) => pointerType === "touch" || pointerType === "pen";

/** 이번 프레임에 갈 거리. 한 px 아래는 브라우저가 버려 멈추므로 올린다. */
const stepOf = (distance: number, ms: number) =>
  Math.sign(distance) * Math.ceil((Math.min(SPEED.min + Math.abs(distance) * SPEED.perPx, SPEED.max) * ms) / 1000);

export interface GridPointer {
  /** 머리글 경계(`data-resize-col`·`data-resize-row`)를 끄는 일도 여기서 받는다. 손가락으로 누른 칸은 `useTouch`가 고른다. */
  rootProps: Pick<
    HTMLAttributes<HTMLDivElement>,
    "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel" | "onMouseDown" | "onDoubleClick"
  >;
  /** 누른 곳을 고른다. 고치던 것은 먼저 확정해 둔다. */
  press(point: Point & { shiftKey: boolean }, whole: Whole): CellRef;
  /** 마지막에 누른 것이 끌어서 선택이나 크기를 바꿨는가. 조금만 끌면 `click`도 온다. */
  hasDragged: RefObject<boolean>;
}

type Whole = Selection["whole"];
type Point = Pick<PointerEvent, "clientX" | "clientY">;
/** 손잡이를 잡은 상태. `shift`는 손가락에서 끝 줄까지의 거리(px)다. */
interface Grip {
  start: Point;
  anchor: CellRef;
  shift: { x: number; y: number };
}
type Drag = { pointerId: number } & (
  | { type: "select"; whole: Whole; cell: CellRef; point: Point; grip?: Grip }
  | { type: "resize"; axis: "row" | "col"; line: number; from: number; size: number }
);

/** 누른 것이 무엇을 고르는가. 스크롤 막대, 표 밖의 빈 곳, 고치는 중인 입력 칸이면 null. */
export function wholeOf(target: Element): Whole | null {
  if (target.closest(".sheet-corner")) return "all";
  if (target.closest(".sheet-colhead")) return "columns";
  if (target.closest(".sheet-rowhead")) return "rows";
  // 손잡이의 누르는 영역은 옆 칸을 덮는다. 끌지 않았으면 그 아래의 칸을 누른 것이다.
  return target.closest(".sheet-cell, .sheet-handle") ? "none" : null;
}

export function useGridPointer(grid: GridContext, input: GridInput): GridPointer {
  const { editor, rows, cols } = grid;
  const drag = useRef<Drag>(null);
  /** 두 번 누르기의 `target`은 포인터를 잡아 둔 표가 된다. 그래서 칸을 눌렀는지 따로 적는다. */
  const isCellPressed = useRef(false);
  const hasDragged = useRef(false);

  const frame = useRef(0);

  /** 앱이 `zoom`이나 `transform`으로 키운 배율. 포인터의 자리는 키운 뒤의 px이고 표의 계산은 키우기 전의 px다. */
  function scaleOf(): number {
    const root = grid.root.current!;
    return root.getBoundingClientRect().width / root.offsetWidth || 1;
  }

  /** 포인터의 자리와 칸이 보이는 자리의 끝(px). 첫 칸의 왼쪽 위가 0이다. */
  function locate({ clientX, clientY }: Point) {
    const root = grid.root.current!;
    const box = root.getBoundingClientRect();
    const origin = grid.guide.current!.parentElement!.getBoundingClientRect();
    const scale = scaleOf();
    const left = root.clientLeft - (origin.left - box.left) / scale;
    const top = root.clientTop - (origin.top - box.top) / scale;
    return {
      x: (clientX - origin.left) / scale,
      y: (clientY - origin.top) / scale,
      left: left + grid.head.current.width,
      top: top + grid.head.current.height,
      right: left + root.clientWidth - 1,
      bottom: top + root.clientHeight - 1,
    };
  }

  /** 포인터 아래의 칸. 표 밖이나 머리글 위면 보이는 끝 칸이다. 보이지 않는 칸이 골라지지 않게 한다. */
  function cellAt(point: Point, shift = { x: 0, y: 0 }): CellRef {
    const { x, y, left, top, right, bottom } = locate(point);
    return {
      row: indexAt(rows, Math.min(Math.max(y + shift.y, top), bottom)),
      col: indexAt(cols, Math.min(Math.max(x + shift.x, left), right)),
    };
  }

  /** 시작은 두고 끝을 `cell`로 옮긴다. */
  function extendTo(cell: CellRef, whole: Whole, anchor = getSelection(editor).anchor): void {
    const { id: sheetId, merges } = grid.sheet;
    const merge = whole === "none" ? findMerge(merges, cell.row, cell.col) : undefined;
    // 시작한 병합 안에서 움직인 것은 그 병합 하나를 고른 것이다. 가려진 칸을 끝으로 주면 병합의 줄 일부만 고른 것이 된다.
    const isStart = merge !== undefined && merge === findMerge(merges, anchor.row, anchor.col);
    setSelection(editor, { sheetId, anchor, focus: isStart ? anchor : cell, whole });
  }

  function press(point: Point & { shiftKey: boolean }, whole: Whole): CellRef {
    const cell = cellAt(point);
    if (point.shiftKey) extendTo(cell, whole);
    else setSelection(editor, { sheetId: grid.sheet.id, anchor: cell, focus: cell, whole });
    input.focus();
    return cell;
  }

  /** 손잡이를 잡는다. 두 손잡이의 누르는 영역은 작은 범위에서 겹치므로 가까운 모서리를 고른다. */
  function grab(start: Point): Grip {
    const { range, whole } = getSelection(editor);
    const { r1, c1, r2, c2 } = range;
    const { x, y } = locate(start);
    const { left, top, width, height } = boxOf(rows, cols, range);
    const isEnd = (whole === "rows" ? 0 : x - left - width / 2) + (whole === "columns" ? 0 : y - top - height / 2) > 0;
    const inset = (axis: Axis, line: number) => Math.min(spanPx(axis, line, line) / 2, GRIP_INSET);
    return {
      start,
      anchor: isEnd ? { row: r1, col: c1 } : { row: r2, col: c2 },
      shift: {
        x: (isEnd ? left + width - inset(cols, c2) : left + inset(cols, c1)) - x,
        y: (isEnd ? top + height - inset(rows, r2) : top + inset(rows, r1)) - y,
      },
    };
  }

  function sizeAt(event: PointerEvent, { axis, from, size }: Extract<Drag, { type: "resize" }>): number {
    const moved = ((axis === "col" ? event.clientX : event.clientY) - from) / scaleOf();
    return Math.max(Math.min(MIN_SIZE, size), Math.round(size + moved));
  }

  /** 끝 칸을 포인터가 있는 곳으로 옮긴다. */
  function follow(now: Extract<Drag, { type: "select" }>): void {
    const cell = cellAt(now.point, now.grip?.shift);
    if (cell.row === now.cell.row && cell.col === now.cell.col) return;
    now.cell = cell;
    hasDragged.current = true;
    extendTo(cell, now.whole, now.grip?.anchor);
  }

  /** 포인터가 표 밖에 머무는 동안 프레임마다 스크롤한다. 머리글을 끌면 그 줄 쪽으로만 간다. */
  function scrollFrame(time: number, before = time): void {
    frame.current = 0;
    const now = drag.current;
    if (now?.type !== "select" || now.whole === "all") return;
    const { x, y, left, top, right, bottom } = locate(now.point);
    const start = now.grip && locate(now.grip.start);
    const past = (at: number, first: number, last: number, from: number | undefined) =>
      from === undefined ? beyond(at, first, last) : beyond(at, Math.min(first + EDGE, from - SLOP), Math.max(last - EDGE, from + SLOP));
    const dx = now.whole === "rows" ? 0 : past(x, left, right, start?.x);
    const dy = now.whole === "columns" ? 0 : past(y, top, bottom, start?.y);
    if (!dx && !dy) return;
    const root = grid.root.current!;
    const ms = Math.min(time - before, MAX_FRAME);
    root.scrollLeft += stepOf(dx, ms);
    root.scrollTop += stepOf(dy, ms);
    follow(now);
    frame.current = requestAnimationFrame((next) => latest.current(next, time));
  }
  // 스크롤하는 동안 다시 그려지므로 다음 프레임은 새로 그린 표의 줄로 센다.
  const latest = useRef(scrollFrame);
  useLayoutEffect(() => {
    latest.current = scrollFrame;
  });
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function endDrag(): void {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    drag.current = null;
    grid.guide.current!.hidden = true;
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>): void {
    isCellPressed.current = hasDragged.current = false;
    if (event.button !== 0 || !event.isPrimary) return;
    const target = event.target as Element;
    const { pointerId } = event;
    const resizer = target.closest<HTMLElement>("[data-resize-col], [data-resize-row]");
    const whole = wholeOf(target);
    const isGripped = isFinger(event) && target.closest(".sheet-handle") !== null;
    if (!resizer && !isGripped && (whole === null || isFinger(event))) return;
    if (!input.commit()) return;

    if (resizer) {
      const { resizeCol, resizeRow } = resizer.dataset;
      const axis = resizeCol === undefined ? "row" : "col";
      const line = Number(resizeCol ?? resizeRow);
      const from = axis === "col" ? event.clientX : event.clientY;
      drag.current = { pointerId, type: "resize", axis, line, from, size: spanPx(axis === "col" ? cols : rows, line, line) };
    } else if (isGripped) {
      const grip = grab(event);
      drag.current = { pointerId, type: "select", whole: getSelection(editor).whole, cell: cellAt(event, grip.shift), point: event, grip };
    } else {
      const cell = press(event, whole!);
      isCellPressed.current = whole === "none";
      drag.current = { pointerId, type: "select", whole: whole!, cell, point: event };
    }
    event.currentTarget.setPointerCapture(pointerId);
  }

  function onPointerMove(event: PointerEvent): void {
    const now = drag.current;
    if (now?.pointerId !== event.pointerId) return;
    // 메뉴나 대화 상자가 뜨면 떼는 이벤트가 오지 않을 수 있다.
    if (!(event.buttons & 1)) return endDrag();
    if (now.type === "select") {
      now.point = event;
      follow(now);
      frame.current ||= requestAnimationFrame((time) => latest.current(time));
      return;
    }
    // 끄는 동안은 안내선만 옮긴다. 문서는 놓을 때 한 번 바꿔 실행 취소도 한 번이다.
    const guide = grid.guide.current!;
    const edge = `${(now.axis === "col" ? cols : rows).offsets[now.line]! + sizeAt(event, now) - 1}px`;
    Object.assign(
      guide.style,
      now.axis === "col"
        ? { left: edge, top: "0px", width: "1px", height: "100%" }
        : { left: "0px", top: edge, width: "100%", height: "1px" },
    );
    guide.hidden = false;
  }

  function onPointerUp(event: PointerEvent): void {
    const now = drag.current;
    if (now?.pointerId !== event.pointerId) return;
    endDrag();
    if (now.type !== "resize") return;
    const size = sizeAt(event, now);
    // 움직이지 않았으면 부르지 않는다. 부르면 기본 크기가 숫자로 적히고 실행 취소에 남는다.
    if (size === now.size) return;
    hasDragged.current = true;
    const result = (now.axis === "col" ? setColumnWidth : setRowHeight)(editor, size, now.line);
    if (!result.ok) grid.onReject?.(result);
  }

  return {
    press,
    hasDragged,
    rootProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel(event) {
        if (drag.current?.pointerId === event.pointerId) endDrag();
      },
      onMouseDown(event) {
        // 포커스는 입력 칸에 남는다. 고치는 중인 입력 칸 안에서는 커서를 옮겨야 한다.
        if (event.target !== grid.input.current) event.preventDefault();
      },
      onDoubleClick() {
        if (isCellPressed.current) input.startEdit();
      },
    },
  };
}
