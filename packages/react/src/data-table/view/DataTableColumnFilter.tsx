import * as React from "react";

import { Button } from "../../button/Button";
import { useSheetPresentation } from "../../internal/use-sheet-presentation";
import { Popover } from "../../popover/Popover";
import { RadioGroup } from "../../radio-group/RadioGroup";
import { Sheet } from "../../sheet/Sheet";
import { TextField } from "../../text-field/TextField";
import type { DataTableFilter, DataTableLabels } from "../model/data-table-model";

type DataTableColumnFilterProps = {
  header: string;
  filter: DataTableFilter;
  value: string;
  labels: DataTableLabels;
  /** 창 안에 보일 결과 건수. 불러오는 중이면 null. */
  result: string | null;
  onChange: (value: string) => void;
};

/** 머리글의 깔때기 버튼과 그 창. 입력·선택은 바로 표에 반영하고 창은 열어 둔다. */
export function DataTableColumnFilter({ header, filter, value, labels, result, onChange }: DataTableColumnFilterProps): React.ReactElement {
  const sheet = useSheetPresentation("auto");
  const [open, setOpen] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const name = labels.filter(header);
  const options = filter === "text" ? undefined : filter.options;
  const shown = options?.find((option) => option.value === value)?.label ?? value;
  const trigger = {
    className: "dds-data-table__filter",
    "aria-label": value ? `${name}: ${shown}` : name,
    "data-filtered": value ? "" : undefined,
    // 열어 둔 채 밀도가 바뀌면 버튼도 새로 생긴다. Sheet는 열릴 때의 포커스로 돌아가니 새 버튼에 먼저 둔다.
    autoFocus: open,
    children: <FunnelIcon />,
  };

  const panel = (
    <div className="dds-data-table__filter-panel">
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
    </div>
  );

  return sheet ? (
    <Sheet.Root side="bottom" open={open} onOpenChange={setOpen} initialFocusRef={inputRef}>
      <Sheet.Trigger {...trigger} />
      <Sheet.Overlay />
      <Sheet.Content size="fit">
        <Sheet.Title>{name}</Sheet.Title>
        {panel}
      </Sheet.Content>
    </Sheet.Root>
  ) : (
    <Popover.Root placement="bottom-start" open={open} onOpenChange={setOpen} initialFocusRef={inputRef}>
      <Popover.Trigger {...trigger} />
      <Popover.Content aria-label={name}>{panel}</Popover.Content>
    </Popover.Root>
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
