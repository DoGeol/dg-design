---
"@dg-design/react": minor
---

- New `Command`: a command palette, the search window people open with a shortcut to move between screens or run actions. It filters as you type (including Korean that is still being composed), and `Command.Item asChild` turns an item into a link. Your app registers the shortcut; the usage guide has the hook.
- Tab no longer leaves an open modal. In `Dialog`, `Sheet`, and `Select`, `MultiSelect` and date pickers shown as a sheet, Tab on the last control now goes back to the first one instead of the browser's address bar. Toasts shown over the modal stay reachable. Popovers and menus still close on Tab as before.
- Fixed: in Safari, Option+Tab out of a `Popover`, date picker or table filter now closes it. Before, focus left and the panel stayed open.
- Shortcuts such as ⌘K and ⌘S pressed inside the search input of `Select` and `MultiSelect` now reach your app.
