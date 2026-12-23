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

## 오버레이·메뉴

- **중첩 테마** — Popover·Select·MultiSelect·DropdownMenu·DatePicker 팝오버·ContextMenu·Tooltip·HoverCard는 트리거가 속한 구역의 `data-dds-theme`를 이어받는다. Dialog·Sheet는 화면 전체를 덮고 코드로도 열려 문서 테마를 따른다.
- **`data-dds-inert-exempt`** — `body` 직속 노드에 달면 모달이 열려도 `inert`가 되지 않는다. 앱이 직접 표시한 노드만 뺀다(채팅 위젯, 앱 자체 토스트).
- **Popover의 Tab** — 끝을 지나면 닫고 트리거 다음 요소로 간다. 전에는 포커스가 문서 끝으로 사라졌다. `closeOnOutsideClick={false}`면 열어 둔다.
- **메뉴의 Tab** — 메뉴를 닫고 문서 순서대로 다음 요소로 간다(WAI-ARIA 메뉴 패턴).
- **바깥 누름** — iframe 안을 누르면 비모달 패널을 닫고, 떠 있는 Toast를 누르면 닫지 않는다.
- **모달 배경 누름** — 위에 떠 있던 목록·메뉴만 닫는다. 전에는 같은 누름이 아래 모달까지 닫았다.
- **메뉴 폭** — 24rem을 넘지 않는다. 긴 항목은 줄을 바꾼다.
- **DropdownMenu.Item·ContextMenu.Item `asChild`** — 라우터 링크를 항목으로 쓴다. 비활성이면 이동하지 않는다.
- **ContextMenu** — 우클릭한 대상이 스크롤로 움직이면 닫는다. `Content`의 기본 이름은 "메뉴"다.

## Toast·Accordion

- **Toast 상태 아이콘** — critical·positive·warning·informative는 기본으로 보인다. `icon={null}`로 끄고 다른 노드로 바꾼다. brand·neutral은 뜻이 정해진 공개 아이콘이 없어 두지 않았다.
- **Toast 포커스** — 포인터나 포커스가 올라간 토스트는 `max`를 넘어도 남는다. 키보드로 닫으면 이전 요소나 남은 토스트로 포커스가 간다. 마우스로 닫을 때는 옮기지 않는다. Tabs 탭으로 돌아가면 앱의 탭 전환을 되돌리기 때문이다.
- **Accordion 키보드** — 모든 머리글이 Tab으로 닿는다(WAI-ARIA 아코디언 패턴). 화살표는 추가 이동 수단이다.
- **접는 본문의 줄바꿈** — `overflow-wrap: anywhere`를 유지하고 표만 `break-word`로 뺀다. `break-word`로 통일하면 본문 속 grid에서 긴 URL이 스크롤 없이 잘린다.

## Tabs·Avatar

- **Tabs 좌우 키** — 실제 배치 방향(`dir`)을 따른다. ToggleGroup은 React Aria의 locale을 따른다. Tabs에 locale을 쓰면 아랍어 브라우저로 연 한국어 화면에서 키가 뒤집힌다.
- **Tabs `onValueChange`** — 누르기 한 번에 한 번, 선택이 바뀔 때만 부른다.
- **Avatar 이니셜** — 글자 크기를 원 지름의 비율로 정한다. 100%에서는 전과 같은 값이고, 글자만 키워도 원을 넘지 않는다.
- **Avatar.Badge** — 크기와 무관하게 원의 45도 지점에 중심을 맞춘다. 분리선은 놓이는 면마다 색이 달라 소비자가 준다.
- **Avatar.Root 이름** — `aria-label`·`aria-labelledby`가 있을 때만 `role="img"`를 갖는다. 역할 없는 `div`에는 이름을 붙일 수 없다.
