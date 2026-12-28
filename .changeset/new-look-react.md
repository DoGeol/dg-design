---
"@dg-design/react": minor
---

A new look: surfaces have real height, controls line up, and things move with a spring. Upgrade together with `@dg-design/tokens` 0.15.0. If you saved the CSS from `createTheme`, generate it again, or inputs and outline buttons lose their background and overlays open without motion.

**Sizes that changed on desktop.** Controls with the same `size` name now have the same height: 28, 32, 40 and 48.

- `Button`, `ButtonGroup`, `Pagination`: `small` 36 → 32. `Button` `large` 52 → 48. Mobile density keeps `Button` at 36 and 52.
- `TextField`, `TextArea`, `Select`, `MultiSelect`, `DatePicker`: new `small` (32), `large` 52 → 48. Mobile density keeps 56 and 52.
- `RadioGroup` segmented: 24, 28, 36, 44 → 28, 32, 40, 48.
- `Checkbox` and `RadioGroup` medium marks 16 → 18, `Switch` medium 32×20 → 36×22, `FilterChip` medium 24 → 28, `Badge` 16, 20, 24 → 18, 22, 26, `Progress` 6 → 8.

To go back, install `@dg-design/react` 0.36.0 and `@dg-design/tokens` 0.14.0 together.

**Looks.**

- Buttons and inputs are raised, switches and segmented controls sit in a groove, cards have a soft shadow, and dialogs, menus and toasts float. All shadows are gray.
- Inputs show hover with a shadow instead of a darker border. Focus is the same 2px as before.
- `Toast` uses the floating panel surface. The icon carries the intent color. With `icon={null}` nothing else shows the intent, so say it in the title.
- `DataTable` paints its own surface, so the header and pinned columns no longer stand out on a gray page.
- `PropertyField.Group` draws a card in both densities. Take it out of any `Card` you wrapped around it.
- `SaveStatus` is a small pill with a soft background for each state. It is 24px high and about 16px wider.
- `ResizeHandle` shows a raised grip on a groove. It still takes 4px in the layout.
- `Tooltip`, `Spinner` and `Separator` follow the same light. `Icon` strokes are more even across 16, 20 and 24.
- Labels and buttons use weight 600 instead of 700. Badges and table headers use 500.

**Motion.**

- Menus, popovers and select panels open from the trigger. Dialogs, toasts, switches, check marks, segmented controls and tab underlines use a spring. Closing still takes 150ms. With reduced motion only fades remain.
- `Checkbox` and `RadioGroup` now animate in Safari when the label is clicked.

Set the page background to `--dds-color-bg-layer-base` to see cards lift off the page. `--dds-color-bg-layer-default` still works.
