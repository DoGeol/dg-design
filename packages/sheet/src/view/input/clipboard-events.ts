import type { ClipboardEvent } from "react";
import { copy, cut, paste } from "../../commands/values/clipboard";
import type { CommandResult, Editor } from "../../model/types";

/** 표의 복사·잘라내기·붙여넣기. 편집 중에는 입력 칸의 글자를 다루게 브라우저에 맡기고, 붙여넣는 글자 끝의 줄바꿈만 뗀다. */
export function clipboardEvents(editor: Editor, isEditing: () => boolean, onPasted: (result: CommandResult) => void) {
  const take = (read: typeof copy) => (event: ClipboardEvent) => {
    if (isEditing()) return;
    event.preventDefault();
    event.clipboardData.setData("text/plain", read(editor));
  };
  return {
    onCopy: take(copy),
    onCut: take(cut),
    onPaste(event: ClipboardEvent) {
      const text = event.clipboardData.getData("text/plain");
      if (!isEditing()) {
        event.preventDefault();
        // 그림이나 파일은 글자가 비어 있다. 빈 칸을 복사해 둔 문서에 넘기면 그 빈 칸이 붙어 값을 지운다.
        if (text || !event.clipboardData.types.includes("Files")) onPasted(paste(editor, text));
      } else if (text.endsWith("\n")) {
        // Excel은 칸 하나를 복사해도 끝에 줄바꿈을 싣는다. 입력 칸은 한 줄만 보여 붙은 것을 알 수 없다.
        event.preventDefault();
        // 폐기 예정이지만 브라우저의 되돌리기 기록을 남기며 글자를 넣는 길은 이것뿐이다.
        document.execCommand("insertText", false, text.replace(/\r?\n$/, ""));
      }
    },
  };
}
