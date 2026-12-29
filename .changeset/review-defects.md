---
"@dg-design/react": minor
---

검토하며 찾은 결함을 고치고, 날짜 부품의 기본 언어를 다른 부품과 맞췄다.

- **`DatePicker`·`DateRangePicker`·`Calendar`·`RangeCalendar`의 기본 언어가 한국어다.** 전에는 `locale`을 주지 않으면 "No date selected"처럼 영어였다
- **`Tooltip`**: Dialog·Sheet·Popover 안에서 Escape를 누르면 툴팁만 닫힌다. 전에는 아래 창까지 닫혔다
- **`Select`·`MultiSelect`**: 옵션을 컴포넌트로 감싸도 열기 전부터 고른 값의 이름이 보인다. 전에는 비어 보이거나 값이 그대로 보였다
- **`Checkbox`**: `checked`를 앱이 쥐고 있으면 눌러도 `indeterminate` 표시가 앱이 준 대로 남는다
- **`Popover`**: 이름을 주지 않으면 트리거의 이름으로 읽힌다
- **`CopyButton`**: 복사하는 동안에도 포커스를 지킨다
- **`Button`**: `asChild`의 자식에 `aria-label`을 주면 `iconOnly` 경고가 나오지 않는다
- **`Table`·`DataTable`**: 창 안에서 칸이 한 글자 폭까지 눌리지 않고 가로로 스크롤한다

달라지는 점:

- 날짜 부품을 영어로 쓰던 앱은 `locale="en-US"`를 적는다
- 툴팁이 떠 있을 때 Escape로 창을 닫으려면 두 번 누른다
- 고른 값의 이름을 모르는 동안에는 닫힌 `Select`도 옵션을 문서 밖에 한 번 그린다. 감싼 컴포넌트가 그려질 때 자료를 불러온다면 그때 불러온다
