---
"@dg-design/react": patch
---

Fix type resolution for `nodenext` and `node16`, and complete the root exports.

- Declaration files now use file extensions in relative imports. Apps with `moduleResolution` set to `nodenext` or `node16` got `any` for many props before, so they may see type errors that were hidden.
- The root entry now exports every component `Props` type and five icons that only had subpaths: `AlertCircleIcon`, `ArrowRightIcon`, `BellIcon`, `MoreVerticalIcon`, `RefreshIcon`.
- `ImageIcon`, `FlipHorizontalIcon`, and `FlipVerticalIcon` no longer have strokes that leave the outline.
