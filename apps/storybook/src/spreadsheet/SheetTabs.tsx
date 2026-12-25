import { type FormEvent, useLayoutEffect, useRef } from "react";
import { addSheet, getActiveSheet, getSheets, removeSheet, renameSheet, selectSheet } from "@dg-design/sheet";
import type { ToolsProps } from "./StructureTools";

export function SheetTabs({ editor, run }: ToolsProps) {
  const sheets = getSheets(editor.workbook);
  const active = getActiveSheet(editor);
  const { name } = sheets.find(({ id }) => id === active)!;

  const nameInput = useRef<HTMLInputElement>(null);

  // 시트나 이름이 바뀌면 칸을 새로 채운다. 폼을 새로 만들면 방금 누른 자리의 포커스가 사라진다.
  useLayoutEffect(() => {
    nameInput.current!.value = name;
  }, [active, name]);

  function rename(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const next = String(new FormData(event.currentTarget).get("name"));
    run(() => renameSheet(editor, active, next));
  }

  return (
    <div className="spreadsheet-sheets">
      <div role="group" aria-label="시트" className="spreadsheet-tabs">
        {sheets.map(({ id, name }) => (
          // 지금 시트를 다시 고르면 보던 칸을 떠나 A1로 간다.
          <button key={id} aria-pressed={id === active} onClick={() => id === active || run(() => selectSheet(editor, id))}>
            {name}
          </button>
        ))}
      </div>
      <div role="group" aria-label="시트 관리">
        <button onClick={() => run(() => addSheet(editor))}>시트 더하기</button>
        <button onClick={() => run(() => removeSheet(editor, active))}>시트 지우기</button>
        <form onSubmit={rename}>
          <label>
            시트 이름 <input ref={nameInput} name="name" />
          </label>
          <button>이름 바꾸기</button>
        </form>
      </div>
    </div>
  );
}
