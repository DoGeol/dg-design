---
"@dg-design/react": minor
---

Add search to `Select`.

- `search="content"` on `Select.Root` shows a search input at the top of the list. Type and press Enter to choose.
- Pass `filter` to change matching, or `filter={null}` with `onSearchChange` to search on a server. `searchProps` goes to the input.
- The default search of `MultiSelect` now also matches Korean syllables that are still being typed, and Latin letters without accents.
- Pressing Enter right after typing no longer selects an option that the search has already hidden.
- `MultiSelect` with `search="trigger"` follows a disabled `fieldset`.
