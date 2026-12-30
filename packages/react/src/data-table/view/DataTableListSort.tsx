import * as React from "react";

import { Button } from "../../button/Button";
import { ChevronDownIcon } from "../../icon/chevron-down-icon";
import { RadioGroup } from "../../radio-group/RadioGroup";
import { Sheet } from "../../sheet/Sheet";
import { columnId, type DataColumn, type DataTableLabels, type DataTableSort } from "../model/data-table-model";
import { DataTableHeaderPanel } from "./DataTableHeaderPanel";

type DataTableListSortProps<T> = {
  /** 정렬할 수 있는 열. */
  columns: readonly DataColumn<T>[];
  sort: DataTableSort;
  labels: DataTableLabels;
  onSort: (sort: DataTableSort) => void;
};

/** 좁은 목록에는 누를 머리글이 없다. 정렬할 열과 방향을 창 하나에서 고른다. */
export function DataTableListSort<T>({ columns, sort, labels, onSort }: DataTableListSortProps<T>): React.ReactElement {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const options = [
    { label: labels.sortNone, sort: null as DataTableSort },
    ...columns.flatMap((column) =>
      (["asc", "desc"] as const).map((direction) => ({ label: labels.sortOption(column.header, direction), sort: { id: columnId(column), direction } })),
    ),
  ];
  const picked = Math.max(0, options.findIndex((option) => option.sort?.id === sort?.id && option.sort?.direction === sort?.direction));
  const trigger = {
    className: "dds-data-table__list-sort",
    children: (
      <>
        {picked ? options[picked]!.label : labels.sortList}
        <ChevronDownIcon size={16} />
      </>
    ),
  };
  return (
    <DataTableHeaderPanel name={labels.sortList} trigger={trigger} inputRef={inputRef}>
      {(sheet) => (
        <>
          <div className="dds-data-table__filter-options">
            <RadioGroup.Root aria-label={labels.sortList} value={String(picked)} onValueChange={(index) => onSort(options[Number(index)]!.sort)}>
              {options.map((option, index) => (
                <RadioGroup.Item key={option.label} ref={index === picked ? inputRef : undefined} value={String(index)}>{option.label}</RadioGroup.Item>
              ))}
            </RadioGroup.Root>
          </div>
          {sheet ? <Sheet.Close asChild><Button>{labels.filterDone}</Button></Sheet.Close> : null}
        </>
      )}
    </DataTableHeaderPanel>
  );
}
