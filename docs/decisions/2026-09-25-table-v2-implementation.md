# Table v2 구현 중 결정

- 날짜: 2026-09-25
- 상태: 로컬 구현 완료, 릴리스 전
- 계약: [구현 스펙](../specs/2026-09-25-table-v2.md)
- 검증: [Table v2 QA](../qa/2026-09-25-table-v2.md)

## 기존 Table와 새 DataTable

기존 `Table`은 마크업 primitive로 유지한다. 표 데이터를 받아 처리하는 계층은 별도 `DataTable`로 추가했다. 기존 `TableRoot`의 table ref와 props 전달은 그대로 두고 `wrapperProps`·`wrapperRef`만 추가했다. 가로 스크롤이 있는 소비 화면은 이름 있는 focusable region을 구성할 수 있다.

`DataTable`의 열 배열과 타입 연결 render prop 태그는 하나의 `DataColumn<T>` 모델로 정규화한다. 직접 자식 `<DataTable.Column>`은 부모의 행 타입이 자식에 전달되지 않아 필드 오타를 타입 검사에서 놓쳤으므로 제공하지 않는다. render prop은 직접 `Column`, 배열, fragment, 조건부 null만 읽고 임의 컴포넌트의 렌더 결과는 해석하지 않는다. 빈 열·중복 ID·유효하지 않은 너비·행 ID는 조기에 오류로 알린다.

## 데이터 처리와 가상화

필터 → 안정 정렬 → 가상 범위 선택 → 셀 렌더 순서다. 모델 함수는 원본 배열을 변경하지 않는다. 계산 열의 정렬·필터는 별도 비교/값 함수로 처리해 화면 밖의 `cell` 렌더러를 호출하지 않는다. 선택 상태는 배열 위치가 아닌 `rowKey` 결과를 따른다.

별도 가상화 의존성을 추가하지 않았다. 첫 범위가 고정 높이 세로 행뿐이고 네이티브 `<table>` + 위아래 spacer 행으로 1만 행·sticky 헤더/좌우 열 PoC가 통과했기 때문이다. `virtual`을 켜면 필요한 행만 마운트하며, 열 너비가 필요한 고정 열은 명시적 `width`를 요구한다. 선택 열의 기존 셀 여백이 지정 너비 44px을 실제 52px로 넓혀 고정 열이 8px 어긋났으므로 해당 셀의 가로 여백을 제거했다. 브라우저에서 실제 행 높이 44px과 9,000번째 누적 위치를 확인했다.

2026-12-23 개정: 고정 열 옆에 120px이 남지 않으면 고정 열을 모두 푼다. 390px 화면에서 고정 열의 합(344px)이 스크롤 영역(310px)보다 커서 가운데 열을 볼 방법이 없었다. 소비 앱이 화면 폭마다 `pin`을 바꾸게 하는 대신 표가 스스로 판단한다.

2026-12-23 개정: 열 필터를 머리글 아래에 늘 펼친 입력칸에서 머리글의 깔때기 버튼으로 옮긴다. 펼친 입력칸은 필터를 쓰지 않을 때도 머리글을 키우고, 휴대폰에서는 입력칸이 화면의 큰 몫을 차지했다. 조사한 표 부품에서도 머리글 아이콘 방식이 입력 줄보다 흔했다.

- 창은 `Popover`, 모바일 밀도에서는 하단 `Sheet`다(`internal/use-sheet-presentation.ts`). 안에는 DDS `TextField`나 `전체`를 포함한 `RadioGroup`을 그대로 쓴다. 입력·선택은 즉시 반영하고 창은 닫지 않는다. 적용 버튼은 두지 않는다.
- 걸린 필터는 색만이 아니라 속을 채운 아이콘과 버튼 이름("이름 필터: 김")으로 구분한다.
- 결과 건수는 Popover에서는 표의 `role="status"`가, Sheet에서는 뒤 표가 inert라 창 안의 `role="status"`가 알린다. 둘이 함께 읽히지 않는다.
- 공개 API는 그대로이고 `labels`에 `filterClear`·`filterDone`만 더했다. 입력칸의 자리표시 글은 번역할 수 있도록 `labels.filter`를 다시 쓴다.
- 정렬 버튼과 필터 버튼을 한 줄에 둘 수 없을 만큼 좁은 열은 필터 버튼을 다음 줄로 내린다. 겹치거나 44px보다 작게 줄이지 않는다.
- 표 위 막대(`FilterToolbox`)는 부품으로 내장하지 않고 예제로만 제공한다. 거르는 규칙이 앱마다 다르다. 가로로 긴 표에서 화면 밖 열의 필터를 놓칠 수 있다는 한계는 막대나 `filters`를 `{}`로 비우는 버튼으로 푼다.

가상 행에 포커스한 채 화면 밖으로 스크롤하면 언마운트 직전에 이름 있는 스크롤 영역으로 포커스를 옮긴다. 비가상 표는 실제 overflow가 있을 때만 `ResizeObserver` 측정으로 region과 tab stop을 추가한다. 선택 체크박스는 DDS `Checkbox`를 재사용하고 대량 행에서는 motion을 끈다.

## 공개·검증 경계

`@dg-design/react/data-table` 서브패스와 barrel에서 컴포넌트·타입을 공개한다. Vite preserveModules 빌드는 순수 재수출 파일의 JS를 생략하므로 package의 런타임 export는 실제 `dist/data-table/view/DataTable.js`, 타입 export는 `dist/data-table/DataTable.d.ts`를 가리킨다. publint로 패키지 경로를 확인했다.

첫 릴리스는 로컬 배열·고정 높이 행·세로 가상화에 한정한다. 서버 데이터, 무한 로딩, 가변 행 높이, 열 가상화, 확장·트리·셀 병합은 후속이다. Storybook 신규 시각 기준 이미지는 CI의 visual-baseline 워크플로에서만 생성한다.
