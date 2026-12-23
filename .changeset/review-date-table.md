---
"@dg-design/react": minor
---

Fix the DatePicker, DateRangePicker, DataTable, and Table findings from the full design system review.

New props:

- `DatePicker`, `DateRangePicker`: `error` shows a message on the closed field, `messages` replaces the built-in text, and `hourCycle` picks 12 or 24 hour time. `required` now shows a mark, tells assistive technology, and blocks an empty value.
- `DataTable`: `emptyText`, `loading`, `locale` for sorting and filtering, and `labels` for the built-in control names.

Fixes:

- DatePicker: typed dates move the calendar, more locale formats parse, presets and typed text stay in sync, a rejected value explains why on the closed field, form reset and `disabled` work, and the panel no longer closes when an unchanged input loses focus.
- DateRangePicker: the first click shows as the start, and you can drag either end.
- DataTable: pinned columns no longer cover the middle columns on narrow screens, empty values sort last in both directions, filters look like other fields, long cells and focused cells stay visible, and the result count is announced.
- Table: Korean words no longer break in the middle of a cell, and only body rows change color on hover.
- `@internationalized/date` is now `^3.12.4`, so an app with a newer 3.x shares one copy.

Behavior changes to check when you upgrade:

- Date and time: picking a day no longer fills in 00:00. Type a time before you apply.
- Date range: one click and Apply no longer saves a one-day range. Click the same day twice.
- DatePicker inside `Field.Root required` now rejects an empty value. Pass `required={false}` to opt out.
- DatePicker `id` is now the id of the trigger. It was `{id}-trigger`.
- DatePicker default error texts changed, and the calendar arrows use `aria-disabled` at the ends.
- DataTable: `undefined` for `sort`, `filters`, or `selectedKeys` means uncontrolled. Pass `null`, `{}`, or `[]` to clear.
- DataTable releases pinned columns when less than 120px is left beside them.
- A DataTable with filters always renders one `role="status"` element.
