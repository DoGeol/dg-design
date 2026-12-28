---
"@dg-design/react": minor
---

- `DataTable`: `resizable` lets people change column widths by dragging the header edge, or with the arrow keys (8px a press). Double-click or Enter puts one column back. Keep the widths with `columnWidths`, `defaultColumnWidths` and `onColumnWidthsChange`, which runs once per drag. Leftover width goes to an empty cell, so other columns stay put. Touch devices show no handles.
- `DataTable`: `renderExpanded` adds an arrow to each row and shows its content underneath. Return `null` for rows that have none. `expandedKeys`, `defaultExpandedKeys` and `onExpandedKeysChange` work like row selection. It cannot be combined with `virtual`.
- New `labels`: `resizeColumn` and `expandRow`. New type `DataTableColumnWidths`.
- If you wrap `DataTable` with `Partial<Omit<DataTableProps<T>, …>>`, omit `renderExpanded` too, or the `virtual` check reports a type error.
