---
"@dg-design/react": minor
---

Update a toast in place.

- `toast()` returns `{ update, close }`. Use `loading: true` for work in progress, then call `update` with the result.
- If the user closed the progress toast, the final result appears as a new toast.
- `CodeBlock` shows "복사 실패" on the copy button when copying fails.
- A toast does not close by itself while its button has focus and the user is in another window.

Check when you upgrade:

- `toast()` used to return `void`. Code such as `useEffect(() => toast({ ... }), [])` is now a type error. Wrap the call in braces.
- `role="status"` and `role="alert"` moved from the toast to its text. Tests that look for the close button inside that role need a new selector.
