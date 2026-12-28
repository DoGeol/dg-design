---
"@dg-design/react": minor
---

DatePicker·DateRangePicker·Calendar·RangeCalendar에서 `react-aria`와 `react-stately`를 뺐다. 화면과 조작은 그대로이고, 함께 설치되던 패키지가 줄고 묶음이 작아진다(gzip: date-picker 59KB → 36KB, calendar 33KB → 11KB).

달라지는 점:

- **화면 낭독기가 읽는 "오늘"·"선택됨"·기간 문구는 한국어와 영어만 들어 있다.** 다른 언어는 영어로 읽힌다. `messages`에 `today`·`selected`·`selectedRange` 등을 넘기면 바뀐다. 날짜와 요일은 지금처럼 `locale`을 따른다
- `Calendar`·`RangeCalendar`에도 `messages`가 생겼다
- 이미 고른 기간의 시작이나 끝을 한 번 누르면 거기서 새 기간을 고르기 시작한다. 전에는 그 하루짜리 기간으로 바로 확정됐다
- 기간을 고르는 중에 오른쪽 버튼으로 눌러도 끝나는 날로 잡히지 않는다
- 태국어·페르시아어에서 날짜 이름의 연도와 날짜가 칸에 보이는 숫자와 같다(그레고리력)
