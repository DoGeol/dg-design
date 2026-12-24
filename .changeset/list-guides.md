---
"@dg-design/react": patch
---

Add three guides to the skill: "open a detail from a list", "filter by several conditions" and "process several rows".

- The detail guide has one controlled `Sheet` for the whole table, a button in the first cell, loading and failure, a confirmation dialog on top, and focus after closing.
- The filter guide has labeled `MultiSelect`, `DateRangePicker` with presets and `NumberField` filters, the applied conditions as text, reset, an empty result, and a bottom `Sheet` on mobile. Rotating the phone while typing keeps the layout and the typed text.
- The bulk guide has a sticky bar before the table, rows that cannot be processed, a confirmation dialog, partial failure, a lost response that never claims more than the reloaded list shows, and focus and scroll after it ends.
- `SKILL.md` now has a Vite 8 setting that hides only the `"use client"` build warnings, and one head script for dark mode and mobile density.
- The List and DropdownMenu references now both say to use `DropdownMenu.RadioGroup` to change a value inside a row. A new example closes the menu on select, saves once on a double click, and shows saving and failure.
- The List reference says how to wrap text that must be read in full, such as an email. The DataTable reference says to set column widths so headers do not move when rows arrive.
