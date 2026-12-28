---
"@dg-design/sheet": minor
---

- `setFormat` accepts `{ numberFormat: { kind: "text" } }`. Cells with this format keep what you type, so `1,234` or `1e5` no longer turns into a number, also after saving and opening the file. `getFormat` reports the same kind as `"text"` instead of `"other"`.
- `SheetGrid` has `cornerLabel`, the screen reader name of the top left cell that selects everything.
