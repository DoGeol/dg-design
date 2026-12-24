---
"@dg-design/react": minor
---

Add `Kbd` (`@dg-design/react/kbd`), a label that shows a key or a shortcut.

- It takes the attributes of `kbd` and has no props of its own.
- Inside a button or its tooltip, set `aria-hidden` on `Kbd` and `aria-keyshortcuts` on the button.
- For menu items, keep using `DropdownMenu.Shortcut` and `ContextMenu.Shortcut`.
