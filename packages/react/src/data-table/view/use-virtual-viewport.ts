import * as React from "react";

import {
  sameRowOrder,
  type DataColumn,
  type DataTableFilters,
  type DataTableSort,
  type RowKey,
} from "../model/data-table-model";
import type { DataTableVirtual } from "./DataTable";

function visibleRange(count: number, scrollTop: number, height: number, rowHeight: number, overscan: number) {
  const visible = Math.ceil(height / rowHeight);
  // 높이가 커지거나 행이 줄면 저장한 scrollTop이 끝을 넘을 수 있다 — 마지막 화면에서 멈춘다.
  const top = Math.min(Math.floor(scrollTop / rowHeight), Math.max(0, count - visible));
  const first = Math.max(0, top - overscan);
  const end = Math.min(count, first + visible + overscan * 2 + 1);
  return { first, end };
}

/** 스크롤 영역의 실제 폭과 가로 위치에 달린 것 — 스크롤 영역 역할, 고정 열 풀기·경계선, 빈 문구 폭, 페이지에 붙일 수 있는지. */
function useViewMeasure<T>(
  scrollRef: React.RefObject<HTMLDivElement | null>,
  isVirtual: boolean,
  minPinView: number,
  columns: readonly DataColumn<T>[],
  rows: readonly T[],
) {
  const [scrollable, setScrollable] = React.useState(false);

  // 스크롤할 때마다 부르므로 표시는 상태가 아니라 속성으로 직접 단다 — 표를 다시 그리지 않는다.
  const measure = React.useCallback(() => {
    const element = scrollRef.current;
    if (!element) return;
    const { clientWidth, scrollLeft, scrollWidth } = element;
    const rowHeight = element.querySelector<HTMLElement>("tbody > .dds-data-table__row:not(.dds-data-table__skeleton-row)")?.offsetHeight;
    const pinned = clientWidth >= minPinView;
    element.style.setProperty("--dds-data-view-width", `${clientWidth}px`);
    element.toggleAttribute("data-unpinned", !pinned);
    // 표가 상자를 넘지 않을 때만 상자의 스크롤을 풀어 머리글이 페이지에 붙게 한다(data-table.css).
    element.toggleAttribute("data-fits", scrollWidth <= clientWidth + 1);
    // 불러오는 줄이 직전에 그린 행과 같은 높이로 선다.
    if (rowHeight) element.style.setProperty("--dds-data-last-row-height", `${rowHeight}px`);
    element.toggleAttribute("data-scrolled-left", pinned && scrollLeft > 0);
    element.toggleAttribute("data-scrolled-right", pinned && scrollLeft + clientWidth < scrollWidth - 1);
    if (!isVirtual) setScrollable(scrollWidth > clientWidth + 1 || element.scrollHeight > element.clientHeight + 1);
  }, [scrollRef, isVirtual, minPinView]);

  React.useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    measure();
    // 콜백에서 바로 폭을 쓰면 빈 문구의 줄 수가 같은 프레임에 표 높이를 바꿔 "ResizeObserver loop" 오류가 난다.
    let frame = 0;
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    observer?.observe(element);
    const table = element.querySelector("table");
    if (table) observer?.observe(table);
    element.ownerDocument.defaultView?.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      cancelAnimationFrame(frame);
      element.ownerDocument.defaultView?.removeEventListener("resize", measure);
    };
  }, [scrollRef, measure, columns, rows]);

  return { scrollable, measure };
}

type ViewportSource<T> = { data: readonly T[]; rowKey: RowKey<T>; loading: boolean; sort: DataTableSort; filters: DataTableFilters };

export function useVirtualViewport<T>(
  virtual: DataTableVirtual,
  rows: readonly T[],
  columns: readonly DataColumn<T>[],
  source: ViewportSource<T>,
  minPinView: number,
) {
  const isVirtual = virtual !== false;
  if (virtual && (
    !Number.isFinite(virtual.height) || virtual.height <= 0 ||
    !Number.isFinite(virtual.rowHeight) || virtual.rowHeight <= 0 ||
    (virtual.overscan !== undefined && (!Number.isInteger(virtual.overscan) || virtual.overscan < 0))
  )) {
    throw new Error("DataTable virtual requires positive height and rowHeight, and a nonnegative integer overscan.");
  }

  const scrollRef = React.useRef<HTMLDivElement>(null);
  const { scrollable, measure } = useViewMeasure(scrollRef, isVirtual, minPinView, columns, rows);
  const viewportHeight = virtual ? virtual.height : 0;
  const rowHeight = virtual ? virtual.rowHeight : 0;
  const overscan = virtual ? virtual.overscan ?? 4 : 0;
  // rows는 인라인 비교 함수만 바뀌어도 새 배열이라, 그 정체성에 걸면 부모 리렌더마다 스크롤이 맨 위로 튄다.
  // 원본의 행 순서·정렬·필터가 바뀔 때만 건다 — controlled 인라인 리터럴도 값이 같으면 유지되도록 직렬화한다.
  // 원본도 참조가 아니라 행 순서로 본다: 렌더마다 새로 만든 배열과 한 행 수정은 읽던 위치를 지킨다.
  const [orderedData, setOrderedData] = React.useState(source.data);
  if (isVirtual && !sameRowOrder(orderedData, source.data, source.rowKey)) setOrderedData(source.data);
  const sortKey = JSON.stringify(source.sort);
  const filtersKey = JSON.stringify(source.filters);
  const resetKey = React.useMemo(
    () => Symbol("DataTable viewport"),
    [orderedData, source.loading, sortKey, filtersKey, rowHeight, isVirtual],
  );
  const [scrollState, setScrollState] = React.useState({ key: resetKey, top: 0 });
  // A changed row model renders its first window immediately, before the DOM scroll reset effect runs.
  const scrollTop = scrollState.key === resetKey ? scrollState.top : 0;
  const range = virtual ? visibleRange(rows.length, scrollTop, viewportHeight, rowHeight, overscan) : { first: 0, end: rows.length };

  React.useEffect(() => {
    if (!isVirtual) return;
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [resetKey, isVirtual]);

  function onScroll(event: React.UIEvent<HTMLDivElement>) {
    measure();
    if (!virtual) return;
    const element = event.currentTarget;
    const next = visibleRange(rows.length, element.scrollTop, virtual.height, virtual.rowHeight, overscan);
    const active = element.ownerDocument.activeElement;
    if (active instanceof HTMLElement && element.contains(active)) {
      const activeRow = active.closest<HTMLTableRowElement>("tr[data-row-index]");
      const index = activeRow && Number(activeRow.dataset.rowIndex);
      if (index !== null && index !== undefined && (index < next.first || index >= next.end)) {
        element.focus({ preventScroll: true });
      }
    }
    setScrollState({ key: resetKey, top: element.scrollTop });
  }

  return { scrollRef, scrollable, range, onScroll };
}
