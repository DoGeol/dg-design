---
"@dg-design/react": minor
---

- `DataTable` has `hideCaption`: the table name is hidden on screen and still read by screen readers. Use it when a heading right above says the same thing.
- `DataTable` and `Table.Root` have `flush`: no outer padding on the first and last cells, so text lines up with the page heading. Use it where the page and the table share the same background.
- `NumberField` and `ColorField` have `messages`. Change only the texts you need. `NumberField`: `invalid`, `required`, `corrected`. `ColorField`: `invalid`, `required`, `pick`, `pickEmpty`.
- In Korean, Japanese and Chinese, the accessible name of a day in the `DatePicker` and `DateRangePicker` calendar now has a space after the day number ("2026년 11월 1 일 일요일"), so it contains the number on screen as a word (WCAG 2.5.3). If your tests find a day by its full name, update that name.
