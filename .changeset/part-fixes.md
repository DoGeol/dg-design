---
"@dg-design/react": patch
---

Fix six layout, error message and keyboard problems.

- `NumberField`, `ColorField`: while the field shows its own error, the `Field.ErrorMessage` in the same `Field.Root` is hidden and is not in `aria-describedby`. It comes back when the field error clears. Both errors now show in the same place, below the description.
- `Switch`: with `labelPlacement="start"` in a stretched row, the label is at the start and the switch is at the end. Before, both were at the end.
- `DatePicker`, `DateRangePicker`: the label height and the gaps now match `Field`, so fields side by side line up. The closed field is a few pixels shorter.
- `DataTable`: an `xsmall` button in a cell has a 44px touch area in the mobile density. Before, the cell cut it to 36px.
- `DatePicker`: a time such as `3:30` without AM or PM now asks for AM or PM. Before, it showed the same message as an empty field.
- `DropdownMenu`, `ContextMenu`: holding Enter no longer activates the first item again and again after the menu opens.
