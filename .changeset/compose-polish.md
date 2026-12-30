---
"@dg-design/react": minor
---

다른 부품과 나란히 둘 때 어색하던 곳을 다듬었다.

- `Table.Root`와 `DataTable`에 `framed`를 더했다. 표를 카드처럼 테두리와 둥근 모서리로 감싼다. 회색 바탕에 바로 놓는 표에 쓴다.
- `List.Root`에 `flush`를 더했다. `Card` 안에 넣은 목록의 글자가 카드 제목과 같은 줄에서 시작한다. `marginInline`으로 직접 당기던 곳을 바꾼다.
- **ToggleGroup의 꺼진 항목이 필터 칩처럼 솟은 면을 갖는다.** 체크 자리를 좌우로 나눠 비워 글자가 가운데에 온다. 항목 사이 간격은 4에서 6이 됐다.
- 옆으로 넘치는 표는 더 있는 쪽 끝이 흐려진다. 고정 열이 있는 쪽은 흐리지 않는다. 스크롤에 묶인 애니메이션이라 시간이 지나도 끝나지 않는다. 화면 시험에서 `document.getAnimations()`가 모두 끝나기를 기다린다면 `timeline instanceof DocumentTimeline`인 것만 기다린다.
