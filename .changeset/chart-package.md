---
"@dg-design/chart": minor
---

First release. `LineChart`, `BarChart` (grouped, stacked, horizontal), `DonutChart`, `Heatmap`, `FunnelChart` and `Sparkline`, drawn as SVG with React as the only runtime dependency.

- Every chart has a legend, a value tooltip, keyboard navigation and a table view. `ChartFrame` adds the title and the button that switches to the table.
- Two palettes: `categorical` (six colors ordered for color-blind readers) and `ordinal` (four steps of one color).
- Follows `@dg-design/tokens` for text, borders and dark mode when the app loads it, and works without it.
