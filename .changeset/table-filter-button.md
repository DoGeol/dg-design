---
"@dg-design/react": minor
---

Move DataTable column filters from always-open header inputs to a filter button in the header.

- The button opens a popover, or a bottom sheet in mobile density. Changes apply right away. The header is shorter: 49px instead of 79px on desktop.
- An active filter shows a filled icon, and its value is part of the button name.
- `filter`, `filters`, `defaultFilters`, and `onFiltersChange` work as before. `labels` adds `filterClear` and `filterDone`.
- The skill guide has an example with a filter bar above the table and says when to use each one.
- In RTL, table cells and captions align with their headers.

Check when you upgrade:

- Tests that look for a search box or a select in the table header need to open the filter button first.
- Give a column that has both sorting and a filter at least 130px.
