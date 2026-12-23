---
"@dg-design/react": minor
---

Add submenus to `DropdownMenu` and `ContextMenu`: `Sub`, `SubTrigger`, and `SubContent`.

- A submenu opens to the side. If there is no room, it opens below its trigger and covers part of the parent menu.
- Arrow keys follow the reading direction, and Escape closes one level.
- Menus with a side `placement` open below the trigger when neither side has room. Before, they went off the screen.
- A panel that was opened from another panel is hidden together with it when a scroll area hides the first one.
