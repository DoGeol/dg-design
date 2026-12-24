---
"@dg-design/react": minor
---

Add `ColorField` (`@dg-design/react/color-field`), a text field for a `#rrggbb` color with a swatch that opens the browser color picker. Its value is `string | null`.

- `onValueChange` runs while the user picks a color, and once when the user leaves the text field or presses Enter. Use it to save the value.
- `onValueCommit` runs when the user finishes picking. It can run late or not at all, and Safari can run it many times. Use it only for tasks such as a recent colors list.
- It accepts `#abc`, uppercase letters, spaces, and a missing `#`. Text that is not a color stays in the field with an error and blocks form submission. Colors with transparency are not supported.
- If the user cancels the picker, the value goes back to the value from before the picker opened. An empty field stays empty.
- If `placeholder` is a color, the swatch shows it while the field is empty.
