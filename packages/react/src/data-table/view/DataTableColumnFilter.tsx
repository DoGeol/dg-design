import * as React from "react";

import { Button } from "../../button/Button";
import { RadioGroup } from "../../radio-group/RadioGroup";
import { Sheet } from "../../sheet/Sheet";
import { TextField } from "../../text-field/TextField";
import type { DataTableFilter, DataTableLabels } from "../model/data-table-model";
import { DataTableHeaderPanel } from "./DataTableHeaderPanel";

type DataTableColumnFilterProps = {
  header: string;
  filter: DataTableFilter;
  value: string;
  labels: DataTableLabels;
  /** 창 안에 보일 결과 건수. 불러오는 중이면 null. */
  result: string | null;
  /** 좁으면 목록이 되는 표. 열 이름이 사라지므로 버튼에 이름을 함께 그린다. */
  named: boolean;
  onChange: (value: string) => void;
};

/** 머리글의 깔때기 버튼과 그 창. 입력·선택은 바로 표에 반영하고 창은 열어 둔다. */
export function DataTableColumnFilter({ header, filter, value, labels, result, named, onChange }: DataTableColumnFilterProps): React.ReactElement {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const name = labels.filter(header);
  const options = filter === "text" ? undefined : filter.options;
  const shown = options?.find((option) => option.value === value)?.label ?? value;
  const label = value ? `${name}: ${shown}` : name;
  const trigger = {
    className: "dds-data-table__filter",
    "aria-label": label,
    "data-filtered": value ? "" : undefined,
    children: (
      <>
        <FunnelIcon />
        {named ? <span className="dds-data-table__filter-name">{label}</span> : null}
      </>
    ),
  };

  return (
    <DataTableHeaderPanel name={name} trigger={trigger} inputRef={inputRef}>
      {(sheet) => (
        <>
          {options ? (
            <div className="dds-data-table__filter-options">
              <RadioGroup.Root aria-label={name} value={value} onValueChange={onChange}>
                {[{ value: "", label: labels.filterAll }, ...options].map((option) => (
                  <RadioGroup.Item key={option.value} ref={option.value === value ? inputRef : undefined} value={option.value}>{option.label}</RadioGroup.Item>
                ))}
              </RadioGroup.Root>
            </div>
          ) : (
            // type="search"는 Escape가 글자를 지우면서 창까지 닫는다.
            <TextField ref={inputRef} aria-label={name} placeholder={name} autoComplete="off" value={value} onChange={(event) => onChange(event.target.value)} />
          )}
          <div className="dds-data-table__filter-footer">
            {/* Sheet가 열리면 표의 status가 inert라 여기서 알린다. Popover에서는 표의 status가 읽혀 겹치지 않게 뺀다. */}
            <span role={sheet ? "status" : undefined} className="dds-data-table__filter-result">{result}</span>
            <Button
              size="small"
              intent="neutral"
              variant="ghost"
              disabled={!value}
              onClick={(event) => {
                onChange("");
                // 비활성이 된 버튼에 포커스가 남으면 창 밖으로 빠진다.
                event.currentTarget.closest(".dds-data-table__filter-panel")?.querySelector("input")?.focus();
              }}
            >
              {labels.filterClear}
            </Button>
            {sheet ? <Sheet.Close asChild><Button size="small">{labels.filterDone}</Button></Sheet.Close> : null}
          </div>
        </>
      )}
    </DataTableHeaderPanel>
  );
}

/** 공개 FilterIcon은 사진 필터(겹친 원)라 깔때기는 로컬로 둔다. 걸린 필터는 CSS가 속을 채운다. */
function FunnelIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 3h11L9.4 8.1v4.6l-2.8-1.4V8.1z" />
    </svg>
  );
}
