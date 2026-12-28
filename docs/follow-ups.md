# 후속 작업

0.9.0 검토(렌즈 6개 감사)에서 나온 30건 중 **30건 전부 처리됐다.**

근거 문서: [0.9.0 감사 결과](decisions/2026-08-17-feedback-batch-implementation.md) 및 각 구현 결정 기록.

## 남은 것

0.9.0 감사 30건과 dg-studio 도입에서 나온 D1·D2까지 전부 처리됐다.

| 항목 | 상태 | 착수 조건 |
| --- | --- | --- |
| DatePicker 실기기 QA | [릴리스 0.16.1](https://github.com/DoGeol/dg-design/releases/tag/%40dg-design/react%400.16.1) · [QA](qa/2026-09-27-datepicker.md) | npm 배포·Linux 시각 기준 완료. 실제 모바일 가상 키보드와 VoiceOver/TalkBack 청취는 미검증. |
| 스프레드시트 실제 프로그램·기기 QA | [스펙](specs/2026-12-24-web-sheet.md) 합격 조건 중 다섯 · [구현 기록](decisions/2026-12-25-web-sheet-implementation.md) | 자동 시험은 통과. 실제 Excel에서 열기와 복사·붙여넣기, 한글 입력기, iPhone·Android, 스크린리더는 미검증. |
| Table v2 스크린리더 QA | [릴리스 0.16.0](https://github.com/DoGeol/dg-design/releases/tag/%40dg-design/react%400.16.0) · [QA](qa/2026-09-25-table-v2.md) | npm 배포·Linux 시각 기준 완료. 실제 스크린리더 청취는 미검증. |

### 시안 A에서 드러난 공백 (2026-10-02)

시안 A(`apps/storybook/src/mockups/`)를 실제 컴포넌트로 그리면서 소비 측 우회가 필요했던 17건은 `feat/component-gaps`에서 전부 처리했다(근거는 `.changeset/component-gaps.md`). 남긴 것:

| 항목 | 상태 | 착수 조건 |
| --- | --- | --- |
| MultiSelect·Select 래퍼 옵션 | 옵션을 사용자 컴포넌트로 감싸면 첫 열기 전 트리거에 값 문자열(`internal/select-core.ts` 한계). StateMatrix 스토리만 직접 배치로 고침 | 래퍼 옵션 사용처가 생기면 registry 개선 |

### flex 비교 화면에서 드러난 문제 (2026-10-09)

DataTable 선택+hover 색 갈림, 숫자 열 머리글 정렬 불가, Toast 옵션 action 없음, Collapsible·Accordion 높이가 넓어져도 안 줄어듦 등 13건. 목록과 재현 위치는 [A·B 공통 관점 보완 §13](reports/flex-adoption-review/gaps.md#13-비교-화면을-만들며-드러난-현재-dds-문제). 착수 조건: flex 적용 스펙 승인 시 함께, 또는 해당 컴포넌트를 손볼 때.

### dg-studio 모션·아이콘 반영 뒤 남긴 것 (2026-10-28)

근거: [조작 모션·오버레이 퇴장·아이콘 확장 결정](decisions/2026-10-28-interaction-motion-and-icons.md).

| 항목 | 상태 | 착수 조건 |
| --- | --- | --- |
| `ContextMenu.ItemIcon` | `DropdownMenuItemIcon`을 ContextMenu.Item 안에 그대로 쓸 수 있어 대칭 부품은 미추가 | ContextMenu 쪽 요구가 생기면 |
| Alert·Toast 닫기 X 교체 | 14px 로컬 SVG 유지(Icon 스펙 B1b 별도 목록) | 닫기 X 교체 계획 때 |

### 끌어서 닫기 뒤 남긴 것 (2026-10-31)

근거: [끌어서 닫기·Toast 재배치 결정](decisions/2026-10-31-gesture-dismiss.md).

| 항목 | 상태 | 착수 조건 |
| --- | --- | --- |
| 실기기 터치 QA | Playwright 마우스로만 검증. `touch-action`(Toast `pan-y`, `Sheet.Handle` `none`)은 걸었지만 실제 손가락으로 스크롤과의 다툼은 미확인 | 모바일 기기를 잡을 때. DatePicker 실기기 QA와 함께 |
| Sheet 단계 전환 제스처 | 미구현 — `size`는 소비자가 바꾼다 | 끌어서 fit → tall → full을 넘기자는 요구가 생기면(스냅 지점 정의 필요) |

### 사용 가이드 스킬 예제를 쓰며 드러난 문제 (2026-10-09)

P7에서 42개 컴포넌트 예제와 설명을 소스와 대조하다 나온 라이브러리 쪽 문제. 예제·설명은 지금 동작대로 적었다.

| 항목 | 상태 | 착수 조건 |
| --- | --- | --- |
| DataTable 선택 칸 이름 | `"{caption} {rowKey} 선택"` — rowKey가 내부 id면 그대로 읽힌다 | 행 이름 열 지정 API가 필요해지면 |
| DatePicker 기본 locale | `en-US` | 소비자 기본값 요구가 생기면 |

### 전체 코드 점검 뒤 남긴 것 (2026-11-07)

점검 20건 중 19건은 [#77](https://github.com/DoGeol/dg-design/pull/77)(react 0.30.0·tokens 0.13.1)에서 고쳤다. 아래는 뺀 것.

| 항목 | 상태 | 착수 조건 |
| --- | --- | --- |
| Tooltip Escape | Dialog·Sheet·Popover 안 Tooltip에서 Escape를 누르면 아래 오버레이까지 닫힌다. "스택 미등록" 결정을 유지한다 | 사용처에서 문제가 보고되면 HoverCard처럼 스택에 등록 |
| DatePicker 입력 | 연도 `0000`이 `0001`로 정규화된다 | DatePicker를 손볼 때 |
| DataTable 말줄임 글 | 잘린 글의 전체 내용은 마우스 툴팁으로만 볼 수 있다. 키보드와 터치로는 볼 수 없다 | 셀 상세 보기 요구가 생기면 |
| Popover 접근 이름 | Content `role="group"`에 이름이 없다(`aria-labelledby` 미연결) | Popover를 손볼 때 |
| Toast 낭독 | 미리 채워진 `role="status"`가 마운트되면 일부 스크린리더가 읽지 않는다 | 스크린리더 QA 때 |
| 작은 동작 | Checkbox: 클릭 후 indeterminate가 복구되지 않음. CodeBlock: pending 중 native disabled로 포커스를 잃음. Button: `asChild`+`iconOnly` 경고 오탐. | 해당 컴포넌트를 손볼 때 |
| tokens·빌드·CI | 테스트 `.d.ts`가 npm에 포함된다. `ci.yml`에 `permissions` 블록이 없다. VR 기준이 없으면 CI에서도 스킵된다. VR workers를 100%로 올렸다([#80](https://github.com/DoGeol/dg-design/pull/80), 실측 1회) — 모션 테스트가 흔들리면 `75%`로 낮춘다 | 배포·CI를 손볼 때 |

### 전체 리뷰 수정 뒤 남긴 것 (2026-12-23)

근거: [전체 리뷰 수정에서 바꾼 결정](decisions/2026-12-23-review-fixes.md).

| 항목 | 상태 | 착수 조건 |
| --- | --- | --- |
| 화면 키보드와 Sheet·Dialog | iOS Safari·Android Chrome에서 `sheet--long-form-demo`와 `dialog--titled-form-demo`의 입력에 초점을 준 뒤 저장 버튼과 입력 칸이 키보드 위에 보이는지, 키보드를 내리면 패널이 돌아오는지 미확인 | 실기기 QA 때. 가려지면 `visualViewport` 처리를 정한다 |
| Dialog·Popover·Sheet 안의 표 | 본문이 `overflow-wrap: anywhere`라 칸이 한 글자 폭까지 눌리고 가로 스크롤이 생기지 않는다 | Table을 손볼 때. 칸에 `overflow-wrap: normal` |
| Accordion.SuffixIcon 기본 아이콘 | 아이콘 내용은 소비자가 준다는 결정을 유지했다 | 기본 화살표를 두기로 정하면 |
| 가로로 든 휴대폰의 좌우 노치 | Sheet·Dialog full에 `safe-area-inset-left`·`right`가 없다 | 가로 화면 지원 요구가 생기면 |
| 전체 화면·네이티브 `<dialog>` 안의 Toast | viewport를 마운트 때 `body`에 한 번 만들어 그 안에서 띄운 토스트가 가려진다. 다른 오버레이는 고쳤다 | 사용처가 생기면. 띄우는 순간 붙일 곳을 정한다 |
| Safari의 `filter`가 걸린 네이티브 `<dialog>` | `filter`·`backdrop-filter`가 dialog 자체에 있으면 목록이 dialog 위치만큼 어긋난다. floating-ui가 WebKit에서 두 속성을 배치 기준으로 보지 않는다 | floating-ui가 고치거나 사용처에서 보고되면 |
| Safari RTL 표의 진행 막대 | 가로로 스크롤하면 막대가 표와 함께 밀린다 | RTL 표를 쓰게 되면 |
| 새 디자인 실기기·Firefox | 실제 휴대폰에서 스프링이 끊기지 않는지, 어두운 화면에서 입력 칸 테두리가 보이는지, Firefox의 `linear()`와 Slider 홈을 보지 못했다. dg-studio의 `.dds-*` 덮어쓰기 17줄은 버전을 올릴 때 눈으로 본다 | 실기기 QA 때, dg-studio가 react 0.37.0으로 올릴 때 |
| `Sortable`·`Calendar`·차트 실기기 | iPhone·Android에서 손잡이 끌기와 끝에서 저절로 스크롤하는 것, 달력을 세로로 밀 때 날이 골라지지 않는지, 달 이동이 두 번 읽히는지, 차트를 누른 채 페이지를 스크롤할 때, 차트를 두 번 눌러 구간을 고르는 것과 "끝을 누르세요"가 손가락에 가리지 않는지, 옮긴 값과 순서의 낭독, Firefox | 실기기 QA 때 |
| 신규 부품 스크린리더·실기기 | Select 검색의 활성 옵션 낭독과 검색 Sheet의 화면 키보드, 하위 메뉴 터치, Toast 갱신 낭독, `alertdialog`, `Field.Set` 설명 연결, `Kbd` 기호(⌘·⇧) 읽기, `UploadList` 예제의 진행률·개수 안내, `NumberField`의 고친 값·화살표 값 낭독과 휴대폰 숫자판의 점·빼기 키, iPhone에서 칸을 고친 채 저장을 바로 눌렀을 때 새 값이 저장되는지, `ColorField`의 Safari에서 `onValueCommit`이 불리는 횟수, iPhone·Android의 고르기 창, 네모 칸과 글자 칸의 이름·오류 낭독 | 실기기 QA 때 |
| Command 실기기·Safari | [스펙](specs/2026-12-24-command.md)대로 만들었다. 활성 항목 낭독, 열 때 화면 키보드가 뜨고 창을 가리지 않는지, Windows 한글 자판에서 Ctrl+K, 실제 Safari 앱의 Tab 가두기를 보지 못했다 | 실기기 QA 때 |
| 움직임 실기기 | [스펙](specs/2026-12-28-motion-upgrade.md)대로 만들었다. 실제 휴대폰에서 목록과 토스트의 움직임이 끊기지 않는지, 겹친 토스트를 두드려 펴는 것을 알아채는지 보지 못했다 | 실기기 QA 때. 끊기면 그 움직임을 뺀다 |
| DataTable 고정 머리글·행 열기 실기기 | [스펙](specs/2026-12-28-data-table-upgrade.md)대로 만들었다. 휴대폰에서 `maxHeight` 표의 안쪽 스크롤이 답답하지 않은지, iPhone에서 행을 눌러 열리는지, 화면 낭독기로 화살표 버튼 이름을 듣는지, 열 폭 경계의 값("160px")을 읽는지 보지 못했다 | 실기기 QA 때 |
| Safari 기본 설정의 Tab과 Popover | Safari는 설정을 켜지 않으면 Tab에서 버튼을 건너뛴다. 마지막 입력 칸 뒤에 버튼이 남아 있으면 Popover가 닫히지 않고 초점만 나간다. Option+Tab은 고쳤다 | 사용처에서 보고되면. 모달처럼 초점 칸을 두고 닫는다 |
| dg-studio 숫자 칸·손잡이 교체 | 이미지 편집기와 주문 화면의 숫자 칸은 [`NumberField`](specs/2026-12-24-number-field.md), 두 편집기의 폭 조절은 [`ResizeHandle`](specs/2026-12-24-resize-handle-commit.md)로 바꿀 수 있다. 교체 예가 각 스펙에 있다 | npm에 올라간 뒤 바꾸기로 정하면 |
| dg-studio 색 칸 교체 | 이력서 강조색과 사진 글자색을 [`ColorField`](specs/2026-12-24-color-field.md)로 바꿀 수 있다. 정할 것 두 가지와 교체 예가 스펙에 있다 | npm에 올라간 뒤 바꾸기로 정하면 |

### AI에게 화면을 만들게 한 시험에서 남긴 것 (2026-12-24)

안내만 읽은 AI가 화면 3개(주문 관리, 휴대폰 모임 만들기, 팀 설정)를 세 번 만들었다. 첫 시험의 지적 33건 중 17건이 react 0.35.0에서 풀렸다. 두 번째 시험의 지적 33건 중 25건은 다음 판의 안내와 부품으로 풀렸다. 아래는 남은 것이다. 화면마다 한 번씩만 만든 작은 시험이다. 세 번째 시험 뒤에 고친 것과 `여러 건 처리하기` 가이드는 같은 방법으로 다시 재지 않았다.

| 항목 | 상태 | 착수 조건 |
| --- | --- | --- |
| 할 일별 가이드 다음 장 | 삭제, 폼 저장, 자동 저장, 상세 열기, 여러 조건 필터, 여러 건 처리 6장이 있다. 초대·권한 바꾸기, 모바일 화면 틀(머리글·안전 영역)은 없다 | 같은 흐름을 앱이 두 번 새로 짜면 |
| 가이드 길이 | 8~12KB로 목표 8KB를 넘는다 | 새 장을 더하거나 AI가 앞부분만 읽고 틀리면 줄인다 |
| 값 함수의 묶음 크기 | `@dg-design/react/date-picker`에서 `parseDate`만 가져와도 피커 전체가 딸려 온다. 서버 컴포넌트에서는 부를 수 없다 | 날짜 함수만 쓰는 화면이 생기면 진입점을 나눈다 |
| Toast 위치 | 하단에 고정한 버튼을 몇 초 가린다. 안내는 막대를 위에 두라고 한다 | 하단 고정 줄을 꼭 써야 하는 화면이 생기면. 띄우는 거리 변수를 검토 |
| 밀도 감지 훅 | 공개 훅이 없어 앱이 `MutationObserver` 코드를 옮겨 적는다 | 필터 말고 다른 화면도 같은 코드를 쓰면 공개한다 |
| Switch 설명 간격 | 모바일 밀도에서 라벨과 설명 사이가 20.5px로 벌어진다 | 모바일 설정 화면을 다듬을 때 |
| MultiSelect Sheet의 남은 글자 | 일부만 맞는 옵션이 보이면 "완료"가 친 글자를 알리지 않고 버린다. 만들기만 남으면 같은 문구가 목록과 버튼에 두 번 보인다 | 실제 사용에서 헷갈린다는 말이 나오면 |
| 치던 값 확정 | 버튼을 눌러도 입력에 포커스가 남는 경우를 흉내 내 고쳤다. iOS Safari에서 그런지는 실기기로 보지 못했다 | 실기기 QA 때 함께 |

## 알아두면 첫 시도에서 안 틀리는 것

실측으로 확인된 것들 — 재현 경로와 근거는 `docs/decisions/`에 있다.

| 사실 | 영향 |
|------|------|
| jsdom은 `animationDuration`이 `auto`라 `use-presence`의 `exitDurationMs`가 **항상 0** | 오버레이 퇴장·재열림은 유닛 테스트로 검증 불가. `apps/visual-regression/tests/overlay-exit.spec.ts`가 그 구간을 담당한다 |
| `playwright.config`의 `use.reducedMotion`이 `matchMedia`에 **반영되지 않는다** | reduced-motion 검증은 테스트마다 `page.emulateMedia()`로 직접 걸어야 한다 |
| VR은 `*--state-matrix`를 우선 집는다 | 기능 테스트용 데모 스토리는 **닫힌 상태로** 둔다(열어두면 오버레이가 트리거를 덮어 클릭이 막힌다) |
| 퇴장 애니메이션 keyframes는 `internal/overlay-motion.css`에 공용으로 있다 | 새 오버레이는 값이 같으면 그것을 참조한다. 진짜 다른 모션만 자기 파일에 |

## 처리된 것

30건 중 30건. 큰 갈래만:

- **P1 6건** — 중첩 오버레이가 조상을 닫던 문제, controlled 리셋 미반영, Field 미연동 3종, z-index 부재, 보조 텍스트 AA 미달, CSS 트리셰이킹 차단
- **기능 공백** — Toast(+ live region 정책 신설) · Alert · Spinner · Progress · Button loading · Button critical intent
- **버그 6건** — 사라진 옵션 선택, RadioGroup 접근 이름, ContextMenu 포커스 소실, Tooltip 그룹 스킵, 닫히는 오버레이 inert, DropdownMenu ArrowUp
- **테스트 인프라** — Button 테스트 신설, 오버레이 퇴장·재열림 Playwright 커버리지
- **다듬기 8건** — keyframes 공용화, 닫힘 prop·`initialFocusRef` 비대칭 해소, `aria-controls`·`aria-hidden` 보강, i18n 경로, 테두리 정책, easing 토큰
- **D1·D2** — compound 서브컴포넌트 named export, `Tabs.Content` tabIndex override. 근거는 [compound named export 결정](decisions/2026-09-06-compound-named-exports.md)
- **C3 색 회귀** — 스크린샷 테스트에 색 텍스트 스냅샷(`*.txt`) 추가. 임계 없음이라 1값 차이도 잡히고 `-u`가 항상 갱신. 근거는 [배포 자동화 결정](decisions/2026-09-06-release-automation.md)의 후속 항목
- **릴리스 운영** — npm trusted publishing + changesets/action으로 자동화. 근거는 [배포 자동화 결정](decisions/2026-09-06-release-automation.md)
- **스킬 예제 점검 4건** — ContextMenuItem `tabIndex`, StatePanel.Loading `aria-live`, FileInput 라벨, Field.ErrorMessage 사용자 `id`. [#58](https://github.com/DoGeol/dg-design/pull/58)(react 0.27.0). StatePanel 스크린리더 청취는 미검증
- **A5 완료** — Tabs에 이어 Skeleton·Avatar·Separator·Collapsible·Accordion 추가. Accordion duplicate value ID P1 수정과 독립 재QA까지 완료
