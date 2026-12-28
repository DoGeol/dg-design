# @dg-design/chart

## 0.1.0

### Minor Changes

- 7472d1f: First release. `LineChart`, `BarChart` (grouped, stacked, horizontal), `DonutChart`, `Heatmap`, `FunnelChart` and `Sparkline`, drawn as SVG with React as the only runtime dependency.
  
  - Every chart has a legend, a value tooltip, keyboard navigation and a table view. `ChartFrame` adds the title and the button that switches to the table.
  - When only the values change, lines, bars, donut and funnel move from the old values to the new ones in 400ms.
  - `LineChart` and vertical `BarChart` select a range of categories with `onRangeChange`: drag, Shift and click, two taps, or Shift and arrow keys.
  - Two palettes: `categorical` (six colors ordered for color-blind readers) and `ordinal` (four steps of one color).
  - Follows `@dg-design/tokens` for text, borders and dark mode when the app loads it, and works without it.
