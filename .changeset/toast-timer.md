---
"@dg-design/react": patch
---

펼쳐 둔 토스트와 함께 `Toast.Provider`가 사라지면 0.1초 뒤에 도는 타이머가 남던 문제를 고쳤다. 앱의 시험이 끝난 뒤에 돌아 `window is not defined`로 실패할 수 있었다.
