---
"@dg-design/react": minor
---

Show overlays inside full screen elements and native `<dialog>` elements, and make confirm dialogs safer.

- Lists, menus, popovers, tooltips, dialogs, and sheets that open inside a full screen element or a modal `<dialog>` are attached there. Before, they were hidden behind it.
- `Dialog.Content` and `Sheet.Content` with `role="alertdialog"` no longer close when you press outside.

Check when you upgrade:

- To let an `alertdialog` close on an outside press again, set `closeOnOverlayClick` on `Root`.
- With `closeOnOverlayClick={false}`, focus stays in the input when you press outside, so the on-screen keyboard stays open.
