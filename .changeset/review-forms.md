---
"@dg-design/react": minor
---

Fix the form and selection findings from the full design system review.

New props:

- `Field.Root required`: marks the label and makes the control inside required. A `required` on the control itself wins.
- `Select.Root` and `MultiSelect.Root`: `disabled` and `required`. A disabled value is not submitted.
- `Select.Content emptyText` and `MultiSelect.Content emptyText`: text for an empty list. MultiSelect search shows "검색 결과가 없습니다." by default.
- `FileInput.Root required`: overrides the Field value, for screens that already hold files.

Fixes:

- Field: a custom control `id` stays linked to the label, removing one of several errors keeps the invalid state, and an empty `ErrorMessage` renders nothing.
- Select, MultiSelect: form reset, Tab to leave, late options, server search labels, custom trigger `id` and `aria-describedby`, long options, and Korean typeahead work.
- MultiSelect search: Enter no longer submits the form with no results, `searchProps` handlers run together with the built-in ones, and the created option keeps focus and typed text.
- RadioGroup, Checkbox, Switch, ToggleGroup, Slider, FilterChip: arrow keys inside nested inputs, focus rings, overflow, 44px rows in mobile density, and out-of-step values.
- FileInput: form reset, `fieldset disabled`, folders, nested buttons, and long file names.
- TextField, TextArea, PropertyField: error and focus borders win over hover, and long affixes, labels, and values stay inside.

Behavior changes to check when you upgrade:

- A Select or MultiSelect with only its Trigger disabled no longer submits its value.
- `Select` does not call `onValueChange` when the same option is picked again.
- FileInput: when every chosen file is rejected, the previous selection stays, and `onFilesChange` receives those files again. Skip files you already handled if you upload or append in the callback. A form reset now calls `onFilesChange([], [])`.
- MultiSelect search clears the query when you pick an option or close the list. `onCreate` receives a trimmed name. In search mode the panel `ref` points to the inner listbox, and the `search="trigger"` Trigger `ref` points to the input.
- TextField with `prefix` or `suffix`: `style` applies to the wrapper.
- Checkbox, Switch, RadioGroup.Item: `style` and `hidden` apply to the outer label.
- Select, MultiSelect, and RadioGroup apply a form reset one task after the `reset` event.
