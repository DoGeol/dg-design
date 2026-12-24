---
"@dg-design/react": minor
---

Make DatePicker values usable without another install, and improve typed entry.

- `@dg-design/react/date-picker` now exports `parseAbsolute`, `parseDate`, `parseDateTime`, `parseZonedDateTime`, `today`, `now`, `getLocalTimeZone` and `toCalendarDateTime`. They are not in the root entry.
- In Korean, the time field reads `19시`, `오후 3시` and `오후 7시 30분`. Text it cannot read gets its own message instead of the empty-field message.
- When Apply is blocked, focus moves to the first field to fix. The error now shows on that field and describes it, instead of next to the buttons.
- In a DatePicker with time, the date field in the panel is now labelled "Date" ("날짜") instead of repeating the picker's label. Change it with `messages.date`. Tests that find this field by the picker's label need an update.
- Pressing Enter while composing Korean text no longer reformats the field.
- Fix a crash in DateRangePicker when a start outside `minValue` or `maxValue` was typed and `isDateUnavailable` was set.
- When the DatePicker popover is taller than the screen, only the fields and the calendar scroll. The Clear, Cancel and Apply buttons stay visible at the bottom.
