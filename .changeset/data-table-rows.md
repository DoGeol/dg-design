---
"@dg-design/react": minor
---

- `DataTable` can keep its header in view. `maxHeight` scrolls inside the table, and `stickyHeader` sticks the header to the page (set `--dds-data-table-sticky-top` to the height of your fixed app bar). While a `stickyHeader` table is too wide for its container, it scrolls sideways and the header does not stick.
- `DataTable` rows can open. Give the column that holds a link `rowAction`, and a click anywhere in the row presses that link (Cmd, Ctrl and middle clicks open a new tab). To open a panel or dialog, pass `onRowOpen`; the table adds a button at the end of each row for keyboard and screen reader users. Clicks on checkboxes, buttons, menus and links inside the row, and text selection, do not open it.
- `rowLabel` sets the row name used in checkbox and open button labels, instead of `rowKey`.
- Skeleton rows now match the height of the rows they replace.
- If you wrap `DataTable` and spread `Partial<Omit<DataTableProps, ...>>`, also omit `maxHeight` and `stickyHeader`: the types allow only one of `virtual`, `maxHeight` and `stickyHeader`.
- Fixed: the spacing inside a `Select` or `MultiSelect` shown as a sheet no longer depends on the order your bundler puts the CSS in.
