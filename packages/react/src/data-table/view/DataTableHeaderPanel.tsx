import * as React from "react";

import { useSheetPresentation } from "../../internal/use-sheet-presentation";
import { Popover } from "../../popover/Popover";
import { Sheet } from "../../sheet/Sheet";

type DataTableHeaderPanelProps = {
  name: string;
  trigger: React.ButtonHTMLAttributes<HTMLButtonElement>;
  inputRef: React.RefObject<HTMLInputElement | null>;
  children: (sheet: boolean) => React.ReactNode;
};

/** 머리글 버튼이 여는 창. 데스크톱은 Popover, 모바일 밀도는 하단 Sheet다. */
export function DataTableHeaderPanel({ name, trigger, inputRef, children }: DataTableHeaderPanelProps): React.ReactElement {
  const sheet = useSheetPresentation("auto");
  const [open, setOpen] = React.useState(false);
  // 열어 둔 채 밀도가 바뀌면 버튼도 새로 생긴다. Sheet는 열릴 때의 포커스로 돌아가니 새 버튼에 먼저 둔다.
  const button = { ...trigger, autoFocus: open };
  const panel = <div className="dds-data-table__filter-panel">{children(sheet)}</div>;
  return sheet ? (
    <Sheet.Root side="bottom" open={open} onOpenChange={setOpen} initialFocusRef={inputRef}>
      <Sheet.Trigger {...button} />
      <Sheet.Overlay />
      <Sheet.Content size="fit">
        <Sheet.Title>{name}</Sheet.Title>
        {panel}
      </Sheet.Content>
    </Sheet.Root>
  ) : (
    <Popover.Root placement="bottom-start" open={open} onOpenChange={setOpen} initialFocusRef={inputRef}>
      <Popover.Trigger {...button} />
      <Popover.Content aria-label={name}>{panel}</Popover.Content>
    </Popover.Root>
  );
}
