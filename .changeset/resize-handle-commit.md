---
"@dg-design/react": minor
---

Add `onValueCommit` to `ResizeHandle` and `useResizeHandle`. Use it to save the size once instead of on every move.

- It fires once when a drag ends, and once per key press that changes the value, including key repeats.
- It does not fire when the drag is cancelled (Escape or `pointercancel`), when the value ends where it started, or on `onReset`. Save the reset value in `onReset`.
- Pressing Enter or Space during a drag now ends the drag when `onReset` is set. Before, the next pointer move continued it.
