---
"@dg-design/react": minor
---

Upgrade together with `@dg-design/tokens` 0.16.0, or inputs lose their border and buttons lose their shadow. If you saved the CSS from `createTheme`, generate it again.

- Inputs (`TextField`, `TextArea`, `Select`, `MultiSelect`, `DatePicker`) have the same border color on all four sides. The single dark edge looked like a separate line.
- `Button` reads its gloss, edges and hover lift from tokens, so an area can use flat buttons without a class on each one. In dark mode `weak` and `outline` buttons now catch light on the top edge.
- `ToggleGroup` has `size="xsmall"` (28px), to match `xsmall` buttons and inputs in the same row.
- `StatePanel.Root` and `StatePanel.Loading` have `variant="plain"`: no background, no minimum height, aligned to the start, with a smaller title.
- The month name in the `DatePicker` and `DateRangePicker` calendar is a heading for screen readers again.
