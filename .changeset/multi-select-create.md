---
"@dg-design/react": patch
---

Make new options easier to create in `MultiSelect`, and fix two layout problems.

- `MultiSelect`: with `onCreate`, Enter in the search field of the panel or the sheet selects the visible option with the same name. If there is none, it creates the option. An option that matches only in part is not selected. Without `onCreate`, Enter does nothing, as before.
- `MultiSelect`: in the sheet, when no option is visible and only the create item is left, the bottom button shows the `createLabel` text and creates the option. The sheet stays open and the button goes back to "완료". Before, the button closed the sheet and dropped the text.
- `MultiSelect`: when `createLabel` returns an empty value (`undefined`, `null`, `false` or `""`), there is no create item. Before, the item had no text.
- `List.Trailing`: a `Select` or `MultiSelect` trigger is now as wide as its content, so a button next to it stays on the same line when there is room. It does not grow past a width set on `List.Trailing`.
- `FilterToolbox`: when the actions wrap below the filters, they are at the end in every density, with or without a count. Before, this was only in the mobile density with a count.
