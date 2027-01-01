---
"@dg-design/react": minor
---

기다리는 동안과 입력하는 자리를 다듬었다.

- 새 부품 `Image`(`@dg-design/react/image`). `ratio`나 `width`·`height`로 자리를 먼저 잡고, 받는 동안은 스켈레톤을, 받지 못하면 아이콘과 `alt`(또는 `fallback`)를 보인다.
- `Tabs.Root lazy`: 탭을 처음 열 때 내용을 그린다. 한 번 연 탭은 남는다.
- `Tabs.Trigger count`: 이름 뒤의 건수. 100부터 `99+`고 0이면 자리만 남긴다. 숫자가 생기고 사라져도 옆 탭이 밀리지 않는다. 모양은 `Tabs.Root countVariant`(`badge` 기본, `text`)로 고른다.
- `TextArea`의 `startActions`·`endActions`: 상자 안 아래쪽 줄에 버튼을 둔다. `showCount`의 글자 수도 그 줄에 선다.
- `AppShell.NavPending`: 메뉴를 누른 뒤 다음 화면이 뜰 때까지 도는 표시. 건수 위에 얹혀 아무것도 밀지 않고, 0.1초 안에 끝나면 보이지 않는다.
