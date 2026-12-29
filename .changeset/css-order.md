---
"@dg-design/react": patch
---

CSS가 실리는 순서에 따라 모양이 달라지던 네 곳을 고쳤다. 부품을 하위 경로로 불러오는 앱에서 나타났다.

- `AppShell`: 넓은 화면의 상단바에도 메뉴 버튼이 보였다
- `DropdownMenu`·`ContextMenu`: 하위 메뉴를 여는 항목의 화살표가 글자만큼 짙었다
- `PropertyField`: `Select`보다 먼저 불러오면 비활성 칸의 배경이 줄 전체에 칠해졌다
- `Sheet`: `Dialog`보다 나중에 불러오면 손잡이가 있는 `side="top"` 작업형의 위쪽에 빈 여백이 생겼다
