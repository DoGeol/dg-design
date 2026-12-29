---
"@dg-design/react": minor
---

앱이 디자인 시스템을 우회해 직접 만들던 다섯 곳에 선택 기능을 넣었다. 켜지 않으면 지금과 같다.

- **`Toast.Provider placement`**: `auto`를 주면 모바일 밀도에서 위에 뜬다. 휴대폰에서 아래에 고정한 버튼을 가리지 않는다. `top`이면 늘 위쪽 가운데다
- **`Dialog.Root presentation`**: `auto`를 주면 모바일 밀도에서 아래에서 올라오는 창이 된다. 창을 두 벌 만들지 않아도 되고, 열려 있는 동안에는 모양이 바뀌지 않아 적던 내용이 남는다
- **`Alert variant="plain"`**: 색 면 없이 왼쪽 선만 긋는다
- **`StatePanel variant="inline"`**: 글 오른쪽에 버튼을 두어 목록의 한 행 높이로 줄인다. 좁은 카드에서는 버튼이 아래로 내려간다
- **`FilterToolbox.Root flush`**: 끝에 둔 ghost 버튼의 글자를 묶음 끝에 맞춘다. `flush`를 준 표 위에서 표의 끝과 같은 세로줄이 된다
