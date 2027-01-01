---
"@dg-design/react": minor
---

대화 화면 부품 `Chat`(`@dg-design/react/chat`)을 더했다.

- `Chat.Log`는 맨 아래를 보고 있으면 새 글과 받아 적는 답을 따라가고, 위를 읽는 중이면 자리를 지키며 "새 메시지 3" 버튼을 띄운다. 지난 글을 앞에 더해도(`onReachStart`) 읽던 자리가 그대로다.
- `Chat.Bubble status`는 쓰는 중(`writing`), 보내는 중(`sending`), 실패(`failed`)를 보인다. 실패하면 말풍선 아래에 "재전송"(`onRetry`)과 "삭제"(`onDelete`)가 작게 선다.
- `Chat.Message`는 이어 보낸 글을 묶고, `Chat.Marker`는 날짜와 안내를 보인다.
