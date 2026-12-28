# @dg-design/sheet

xlsx 파일을 브라우저에서 열어 고치고 다시 받는 간소화 스프레드시트. 표(`SheetGrid`)와 명령 함수만 낸다. 툴바, 메뉴, 시트 탭은 앱이 만든다. 런타임 의존성은 React뿐이다.

0.x 버전이라 API가 바뀔 수 있다. 실제 Excel, 한글 입력기, 휴대폰, 스크린리더, Firefox에서는 아직 확인하지 못했다.

## 설치

```sh
pnpm add @dg-design/sheet
```

React 18이나 19가 필요하다. CSS는 `SheetGrid`가 불러오므로 앱의 번들러가 CSS import를 처리해야 한다.

## 사용법

```tsx
import { useRef, useState } from "react";
import {
  SheetGrid,
  type SheetGridHandle,
  createEditor,
  loadWorkbook,
  mergeCells,
  readXlsx,
  undo,
  writeXlsx,
} from "@dg-design/sheet";

export function Spreadsheet() {
  const [editor] = useState(() => createEditor());
  const [problem, setProblem] = useState("");
  const grid = useRef<SheetGridHandle>(null);

  async function open(file: File) {
    const result = await readXlsx(file);
    if (!result.ok) return setProblem(`파일을 열지 못했습니다: ${result.code}`);
    setProblem("");
    loadWorkbook(editor, result.workbook);
  }

  async function save() {
    // 치던 글자를 먼저 확정한다. 안 부르면 그 글자가 빠질 수 있다.
    if (!grid.current!.commitEdit()) return;
    const result = await writeXlsx(editor.workbook);
    if (!result.ok) return setProblem(`파일을 만들지 못했습니다: ${result.code}`);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(result.blob);
    link.download = "표.xlsx";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  }

  function merge() {
    if (!grid.current!.commitEdit()) return;
    const result = mergeCells(editor);
    setProblem(result.ok ? "" : `병합하지 못했습니다: ${result.code}`);
    grid.current!.focus();
  }

  return (
    <>
      <input
        type="file"
        accept=".xlsx"
        aria-label="파일 열기"
        onChange={({ currentTarget }) => {
          const file = currentTarget.files?.[0];
          if (file) void open(file);
        }}
      />
      <button onClick={save}>파일 받기</button>
      <button onClick={merge}>셀 병합</button>
      <button onClick={() => undo(editor)}>실행 취소</button>
      <p role="alert">{problem}</p>
      <SheetGrid
        ref={grid}
        editor={editor}
        aria-label="표"
        cornerLabel="전체 선택"
        style={{ height: 480 }}
        onReject={({ code }) => setProblem(`할 수 없는 일입니다: ${code}`)}
      />
    </>
  );
}
```

- 높이는 앱이 준다. 주지 않으면 표가 내용만큼 길어진다.
- 명령과 파일 함수는 오류를 던지지 않고 `{ ok: false, code }`를 돌려준다. 보일 문구는 앱이 정한다.
- 실행 취소 버튼을 켜고 끄는 것처럼 문서나 선택을 따라 다시 그릴 화면은 `subscribe(editor, listener)`로 알림을 받는다.
- 새 파일을 열면 앞 문서와 실행 취소 기록이 사라진다. 저장하지 않았는지 묻는 것은 앱의 일이다.

## 함수

행과 열은 0부터 세고, 범위(`{ r1, c1, r2, c2 }`)는 끝을 포함한다. 범위를 받는 명령은 범위를 안 주면 지금 선택에 한다.

| 하는 일 | 함수 |
|------|------|
| 파일 | `readXlsx` `writeXlsx` `getDropped` `createWorkbook` |
| 편집기 | `createEditor` `loadWorkbook` `subscribe` `undo` `redo` `canUndo` `canRedo` |
| 선택 | `getSelection` `select` `selectRows` `selectColumns` `selectAll` |
| 값 읽기 | `getValues` `getDisplayTexts` `getUsedRange` |
| 값 바꾸기 | `setCell` `clearRange` `copy` `cut` `paste` |
| 행·열·병합 | `insertRows` `deleteRows` `insertColumns` `deleteColumns` `mergeCells` `unmergeCells` `setRowHeight` `setColumnWidth` |
| 서식 | `getFormat` `setFormat` |
| 시트 | `getSheets` `getActiveSheet` `addSheet` `removeSheet` `renameSheet` `selectSheet` |
| 주소 | `cellName` `rangeName` `columnName` `parseCell` `parseRange` |

`setCell`은 숫자처럼 생긴 글자를 숫자로 바꾼다(`1,234` → 1234, `1e5` → 100000). 상품 코드처럼 적은 그대로 두려면 먼저 글자 형식을 준다. 이미 숫자인 칸은 형식을 줘도 값이 바뀌지 않는다.

```ts
setFormat(editor, { numberFormat: { kind: "text" } }, { r1: 0, c1: 0, r2: 99, c2: 0 });
setCell(editor, { row: 0, col: 0 }, "1,234"); // "1,234"
```

`@dg-design/sheet/core`는 `SheetGrid`를 뺀 나머지다. React를 불러오지 않아 Node나 서버에서도 쓴다.

```ts
import { readFile } from "node:fs/promises";
import { getSheets, getValues, readXlsx } from "@dg-design/sheet/core";

const result = await readXlsx(new Blob([await readFile("표.xlsx")]));
if (result.ok) {
  const [first] = getSheets(result.workbook);
  console.log(getValues(result.workbook, first!.id));
}
```

## 받는 파일에서 빠지는 것

값, 병합, 셀 서식, 행 높이와 열 너비는 남는다. 수식은 계산하지 않는다. 파일에 저장된 결과를 보이고, 받을 때 그 값으로 바꾼다. 차트, 그림, 조건부 서식, 필터, 틀 고정, 메모, 매크로 따위는 받는 파일에서 빠진다.

`getDropped(editor.workbook)`가 빠지는 것의 종류와 수를 준다. 받기 전에 사용자에게 알린다.

## 한계

| `readXlsx`의 `limits` | 기본값 |
|------|------|
| `maxFileBytes` | 100MB |
| `maxUncompressedBytes` | 256MB |
| `maxCells` | 400만 칸 |
| `historyBytes` | 64MB |

넘으면 열지 않고 `too-large`를 준다. 암호가 걸린 파일과 옛 `.xls`는 열지 못한다.

## 모양 바꾸기

색, 글자, 간격은 CSS 변수로 바꾼다. `SheetGrid`에 `className`을 주고 그 클래스에 적는다. 전체 목록은 `dist/view/grid/sheet.css`의 맨 위에 있다.

```css
.my-sheet {
  --sheet-active-border: #1550a9;
  --sheet-range-bg: rgb(21 80 169 / 0.1);
  --sheet-font: 13px/1.3 Arial, sans-serif, "Apple SD Gothic Neo", "Malgun Gothic";
}
```

`--sheet-font`를 바꿀 때는 한글 글꼴 이름을 목록에 넣는다. 없으면 큰 파일의 첫 화면이 느려진다.

툴바, 시트 탭, 오류 문구까지 갖춘 예제는 저장소의 [`apps/storybook/src/spreadsheet`](https://github.com/DoGeol/dg-design/tree/main/apps/storybook/src/spreadsheet)에 있다.
