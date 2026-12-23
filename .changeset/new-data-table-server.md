---
"@dg-design/react": minor
---

Add server mode to `DataTable`.

- `manual` renders rows exactly as you pass them. Sorting and filtering only change state and call your callbacks.
- `totalCount` sets the result count that is announced.
- `loading` keeps the current rows and shows a thin progress bar. It shows a skeleton when there are no rows, or when you pass `loading="skeleton"`.
