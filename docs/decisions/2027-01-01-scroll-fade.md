# 스크롤 끝 흐리기

- 날짜: 2027-01-01
- 상태: 결정됨

휴대폰은 스크롤 막대를 보이지 않는다. 390px 화면에서 요일 일곱 개짜리 ToggleGroup은 네 개만 있는 것처럼, 항목 30개짜리 Select 목록은 12개에서 끝난 것처럼 보였다. Table에만 있던 끝 흐리기(2026-12-30)를 스크롤하는 부품 모두로 넓혔다. 모양은 `internal/scroll-fade.css` 한 곳에 있다.

## 정해진 것

| 곳 | 방법 |
|---|---|
| Table, Tabs, ToggleGroup, segmented RadioGroup | 옆으로 더 있는 쪽 48px을 마스크로 흐린다 |
| Select·MultiSelect·Command의 시트와 검색 목록, Dialog·Sheet의 Body와 Aside | 위아래로 더 있는 쪽 48px을 마스크로 흐린다 |
| Select·MultiSelect·TimeField의 팝업 목록, 한 열로 접힌 Dialog·Sheet | 바탕색 띠를 얹는다 |

- **마스크와 띠를 나눈 까닭**: 팝업 목록과 한 열 패널은 바탕·테두리·그림자를 가진 상자가 직접 스크롤한다. 마스크는 바탕까지 지워 뒤 화면이 비치고, 그 상자의 등장·퇴장 `animation`과도 부딪친다.
- 끝에 닿으면 사라지고, 넘치지 않으면 없다. 고대비 모드에서는 쓰지 않는다. `animation-timeline`을 모르는 브라우저는 전과 같다.
- 키보드로 옮긴 항목이 띠에 걸리지 않게 `scroll-padding`을 띠만큼 준다. Tabs와 RadioGroup은 고른 항목 옆을 32px 대신 48px 남긴다(`PEEK`).

## 브라우저에서 확인한 함정

- **흐림은 비율이 아니라 거리로 바뀌어야 한다.** 10%로 두면 3,400px 목록에서 340px을 내려야 위쪽이 다 흐려지고, 끝나기 340px 전부터 아래쪽이 옅어진다.
- **끝까지 간 스크롤 애니메이션은 스크롤이 없어져도 모습을 남긴다**(Chromium, WebKit 같음). 창을 넓혀 표가 더는 넘치지 않는데도 흐린 채였다. 배포된 Table에도 있던 결함이다. 켜고 끄는 애니메이션을 따로 두고 범위를 200%로 주어 끝나지 않게 했다.
- **Lightning CSS는 애니메이션 여러 개를 풀어 쓰며 `animation-duration: 0s`를 적는다.** 0s면 시작하자마자 끝난 것이 된다. Vite와 Tailwind 4가 쓰므로 `1ms`를 직접 적는다. 스크롤 시간축에서 이 값은 길이에 영향을 주지 않는다.
- **WebKit은 투명도를 바꾸는 상자의 `box-shadow`를 검게 그렸다.** 띠는 그림자가 아니라 그라데이션으로 칠한다.
- **`position: sticky`는 스크롤 상자의 안쪽 여백에서 멈춘다.** 여백 8px인 목록에서 띠 바깥에 또렷한 글자가 남았다. 여백만큼 음수로 내어 둔다.
- `::before`·`::after`에서 난 `animationend`는 상자 자신의 것으로 온다. 퇴장을 기다리는 `use-presence.ts`가 이것을 거른다.

## 확인하지 못한 것

실제 휴대폰, 실제 Safari 앱, Firefox.
