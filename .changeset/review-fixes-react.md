---
"@dg-design/react": patch
---

전체 코드를 다시 검토해 찾은 것을 고쳤다

- Dialog·Sheet·Command: Safari에서 앱의 버튼이 상태(`open`)로 연 창을 닫으면 포커스가 페이지 맨 위로 가던 것을 누른 버튼으로 돌려보낸다
- Collapsible·Accordion: Safari에서 펼친 영역 가장자리에 붙은 버튼의 포커스 링이 잘리지 않는다
- Chat: 고대비 모드에서 대화의 위아래 끝을 흐리지 않는다
- Sortable.Group: 카드가 많은 보드에서 끌기가 덜 끊긴다. 카드 300장에서 한 단계에 드는 시간이 절반 아래로 줄었다
- Chat: 글자가 이어져 나오는 동안 앱이 `memo`로 감싼 말풍선을 다시 그리지 않는다
- 스크린리더에만 들리는 글의 비공개 클래스가 `.dds-sr-only` 하나로 바뀌었다
