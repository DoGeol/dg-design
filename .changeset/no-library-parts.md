---
"@dg-design/react": minor
---

- New `Sortable`: a vertical list that people reorder by dragging a handle (mouse or touch), with arrow keys on the handle, or with move buttons. It has no external drag library. `onMove(from, to)` asks your app to change the order, and `moveItem` returns the new array.
- New `DescriptionList`: name and value pairs for read-only details. `layout="inline"` puts names on the left, `layout="stacked"` puts names above values in as many columns as fit.
- New `Calendar` and `RangeCalendar`: always-visible calendars for picking one day or a period. `getDayNote` marks days that have something and reads the note to screen readers. They use the same calendar as `DatePicker`, without the popover and sheet.
- `ToggleGroup` no longer uses `react-aria`. A page that uses it without `DatePicker` loads about 11 KB less (gzip). The API is the same. Two small behaviors changed: left and right arrows follow the layout direction (`dir="rtl"`) instead of the browser language, and a click on an item now bubbles to its parents like any other button.
