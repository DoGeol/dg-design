import * as React from "react";

import { columnId, type DataColumn, type DataTableColumnWidths } from "../model/data-table-model";
import type { DataTableProps } from "./DataTable";
import { useTableState } from "./use-data-table-state";

/** 이보다 좁으면 머리글을 다시 잡아 늘리기 어렵다. */
export const MIN_COLUMN_WIDTH = 60;

const EMPTY_WIDTHS: DataTableColumnWidths = {};

/** 바꾼 폭을 얹은 열과, 머리글 경계가 부르는 함수. */
export function useColumnWidths<T>(props: DataTableProps<T>, columns: readonly DataColumn<T>[]) {
  const [saved, save] = useTableState(props.columnWidths, props.defaultColumnWidths, EMPTY_WIDTHS, props.onColumnWidthsChange);
  /** 끄는 동안의 폭. 놓을 때 한 번만 알린다. */
  const [draft, setDraft] = React.useState<DataTableColumnWidths | null>(null);
  const widths = draft ?? saved ?? EMPTY_WIDTHS;
  const sized = React.useMemo(
    () => columns.map((column) => {
      const width = widths[columnId(column)];
      // 저장해 둔 값을 읽어 오는 일이 많아 숫자가 아닌 것은 버린다.
      return Number.isFinite(width) ? { ...column, width: Math.max(MIN_COLUMN_WIDTH, width!) } : column;
    }),
    [columns, widths],
  );

  /** 폭이 없던 열은 지금 폭으로 굳힌다. 안 그러면 한 열을 바꿀 때 남는 폭을 나눠 갖느라 함께 움직인다. */
  function resized(id: string, width: number, header: HTMLTableRowElement): DataTableColumnWidths {
    const cells = header.querySelectorAll(":scope > th:not(.dds-data-table__select)");
    const measured = sized.flatMap((column, index) =>
      column.width === undefined ? [[columnId(column), cells[index]!.getBoundingClientRect().width]] : [],
    );
    return { ...widths, ...Object.fromEntries(measured), [id]: width };
  }

  return {
    sized: sized as readonly DataColumn<T>[],
    onResize: (id: string, width: number, header: HTMLTableRowElement) => setDraft(resized(id, width, header)),
    onResizeCommit: (id: string, width: number, header: HTMLTableRowElement) => {
      save(resized(id, width, header));
      setDraft(null);
    },
    /** 취소했거나 제자리에 놓았다. */
    onResizeEnd: () => setDraft(null),
    onResizeReset: (id: string) => {
      if (saved?.[id] === undefined) return;
      const { [id]: _, ...rest } = saved;
      save(rest);
    },
  };
}
