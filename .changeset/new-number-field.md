---
"@dg-design/react": minor
---

Add `NumberField` (`@dg-design/react/number-field`), a one-line input whose value is `number | null`.

- `onValueChange` runs when the user leaves the field or presses Enter, not on each keystroke.
- A number outside `min` and `max` changes to the nearest allowed value. Extra decimals are rounded to the digits of `step`. Text that is not a number stays in the field with an error and blocks form submission.
- Values show thousands separators by default. Set `grouping={false}` for years, pixels, and ID numbers.
- If the user types a number that is too large and presses Save at once, the corrected value is submitted. For actions that cannot be undone, show a confirmation or check the limit in your app.
