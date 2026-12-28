---
"@dg-design/tokens": minor
---

Tokens for the new look. Upgrade together with `@dg-design/react` 0.37.0, and generate saved `createTheme` CSS again.

- Shadows by height: `--dds-shadow-inset`, `--dds-shadow-card`, `--dds-shadow-raised`, `--dds-shadow-raised-hover`, `--dds-shadow-overlay`. Each theme has its own values and nested themes follow them.
- Surfaces: `--dds-color-bg-layer-base` for the page and `--dds-color-bg-raised` for buttons and inputs. Borders: `--dds-color-stroke-raised`, `--dds-color-stroke-field-top`, `--dds-color-stroke-field-bottom`.
- Motion: `--dds-duration-spring` with `--dds-easing-spring` or `--dds-easing-glide`. Browsers without `linear()` get the old ease-out curve.
- `--dds-font-weight-medium` and `--dds-font-weight-semibold`.
- `field-small` roles for height, inset, radius and text, and `--dds-size-filter-chip-height`.
- Changed values: the default teal is brighter in light mode, grays are more neutral, `--dds-radius-field` 4 → 10, `--dds-radius-button` 6 → 10, `--dds-radius-select-panel` 12 → 16, `--dds-radius-option` 4 → 8, `--dds-radius-menu` 12 → 14, `--dds-radius-menu-item` 6 → 8, `--dds-radius-chip` is a full pill, `--dds-size-mark` 16 → 18.
