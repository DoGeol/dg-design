# @dg-design/sheet

## 0.2.1

### Patch Changes

- 894cb57: - 기본 행 높이를 손으로 정한 파일을 고쳐 받아도 그 표시가 남는다. 전에는 Excel이 높이를 글꼴에 맞춰 되돌릴 수 있었다
  - 세로로 스크롤할 때 이미 그린 행을 다시 그리지 않는다

## 0.2.0

### Minor Changes

- a900e7b: - `setFormat` accepts `{ numberFormat: { kind: "text" } }`. Cells with this format keep what you type, so `1,234` or `1e5` no longer turns into a number, also after saving and opening the file. `getFormat` reports the same kind as `"text"` instead of `"other"`.
  - `SheetGrid` has `cornerLabel`, the screen reader name of the top left cell that selects everything.

## 0.1.0

### Minor Changes

- d0557a7: First release. A small spreadsheet for React that opens an xlsx file, edits it and saves it again, with no runtime dependency except React.
  
  - `SheetGrid` draws the grid. Commands such as `setCell`, `mergeCells`, `insertRows`, `setFormat` and `undo` are plain functions, so the app builds its own toolbar.
  - `readXlsx` and `writeXlsx` keep values, merged cells, cell formats, row heights and column widths. Formulas are saved as their last values. Charts, images, conditional formats and similar content are left out, and `getDropped` lists them.
  - `@dg-design/sheet/core` has everything except the grid. It does not import React and runs in Node.
  - Not checked yet in real Excel, with a Korean input method, on phones, with a screen reader or in Firefox.
