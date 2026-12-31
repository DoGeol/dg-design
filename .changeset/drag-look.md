---
"@dg-design/react": patch
"@dg-design/chart": patch
---

끄는 도중에 모양이 깨지던 곳을 고쳤다.

- `Sortable`: 앱이 항목에 `transition`을 줘도 손에 붙어 다닌다. 보드에서는 카드가 출렁였다
- `Sortable`: 앱이 항목에 배경·그림자를 줘도 뜬 모양이 된다. 칠한 색과 모서리, 테두리는 지키고, 비치는 항목은 면을 채운다. 다크와 고대비 모드에서도 경계가 보인다
- `Sortable.Group`: 칸에 `isolation`이나 `backdrop-filter`가 있어도 카드가 옆 칸 위로 지나간다
- Safari에서 보드 카드, 표의 열 폭, Sheet 손잡이를 끌 때 지나가는 글자가 선택되지 않는다
- 표의 열 폭, 차트 구간, 달력 기간을 마우스로 끌 때 키보드용 초점 링이 나타나지 않는다. 이어서 키를 누르면 보인다
- `Popover`: Safari의 기본 설정에서 Tab으로 나가도 닫힌다
- `Field`: 모바일에서 `Switch`·`Checkbox`와 설명 사이가 벌어지지 않는다. 누르는 자리는 44 그대로다
- `MultiSelect`: Sheet에서 만들지도 고르지도 않은 글자가 남았으면 "완료"가 한 번 알리고, 다시 누르면 닫는다
