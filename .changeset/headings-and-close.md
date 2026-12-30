---
"@dg-design/tokens": minor
"@dg-design/react": minor
---

화면마다 손으로 만들던 제목 줄, 글자 링크, 창의 닫기 단추를 더했다.

- `Heading` — 페이지(24, 모바일 22)·묶음(18)·카드(16) 제목 줄. 건수, 설명, 오른쪽 행동을 받고 좁으면 행동이 아래로 내려간다.
- `TextLink` — 글 속 링크(늘 밑줄)와 홀로 선 링크. `arrow="back"`·`"forward"`로 되돌아가기와 "모두 보기"를 그린다.
- 내용 없는 `<Dialog.Close />`·`<Sheet.Close />`가 X 단추(이름 "닫기")를 그린다. `Toolbar` 끝이나 제목 옆에 둔다. 내용이나 `asChild`를 준 곳은 그대로다.
- 토큰: `--dds-font-size-title-page`·`-section`·`-card`와 같은 이름의 `line-height`, `--dds-letter-spacing-title`(Tailwind `tracking-title`).
- `AppShell`의 메뉴를 닫는 단추도 같은 모양이 됐다.
