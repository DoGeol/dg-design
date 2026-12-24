# DatePicker 구현 결정

> 상태: `@dg-design/react@0.16.1` npm 발행 (2026-09-29 KST). [스펙](../specs/2026-09-27-datepicker.md) · [계획](../plans/2026-09-27-datepicker.md) · [QA](../qa/2026-09-27-datepicker.md). 실기기·스크린리더 QA 후속.

## 공개 값과 날짜 연산

- 공개 진입점은 `DatePicker`·`DateRangePicker` 두 개, 값 종류는 `kind="date" | "local-date-time" | "zoned-date-time"`로 나눴다. 값은 `@internationalized/date`의 `CalendarDate`·`CalendarDateTime`·`ZonedDateTime`이다. 내부 달력·시간 입력은 공개하지 않는다.
- 생성자·일부 파서가 day 00, 잘못된 월일, 시간 값을 보정하거나 허용하는 것을 Phase 0에서 확인했다. 직접 입력은 완성된 형태를 엄격히 검사한 뒤 날짜와 시간을 따로 파싱한다. 외부 값의 초·밀리초와 비그레고리력은 조용히 버리지 않고 오류로 거부한다.
- zoned 편집은 먼저 현지 날짜시간 draft를 만들고 `earlier`·`later` 후보를 wall time으로 역검증한다. 후보 0개는 gap 오류, 2개는 오프셋 선택이다. 이미 선택된 중복 시각을 그대로 편집하면 기존 오프셋을 보존한다. `ZonedDateTime.set()`의 묵시적 시각 보정은 편집 경로에 사용하지 않는다.
- 기간 중 선택 불가 날짜는 CalendarDate로 양 끝을 포함해 검사한다. 종료 날짜를 확인한 뒤 반복을 끝내 최대 연도에서 날짜 증가가 멈춰도 무한 순회하지 않는다.

## 입력·오버레이

- React Aria 달력·범위 달력 훅은 기존 DDS Popover/Sheet 안에서 키보드 그리드·범위 선택·불가일을 제공한다. 직접 입력에는 React Aria `useDateField`를 쓰지 않았다. 완성 즉시 변경 이벤트를 내고 잘못된 원문을 보존할 수 없어, DDS TextField와 별도 raw draft를 사용한다.
- 데스크톱 Popover는 기본 최대 폭 24rem을 DatePicker 전용 클래스로 넓혀 두 달을 가로 배치한다. 모바일은 모든 모드에 bottom Sheet를 쓰고, 90dvh 높이·내부 스크롤·고정된 동작 영역을 적용했다(2026-12-23 개정: 달력만이 아니라 입력·달력·프리셋이 함께 스크롤하고 제목과 동작 영역만 고정한다). 공용 Popover/Sheet 기본 크기는 바꾸지 않았다.
- 단일 날짜는 선택 즉시 확정한다. 범위·시간 입력은 값과 raw draft를 분리해 적용/취소하며, Escape·바깥 닫기는 임시 값을 버린다. 단일 날짜의 직접 입력은 바깥 클릭·Tab 이탈에서 확정하고 Escape에서만 버린다(2026-12-23 개정). 날짜 그리드는 열릴 때 선택된 날짜에 포커스하고 닫은 뒤 트리거로 복귀한다. 화면 폭 전환에는 draft와 포커스 날짜를 부모 상태로 유지한다.
- 2026-12-23 개정: 날짜·시간에서 달력을 누르면 날짜만 바꾸고 시간은 채우지 않는다. 자정을 채우면 고르지 않은 시각이 그대로 저장됐다. 범위는 종료를 골라야 적용된다. 하루짜리는 같은 날을 두 번 누른다. 미완성이면 적용 버튼을 비활성으로 두지 않고, 누를 때 빠진 것을 알린다.
- 2026-12-23 개정: 직접 입력의 확정은 입력칸 blur가 아니라 패널을 떠날 때 한다. 고치지 않은 칸을 떠나거나 창 포커스만 잃으면 아무 일도 하지 않는다. 거부된 입력은 이유를 닫힌 필드에 남기고, 다시 열거나 값이 바뀌면 지운다.
- 2026-12-23 개정: 오늘 표시는 고르는 시간대를 기준으로 한다. 필수 필드는 빈 값을 확정하지 않으며, 바깥 `Field.Root required`도 같게 본다(`required={false}`로 뺀다).
- 2026-12-24 개정: 적용이 막히면 첫 틀린 칸으로 포커스를 옮기고 이유를 그 칸의 오류로 보인다. 칸을 고쳐도 풀리지 않는 앱 설정·프리셋 오류만 버튼 곁에 남긴다. 시간이 있는 피커의 날짜 칸 이름은 "날짜"다(`messages.date`).
- 단일 날짜의 유효한 직접 입력은 Enter 또는 패널 밖 blur에서 확정한다. 입력 후 패널 안 달력 날짜를 누르면 blur가 먼저 값을 확정해 클릭을 잃는 문제가 있어, 내부 pointerdown에서 그 blur만 건너뛴다. 직접 입력→달력 선택과 바깥 blur를 unit·Chromium 양쪽에서 검증했다.
- 프리셋은 앱이 `getValue()`로 선택 시점에 계산한다. 컴포넌트는 제약 검증 후 단일 날짜는 즉시, 나머지는 draft로 적용한다. 시간대 선택과 앱별 예약 정책은 포함하지 않는다.

## 패키지·검증 판단

- 2026-12-23 개정: `@internationalized/date`는 고정 버전이 아니라 `^3.12.4`로 둔다. 소비 앱과 두 벌이 설치되면 타입이 맞지 않고 중복 시각 비교가 한 시간 어긋난다. 코드의 `instanceof` 검사는 유지한다.
- 2026-12-24 개정: 값 함수(`parseAbsolute`·`parseDate`·`parseDateTime`·`parseZonedDateTime`·`today`·`now`·`getLocalTimeZone`·`toCalendarDateTime`)를 `@dg-design/react/date-picker`에서 다시 내보낸다. 앱이 패키지를 따로 설치하면 두 벌이 될 수 있고, 새 의존성을 금지한 앱은 저장한 값을 되살릴 수 없었다. 이름이 흔해 루트에서는 내보내지 않는다. 이 파일은 클라이언트 모듈이라 서버 컴포넌트에서는 부를 수 없다. 서브패스 런타임은 이제 `dist/date-picker/DatePicker.js`다. `picker/DatePicker.js`는 다시 내보낸 함수가 빌드에서 빠져 타입에만 남았고, `check:subpaths`가 이런 export를 실패시킨다.
- `@internationalized/date@3.12.4`, `react-aria@3.52.1`, `react-stately@3.50.0`을 React 런타임 의존성에 추가했다. 달력 훅은 서브패스로 import했지만 Storybook의 DatePicker 공유 청크는 약 122.6KB(gzip 38.5KB)였다. 이는 Storybook 소비 측정값이다.
- `@dg-design/react/date-picker` 서브패스와 루트 export, changeset을 추가했다. 빌드의 re-export 전용 파일은 JS가 생성되지 않아 서브패스 runtime 경로를 실제 `picker/DatePicker.js`로 지정했다.
- Linux 시각 기준 이미지는 visual-baseline 워크플로에서 만들고 눈으로 확인했다. macOS 로컬에서는 갱신하지 않았다. 실제 모바일 가상 키보드와 VoiceOver/TalkBack 청취는 사용자 배포 요청 뒤 후속 QA로 남았다.

## 0.16.1 패키징 수정

0.16.0의 Vite `external` 배열은 패키지 루트 이름만 잡았다. `react-aria/useCalendar` 같은 서브패스가 번들에 들어가 `dist/node_modules/.pnpm` 내부 파일 93개를 npm tarball에 포함했다. [PR #11](https://github.com/DoGeol/dg-design/pull/11)은 dependency·peerDependency의 루트와 `/` 서브패스를 모두 external 처리하고, `dist/node_modules`가 생기면 빌드를 실패시킨다. 0.16.0 tarball 176KB 대비 [Version PR #12](https://github.com/DoGeol/dg-design/pull/12)로 발행한 0.16.1의 공개 tarball은 124KB·내부 파일 0개다. 정상 외부 import와 npm `latest` 지정도 [QA](../qa/2026-09-27-datepicker.md)에서 확인했다.
