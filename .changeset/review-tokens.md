---
"@dg-design/tokens": minor
---

Add a floating surface token and fix the color findings from the full design system review.

- New `--dds-color-bg-layer-floating` for panels above the page. It matches the page in light mode and is one step lighter in dark mode. `@dg-design/react` 0.32.0 and later needs this version, and a saved `createTheme` CSS file must be generated again.
- Touch devices without `data-dds-density` now get 16px input text, so iOS does not zoom in on focus. Input heights stay the same.
- Theme blocks now set `color-scheme`. To keep your own value, set it after `tokens.css` on `:root` or `[data-dds-theme]`, outside any layer.
- Dark `fg-disabled`, `fg-critical`, and `fg-informative`, and light `critical`, `positive`, and `informative` weak backgrounds changed for clearer contrast.
- `createTheme` rejects brand colors that are close to gray (OKLCH chroma below 0.05), and warns when a red brand color looks like the critical color.
- The Tailwind bridge adds `shadow-overlay`, `font-regular`, and `font-bold`.
