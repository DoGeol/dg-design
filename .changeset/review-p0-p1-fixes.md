---
"@dg-design/react": patch
---

Fix the P0 and P1 findings from the full design system review.

- Checkbox, Switch: clicking an item inside a scroll area no longer scrolls the page or Dialog away.
- DatePicker, DateRangePicker: typing a full date works in year-first locales such as ko-KR and ja-JP, Escape discards typed text, long values wrap, and the mobile sheet scrolls as one area. The selected day shows a visible focus ring.
- Select, MultiSelect, DropdownMenu, ContextMenu, DatePicker: long panels shrink to the space left on screen and scroll inside.
- MultiSelect: Enter during IME composition no longer creates or selects a tag.
- TextField: a conditional `prefix` or `suffix` keeps focus and value. Passing either prop, even as `undefined` or `null`, now renders the wrapper, so `className` goes to the wrapper instead of the input.
- PropertyField: rows keep the label and value on one line when imported from the subpath only.
- Dialog, Sheet: single-column work panels no longer overlap, and `Sheet.Handle` sits on the correct edge.
- Tabs: a long list scrolls horizontally. The list line is now a background, not `border-bottom`.
- Pagination: items wrap on narrow screens.
- DataTable: when any column has a `width`, columns no longer grow with their content, and long cells and headers truncate. Columns without `width` then share the remaining space equally, with a 120px minimum, so give long columns a `width`. Tables with no `width` at all still size to content, except with `virtual`.
- Avatar, List: images and actions no longer paint over sticky toolbars and pinned columns. If you overlap avatars yourself, `Avatar.Badge` now sits behind the next avatar.
- Button, Calendar, NotificationBadge, Pagination, Progress, RadioGroup, Skeleton, Slider, Spinner, Switch, Tabs: shapes and states are visible in Windows high contrast mode.
- Docs: the Tailwind layer order is `@layer theme, base, dds, components, utilities;`. Apps that copied the old order, with `dds` first, must change that line.
