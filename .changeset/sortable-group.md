---
"@dg-design/react": minor
---

`Sortable`이 목록 사이로도 옮긴다. 라이브러리 없이 칸반 보드를 만들 수 있다.

- **`Sortable.Group`**: 여러 `Sortable.Root`를 묶는다. `Root`마다 `list`를 주면 `onMove({ list, index }, { list, index })`가 한 번 불린다. 마우스는 카드 어디든, 손가락은 손잡이로만 끈다
- 놓일 자리는 점선으로 벌어지고, 손잡이에서 네 방향 화살표로도 옮긴다. 폭이 좁아 가로로 넘기는 보드는 끝으로 끌면 저절로 넘어간다
- **`moveBetween`**: 옮긴 새 묶음을 만든다
- **`useSortableMoves`**: 항목 메뉴에 넣을 "위로 이동", "‘진행 중’ 목록으로 이동" 목록을 준다. 한 목록에서도 쓸 수 있다
