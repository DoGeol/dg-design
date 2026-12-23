# 전체 리뷰 수정에서 바꾼 결정

> 상태: 구현 중(2026-12-23). 전체 리뷰 306건을 고치면서 앞선 기록과 달라진 것만 모은다. DatePicker·DataTable 개정은 각 결정 기록에 적었다.

## 토큰과 색

| 항목 | 전 | 후 | 이유 |
| --- | --- | --- | --- |
| 떠 있는 면 | `bg-layer-default`(페이지와 같은 색) | `bg-layer-floating`. 라이트는 흰색 그대로, 다크만 한 단계 밝다 | 다크에서 패널과 페이지가 같은 색이라 테두리로만 구분됐다. 테두리는 유지한다 |
| 터치 기기 폴백 | `touch-target`만 44px | 입력 글자 16px을 함께 올린다. 입력 높이는 그대로 | 밀도를 켜지 않은 앱이 iOS에서 입력에 포커스할 때마다 확대됐다 |
| `color-scheme` | 없음 | 테마 블록이 `light`·`dark`를 낸다 | 다크에서 네이티브 컨트롤과 스크롤바가 밝게 남았다 |
| `createTheme` 입력 | 완전한 무채색만 거부 | OKLCH 채도 0.05 미만을 거부하고, hue 10~40이면 경고한다 | 회색에 가까운 색은 hue가 뜻이 없어 선명한 다른 색이 나왔다. 빨강은 critical과 구분되지 않는다 |
| Switch·Slider 트랙 | 옅은 면만 | 같은 면에 `stroke-neutral` 1px 경계 | 면 전체를 진하게 하면 Slider의 채운 구간과 1.2:1로 붙는다. 경계만 진하게 해 둘 다 구분한다 |
| 다크 `fg-disabled` | 1.81:1 | 3.23:1 | 비활성 Checkbox가 켜졌는지 보이지 않았다. 2.5:1을 생성 검사 하한으로 둔다 |

새 react는 `bg-layer-floating`이 필요하다. 저장해 둔 `createTheme` CSS도 다시 생성해야 한다.

## 부품

- **Button `variant="outline"`** — `bg-neutral-weak` 표면 위에서 neutral weak 버튼의 배경이 사라져 더했다.
- **Button loading** — native `disabled` 대신 `aria-disabled`를 쓴다. 저장을 누른 뒤 포커스가 `body`로 떨어지지 않는다. 클릭·제출·키 입력은 막는다.
- **긴 버튼 라벨** — 넘치는 대신 줄을 바꾼다. `asChild`는 래퍼를 붙이지 않는 규칙 때문에 한 줄 그대로다.
- **Pagination.Previous·Next `asChild`** — `Link`에만 있던 것을 넓혔다. 라우터 링크와 `button`을 모두 끼울 수 있다.
- **ResizeHandle** — 드래그 중 Escape는 드래그를 취소하고 시작 값으로 돌린다.
- **TableOfContents** — 활성 판정에 1px 허용치를 두고, 현재 항목이 스크롤 영역 밖으로 나가면 따라간다. hover가 되는 기기에서 포인터가 목차 위에 있으면 멈춘다.
- **List 좁은 행** — trailing은 줄을 바꾸고 제목이 먼저 자리를 받는다.
