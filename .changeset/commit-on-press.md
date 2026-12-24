---
"@dg-design/react": patch
---

`NumberField` and `ColorField` now commit the typed text when a button is pressed while the input keeps focus. The button's `onClick` and the form submit read the new value. Before, a button that does not take focus (for example, one that prevents `mousedown`) saved the old value. Pressing the label, the unit or the input itself does not commit. Dragging to select text and releasing outside the input does not commit either.
