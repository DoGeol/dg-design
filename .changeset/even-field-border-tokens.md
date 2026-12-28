---
"@dg-design/tokens": minor
---

- `--dds-color-stroke-field` is the border of inputs. It replaces `--dds-color-stroke-field-top` and `--dds-color-stroke-field-bottom`, which are gone. If you set those two, set `--dds-color-stroke-field` instead. Upgrade together with `@dg-design/react` 0.38.0.
- New button finish tokens: `--dds-shadow-edge-solid`, `--dds-shadow-edge-weak`, `--dds-shadow-edge-outline`, `--dds-gradient-solid`, `--dds-gradient-outline`, `--dds-space-hover-lift`. To turn a shadow token off, use `0 0 transparent`, not `none`: shadows are joined in a list, and `none` in a list drops the whole declaration.
