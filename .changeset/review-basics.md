---
"@dg-design/react": minor
---

Fix the Button, feedback, list, and navigation findings from the full design system review. Requires `@dg-design/tokens` 0.14.0 or later.

New API:

- `Button variant="outline"`, visible on neutral weak surfaces.
- `Pagination.Previous` and `Pagination.Next`: `asChild`, for router links and buttons.

Fixes:

- Button: keyboard focus stays while loading, a disabled `asChild` link no longer navigates, long labels wrap, and small and medium buttons get a 44px touch area in mobile density.
- Switch and Slider: the track has a clear edge in both themes.
- Alert, StatePanel, SaveStatus, Badge, Breadcrumb, and List: long text stays inside, and narrow rows keep the title readable.
- List: disabled rows look disabled, and the current row keeps its color on hover.
- TableOfContents: the current item is correct after a link click and stays in view.
- ResizeHandle: Escape cancels a drag, a second finger no longer moves it, and disabling it stops the drag.
- Progress, NotificationBadge: `NaN` and negative values are handled. Progress no longer looks 40% done with reduced motion.
- CodeBlock: the copy button is named by its own label, and an error thrown in `onCopy` is not reported as a failed copy.
- Hover colors no longer stick after a tap.

Behavior changes to check when you upgrade:

- A loading Button uses `aria-disabled` instead of `disabled`. Tests that use `toBeDisabled()` need a change.
- Alert `title` and `description` render as `div`, not `p`.
- Breadcrumb links are 24px tall, or 44px on touch and in mobile density.
- List rows without a leading item start 8px further left.
- ResizeHandle keeps `aria-valuenow` unchanged when the app does not update `value`.
