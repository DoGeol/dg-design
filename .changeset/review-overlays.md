---
"@dg-design/react": minor
---

Fix overlay, menu, toast, and accordion defects found in a full design system review.

New:

- `DropdownMenu.Item` and `ContextMenu.Item` accept `asChild`, so a menu item can be a router link.
- `Toast` shows a status icon for `critical`, `positive`, `warning`, and `informative`. Turn it off with `icon={null}` or pass your own node.
- Add `data-dds-inert-exempt` to a direct child of `body` to keep it usable while a Dialog or Sheet is open.

Fixes:

- Popovers, menus, lists, tooltips, and hover cards follow the theme of the area that opened them.
- Tab at the end of a Popover closes it and moves to the element after the trigger. Focus no longer disappears.
- Clicking a modal backdrop while a list or menu is open closes only the list or menu.
- A click inside an iframe closes open popovers and menus. A click on a toast does not.
- Double-clicking a close button no longer activates the page behind the dialog.
- Floating panels are one step lighter than the page in dark mode.
- Menu text is 16px on touch devices, like other lists.
- Every Accordion header is reachable with Tab, and focus rings in the content are not cut off.
- Hover colors no longer stick after a tap.
- `Avatar` shows its fallback again when the image is removed, supports `loading="lazy"`, and keeps initials on one line.
- `Tabs` calls `onValueChange` once per click, and arrow keys follow the layout direction in RTL.

Check when you upgrade:

- Toasts with a status intent are 28px narrower for text. Tests that match the first icon in a toast may need a change.
- Menus are at most 24rem wide. Longer items wrap.
- Controls inside `Popover.Content`, `Dialog.Content`, and `Sheet.Content` no longer take the label, error, or required state of a `Field.Root` outside the panel.
- Pressing Tab in an open menu closes it.
- `ContextMenu` closes when its target scrolls, and its default accessible name is "메뉴".
- After you close a toast with the keyboard, focus returns to the previous element instead of `body`.
- `Avatar.Root` with `aria-label` or `aria-labelledby` now has `role="img"`. Screen readers no longer read the image `alt` or the badge inside it, so put the status in the name.
- `Avatar.Badge` is centered on the edge of the circle. If you override `right` or `bottom`, override `transform` too.
- `Tabs` no longer calls `onValueChange` when the selected tab is clicked or focused again.
