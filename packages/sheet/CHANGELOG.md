# @dg-design/sheet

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
