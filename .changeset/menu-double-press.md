---
"@dg-design/react": patch
---

`DropdownMenu` and `ContextMenu`: a second press on an item while the menu is closing no longer calls `onSelect` again or moves focus away from the trigger.
