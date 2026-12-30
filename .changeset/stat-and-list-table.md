---
"@dg-design/react": minor
---

지표 부품과, 좁은 화면에서 목록이 되는 표를 더했다.

- `Stat` — 지표의 이름, 큰 값, 앞 기간과의 차이(화살표와 색 글자), 추세선 자리. 차이의 색은 방향이 아니라 앱이 주는 `intent`가 정한다.
- `DataTable` 열의 `list`(`"title"`·`"meta"`·`"end"`) — 표의 폭이 576px보다 좁으면 행이 두 줄 목록이 된다. 고르기·열기·펼치기·필터·정렬이 그대로 되고, 정렬은 머리글 대신 버튼 하나로 고른다. CSS로만 바뀌어 서버에서 그린 첫 화면부터 목록이다. `list`를 주지 않은 표는 그대로다.
- `labels`에 `selected`·`sortList`·`sortOption`·`sortNone`이 생겼다. `DataTableLabels`를 모두 채운 객체를 만들어 쓰던 곳은 네 개를 더해야 한다.
