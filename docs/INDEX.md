# 문서 색인

에이전트는 **여기서 필요한 문서를 골라 한 번에 찾아간다.** 전체를 훑지 않는다.

## 규칙

- **결정 기록**(`decisions/`) — "왜 이렇게 했나". 현행 판단의 근거. 여기가 먼저다
- **스펙**(`specs/`) — 진행 중인 작업 명세. 완료되면 `specs/archive/`로 옮긴다
- **아카이브**(`specs/archive/`) — 이력. 현행 규칙의 근거로 삼지 말 것. 구현 결과는 코드가 진실이다
- **계획**(`plans/`) — 배치 단위 진행 계획과 결과. 스펙이 "무엇"이면 계획은 "누가 어떤 순서로". 완료된 계획은 상태 줄에 완료를 적고 그대로 둔다
- **QA 기록**(`qa/`) — 배치별 독립 QA 결과. 재발 방지용 근거이지 현행 규칙은 아니다
- 인터뷰 기록(`*-interview.md`)은 **재결정할 때만** 읽는다. 구현에는 불필요하다
- 문서 하나가 10KB를 넘으면 분할을 검토한다

## 후속 작업

[follow-ups.md](follow-ups.md) — DatePicker·Table v2 실기기 QA, dg-studio 모션·아이콘 반영 뒤 남긴 것, "모르면 첫 시도에서 틀리는" 실측 사실 4가지.

## 계획

| 문서 | 상태 | 다루는 것 |
|------|------|-----------|
| [2026-12-27 새 디자인 적용](plans/2026-12-27-new-look.md) | 완료(react 0.37.0 · tokens 0.15.0) | 회색 그림자 네 단계, 솟은 입력 칸, 크기 28·32·40·48, 스프링 움직임. 바꿀 순서와 앱에 주는 영향 |
| [2026-10-09 flex 적용 구현](plans/2026-10-09-flex-adoption.md) · [인계](handoff/2026-10-09-flex-adoption.md) | 승인 · **P0~P7 전부 배포**(react 0.21.0 · tokens 0.10.0), 후속 xsmall·작은 크기·X hover react 0.22.0, xsmall 역할 토큰·조작 영역 react 0.23.0 · tokens 0.11.0, TextArea 높이·조절·작은 크기 확장 react 0.24.0 | P0 문서·가드 → P1 역할 토큰·밀도 → P2 외관 → P3 접근성·API → P4 새 종류 → P5 표시 방식 → P6 폼 확장 → P7 사용 가이드 스킬 |
| [2026-10-06 다크 모드 부유 패널 경계](plans/2026-10-06-dark-overlay-boundary.md) | 완료 · 배포(react 0.17.3) | 다크에서 패널이 페이지에 묻히는 문제의 실측·원인, 테두리 1px 변경 범위와 검증 |
| [2026-09-27 DatePicker 구현](plans/2026-09-27-datepicker.md) | npm 0.16.1 배포 · 실기기 QA 후속 | 값·DST 기술 게이트, 입력·달력·반응형 패널, 검증 순서와 작업 배정 |
| [2026-09-25 Table v2 사용성·대량 데이터](plans/2026-09-25-table-v2.md) | npm 0.16.0 배포 · 스크린리더 QA 후속 | 데이터 기반 API 2종, 1만 행 가상화, 정렬·필터·선택, 고정 헤더·열의 단계별 계획 |
| [2026-08-28 우선순위 컴포넌트](plans/2026-08-28-priority-components/) | 완료 0.12.0 | 컴포넌트별 계획 5개(accordion·avatar·collapsible·separator·skeleton), QA는 `qa/` 같은 이름 |
| [2026-09-06 잔여 작업](plans/2026-09-06-remaining-work.md) | 완료 | PR #59 스크린샷·D1/D2·승격 2차·dg-studio 교체 네 트랙, 서브에이전트 배정과 결과 |

## 가이드

[customization.md](customization.md) — 소비 프로젝트 커스터마이즈 계약: 공개/비공개 표면, `@layer` 규칙, `createTheme`, 예시 3종.

## 검토

| 문서 | 상태 | 다루는 것 |
|------|------|-----------|
| [flex 전체 컴포넌트 시안](design/2026-10-09-flex-all-components/README.md) | 생성 완료 · 구현 전 | 38개 공개 컴포넌트, 10개 채택 보드, 갤러리·프롬프트 |
| [flex 전체 시안 검수](design/2026-10-09-flex-all-components/QA.md) | 시각 검토 | 보드별 존재·상태 확인, 보정3건, 구현 전 차이 |
| [flex → dg-design 적용 검토](reports/flex-adoption-review/README.md) | 제안 · 구현 전 | React 0.17.3 / tokens 0.8.0 기준, 출처와 보존 계약 |
| [컴포넌트 38개 비교](reports/flex-adoption-review/components.md) | 제안 | 유지·확장·새 종류와 앱 조합의 경계 |
| [조합 API 검토](reports/flex-adoption-review/composition.md) | 제안 | 선택·메뉴·작업 패널·모바일·데이터 계약 |
| [토큰 적용 검토](reports/flex-adoption-review/tokens.md) | 제안 | 역할 토큰, 치수 대응, 색·타이포·Tailwind |
| [직접 업데이트 순서](reports/flex-adoption-review/plan.md) | 제안 | 변경 묶음, 완료 조건, 호환성·전환·검증 |
| [컴포넌트별 디자인 적용안](reports/flex-adoption-review/design-application/README.md) | 제안 · 렌더링 검증 전 | 현재 CSS와 적용 후 외형·공통 프로필·신규 종류 |
| [입력·선택 12개 적용안](reports/flex-adoption-review/design-application/forms.md) | 제안 | 폼·선택·날짜·업로드의 치수·상태·모바일 |
| [탐색·메뉴 7개 적용안](reports/flex-adoption-review/design-application/navigation.md) | 제안 | 탭·명령·경로·페이지·접힘의 표현 |
| [표면·레이어 7개 적용안](reports/flex-adoption-review/design-application/surfaces.md) | 제안 | Dialog·Sheet·Popover·Card 등의 구조와 표면 |
| [데이터·피드백 12개 적용안](reports/flex-adoption-review/design-application/data-feedback.md) | 제안 | 표·사람·배지·알림·로딩 표현 |
| [스킬 미사용 재검토 비교](reports/flex-adoption-review/skill-free-comparison/README.md) | 비교 · 구현 전 | 앞선 안과 원문 우선안의 차이, HTML 비교판 |
| [스킬 미사용 38개 컴포넌트 비교](reports/flex-adoption-review/skill-free-comparison/components.md) | 비교 | 변경·유지 판단과 신규 종류의 우선순위 |
| [B 치수 명세](reports/flex-adoption-review/skill-free-comparison/design-application/README.md) | 제안 · 구현 전 | B를 A 수준 구체 치수로 고정, 유도 규칙·A와 차이, Storybook 비교 사용법 |
| [B 입력·선택 12개](reports/flex-adoption-review/skill-free-comparison/design-application/forms.md) | 제안 | 현재·A·B 치수표와 외관·상태·다크·모바일 |
| [B 탐색·메뉴 7개](reports/flex-adoption-review/skill-free-comparison/design-application/navigation.md) | 제안 | 같은 형식 |
| [B 표면·레이어 7개](reports/flex-adoption-review/skill-free-comparison/design-application/surfaces.md) | 제안 | 같은 형식 + 작업 패널 시나리오 |
| [B 데이터·피드백 12개](reports/flex-adoption-review/skill-free-comparison/design-application/data-feedback.md) | 제안 | 같은 형식 + 비교 표 시나리오 |
| [B 새 종류 3개](reports/flex-adoption-review/skill-free-comparison/design-application/new-kinds.md) | 제안 | List·Chip·PropertyField와 폼·사람 선택·객체 목록 시나리오 |
| [A·B 공통 관점 보완](reports/flex-adoption-review/gaps.md) | 검토 | 다크·모바일·box 입력 대비·브랜드 3안·포털·인프라·출처 의존 |
| [A·B 이중검토 종합](reports/flex-adoption-review/review/synthesis.md) | 검토 완료 · 결정 반영 | Claude·Gemini 2라운드 결과, 합의 8개, 사용자 결정 4개, 구현 스펙 후보 순서 |
| [Gemini 1라운드](reports/flex-adoption-review/review/gemini-round1.md) · [Claude 답변](reports/flex-adoption-review/review/claude-round1.md) · [Gemini 2라운드](reports/flex-adoption-review/review/gemini-round2.md) | 검토 기록 | 지적 17건과 판정·조치·재반박 |
| [flex A·B 보강 시안](design/2026-10-09-flex-ab-supplement/README.md) | 11–14 완료 · 구현 전 | A·B 11–14 보드, 범위 결정, codex 한도 경위, 확인된 결함 |
| [flex A·B 보강 시안 브리프](design/2026-10-09-flex-ab-supplement/BRIEF.md) | 생성 지침 | DDS 기반 A·B 보드, 고정 조건과 치수표 |

## 결정 기록

| 문서 | 상태 | 다루는 것 |
|------|------|-----------|
| [2027-01-01 한글 처리 패키지](decisions/2027-01-01-toolkit.md) | 활성 | `packages/toolkit`의 함수 이름, 검색을 글쇠로 견주는 까닭, 사전 없이 하는 발음과 못 하는 것, 잘못된 수에 오류를 던지는 까닭 |
| [2026-12-29 Sortable 목록 사이](decisions/2026-12-29-sortable-group.md) | 활성 | 엔진을 따로 둔 까닭, 마우스와 손가락의 잡는 곳, 옮긴 항목을 자리로 찾는 까닭 |
| [2026-12-29 앱 틀](decisions/2026-12-29-app-shell.md) | 활성 | 스크롤을 페이지가 하는 까닭, 40rem 기준, 상단바가 격자 끝까지 걸치는 까닭, 서랍 |
| [2026-12-29 시각 고르기](decisions/2026-12-29-time-field.md) | 활성 | 값의 모양, 친 글자를 읽는 법, 딱 맞는 항목만 칠하는 까닭, 자정을 넘기지 않는 까닭 |
| [2026-12-29 앱이 우회하던 곳](decisions/2026-12-29-app-gaps.md) | 활성 | Toast 자리·Dialog 아래 창·면 없는 Alert·한 행 StatePanel·FilterToolbox flush의 이름과 까닭 |
| [2026-12-29 검토에서 찾은 결함](decisions/2026-12-29-review-defects.md) | 활성 | 툴팁을 스택에 올린 까닭, 날짜 부품의 기본 언어, 감싼 옵션의 이름을 알아내는 법 |
| [2026-12-29 부품별 움직임 다듬기](decisions/2026-12-29-part-motion.md) | 활성 | 오류 문구·툴팁·상태 아이콘·진행 막대·누르기·목차·알림 수의 움직임, 아이콘을 감싼 상자에 거는 까닭, 넣지 않은 것 |
| [2026-12-29 스켈레톤 고도화](decisions/2026-12-29-skeleton-upgrade.md) | 활성 | 빛의 움직임 셋, 0.2초 기다리고 0.4초 두기, 빛의 색을 고른 까닭, 차트가 코드를 따로 갖는 까닭 |
| [2026-12-29 달력에서 react-aria 빼기](decisions/2026-12-29-calendar-own.md) | 활성 | 달력을 직접 만든 까닭, 파일이 나눠 맡는 일, 옛 달력과 견준 결과와 달라진 점, 문구는 한국어·영어만 |
| [2026-12-29 의존성 버전 점검](decisions/2026-12-29-dependency-updates.md) | 활성 | Dependabot 설정의 까닭, 묶는 법, 종류별 PR 처리법, 취약점 막기 |
| [2026-12-30 화면으로 묶어 본 검토](decisions/2026-12-30-screen-review.md) | 활성 | 모바일 입력을 56에서 44로 줄인 까닭, 두 칸 폼, 고대비 모드에서 경계를 남기는 법 |
| [2026-12-31 끄는 동안의 모양](decisions/2026-12-31-drag-look.md) | 활성 | 앱이 꾸민 항목을 끌 때 무엇을 지키고 무엇을 덮는지, 카드를 맨 위 층에 올리는 법, 마우스로 끌 때 초점 링을 없애는 법 |
| [2027-01-01 스크롤 끝 흐리기](decisions/2027-01-01-scroll-fade.md) | 활성 | 마스크와 바탕색 띠를 나눈 까닭, 스크롤 애니메이션이 옛 모습을 남기는 것과 `1ms`를 적는 까닭 |
| [2027-01-01 기다리는 동안의 부품](decisions/2027-01-01-waiting-parts.md) | 활성 | Image가 서버가 그린 그림을 감추지 않는 까닭, 탭의 건수 두 모양과 `lazy`, 글 상자 안 버튼의 구조, 이동 중 표시 |
| [2027-01-01 대화 화면 부품](decisions/2027-01-01-chat.md) | 활성 | 내 말풍선의 색, 보내지 못한 글의 재전송·삭제 자리, 올리면 놓아주는 스크롤과 Safari의 휠, 읽던 자리를 지키는 법 |
| [2026-12-28 차트 고도화](decisions/2026-12-28-chart-upgrade.md) | 구현 완료 | 값이 바뀔 때의 움직임, 구간을 골라 앱에 알려 주기 |
| [2026-12-28 움직임 더하기](decisions/2026-12-28-motion-upgrade.md) | 구현 완료 | 달 넘김, 목록 추가와 삭제, 탭 내용, 겹치는 토스트의 안과 떨어뜨린 안 |
| [2026-12-28 DataTable 고도화](decisions/2026-12-28-data-table-upgrade.md) | 구현 완료 | 고정 머리글, 행 열기, 열 폭, 행 펼치기의 방향과 떨어뜨린 안. 세부 다섯 가지는 스펙에서 정한다 |
| [2026-12-28 차트 패키지](decisions/2026-12-28-chart-package.md) | 활성 | `packages/chart`를 따로 둔 까닭, 색 순서를 계산한 법, 하지 않은 것 |
| [2026-12-28 새 디자인](decisions/2026-12-28-new-look.md) | 활성 | 높이 네 단계, 솟은 입력 칸, 크기 28·32·40·48, 스프링 움직임, 부품별로 바꾼 것, Safari 움직임 수정 |
| [2026-12-25 간소화 스프레드시트 구현](decisions/2026-12-25-web-sheet-implementation.md) | 활성 | `packages/sheet` 구조를 고른 까닭, 쓰는 앱이 알아야 할 것, 확인하지 못한 것 |
| [2026-12-23 전체 리뷰 수정](decisions/2026-12-23-review-fixes.md) | 활성 | `bg-layer-floating`·터치 입력 16px·`color-scheme`, Switch·Slider 트랙 경계, Button outline·loading `aria-disabled`, Pagination `asChild` |
| [2026-11-08 이미지 편집 아이콘](decisions/2026-11-08-image-editor-icons.md) | 활성(0.31.0 배포) | 편집용 13종 추가(총 50종), 공통 IconBase 계약·changeset·소비 경계 |
| [2026-11-04 DatePicker 컴팩트 팝오버](decisions/2026-11-04-datepicker-compact-popover.md) | 활성 | 날짜 칸·이동 버튼 `max(touch-target, 32px)`(마우스 32 · 터치 44), 팝오버 폭·월 basis를 칸에서 계산(단일 258px · 범위 498px), 패딩 유지 |
| [2026-11-01 터치 기기 touch-target 폴백](decisions/2026-11-01-touch-target-coarse.md) | 활성 | 밀도 없이 `@media (pointer: coarse)`에서 `--dds-size-touch-target` 44px과 입력 글자 16px(`font-size-field`·`font-size-field-xsmall`·`line-height-field-xsmall`)(flex P1 개정), 밀도 `::before` 확장은 밀도 전용 유지 |
| [2026-10-31 끌어서 닫기·Toast 재배치](decisions/2026-10-31-gesture-dismiss.md) | 활성 | 공용 `use-drag-dismiss`(50% 또는 0.11px/ms·고무줄 1/3·놓기 직전 100ms 속도), 멈춘 자리에서 이어 빠지는 퇴장, Toast FLIP 재배치, `Sheet.Handle` 추가 |
| [2026-10-31 조작 색 전환 확대·Alert 진입](decisions/2026-10-31-motion-sweep.md) | 활성 | 47개 전수 조사 뒤 Switch 트랙·Checkbox 박스·Chip·Tabs·Breadcrumb·달력 날짜·FileInput에 색 전환(reduce에서도 유지), Alert 진입 `@starting-style`, 메뉴 항목·표 행·Slider는 일부러 제외 |
| [2026-10-28 조작 모션·오버레이 퇴장·아이콘 확장](decisions/2026-10-28-interaction-motion-and-icons.md) | 활성 | Button 색 전환·누름 0.98(`motion` prop 밖), 오버레이 퇴장 fast, reduce는 오버레이 전부 none 대신 opacity 페이드(§6 개정), 아이콘 16종 추가·Alert 상태 아이콘 공개, `DropdownMenu.ItemIcon` |
| [2026-10-09 사용 가이드 스킬](decisions/2026-10-09-usage-skill.md) | 활성 · 구현(P7) | dg-design 소유·프로젝트 독립 예제 스킬, 패키지에 스킬 + 에이전트용 설정 가이드 md, layout은 최소 권장사항 + 프로젝트 로컬 파일 |
| [2026-10-09 flex 적용 방향](decisions/2026-10-09-flex-adoption-direction.md) | 활성 · 구현(react 0.21.0) | A 기본 + B 사용례, 모서리 입력 4·버튼 6, outline 기본 + 모바일 확장, 브랜드 createTheme #1550A9 |
| [2026-10-06 부유 패널 테두리](decisions/2026-10-06-floating-panel-border.md) | 활성 | 패널 경계는 그림자가 아니라 테두리 1px, Sheet는 안쪽 변만, 화살표 오프셋 보정 |
| [2026-09-27 DatePicker 구현 결정](decisions/2026-09-27-datepicker-implementation.md) | npm 0.16.1 배포 · 실기기 QA 후속 | 엄격한 날짜 입력·DST 후보, 달력 훅과 DDS 오버레이, 반응형 레이아웃·패키지 export |
| [2026-08-14 토큰 체계와 a11y 기준선](decisions/2026-08-14-dds-token-system.md) | 활성 | 토큰 이름 문법, hover 축 추가, 대비 검사 도입, focus/disabled 관습 |
| [2026-08-15 0.1.0 구현 중 결정](decisions/2026-08-15-dds-010-implementation.md) | 활성 | Vite CSS raw copy, lightness/chroma 배열, 컴포넌트 위임값, 브릿지 범위, publish 운영 |
| [2026-08-15 Badge + intent 축](decisions/2026-08-15-badge-intent-axis.md) | 활성 | 컴포넌트 로드맵 A→B→C→D, intent 6종 확정, outline·hover/pressed 제외 근거 |
| [2026-08-15 Badge 구현 중 결정](decisions/2026-08-15-badge-intent-axis-implementation.md) | 활성 | warning solid 반전, chroma 비율 프로파일, Badge 치수·웨이트, hue 실값 |
| [2026-08-15 Checkbox·Switch 구현 중 결정](decisions/2026-08-15-checkbox-switch-implementation.md) | 활성 | stroke 스텝, 컨트롤 치수, vitest 구성·jsdom 함정, dts exclude |
| [2026-08-15 TextField 구현 중 결정](decisions/2026-08-15-textfield-implementation.md) | 활성 | Field context 설계, focus/readonly 스타일, 시각 회귀 인프라 전체 설계 |
| [2026-08-15 Dialog 구현 중 결정](decisions/2026-08-15-dialog-implementation.md) | 활성 | presence computed-길이 방식, portal 컨테이너·inert 규칙, 모션 토큰 값 |
| [2026-08-16 DropdownMenu 구현 중 결정](decisions/2026-08-16-dropdown-menu-implementation.md) | 활성 | 첫 항목 포커스, DOM 조회 roving, mousedown 외부판정, 스택 모달/비모달 분리 |
| [2026-08-16 Select 구현 중 결정](decisions/2026-08-16-select-implementation.md) | 활성 | use-overlay 추출, 라벨 등록 하이브리드(D1), 키 분기, Trigger CSS 복제 근거 |
| [2026-08-16 소형 묶음 구현 중 결정](decisions/2026-08-16-small-batch-implementation.md) | 활성 | autoResize 배타 설계, 라디오 네이티브 위임, outline 변수 재사용 |
| [2026-08-16 Tooltip·Popover 구현 중 결정](decisions/2026-08-16-tooltip-popover-implementation.md) | 활성 | Provider ref 신호, use-overlay 옵션화 수용(D1), Popover.Arrow 합성 |
| [2026-08-16 소형 묶음 2 구현 중 결정](decisions/2026-08-16-small-batch-2-implementation.md) | 활성 | NB 단층 CSS·children Omit, HC 스케줄 복제·비모달 스택·트리거 a, defaultOpen 데모 |
| [2026-08-16 파생 3종 구현 중 결정](decisions/2026-08-16-batch-3-implementation.md) | 활성 | select-core 추출·useOptionRegistry, Sheet side는 Root·radius 0, ContextMenu primitive 직결, **레시피 코드젠 불채택과 새 트리거** |
| [2026-08-17 알림 묶음 구현 중 결정](decisions/2026-08-17-feedback-batch-implementation.md) | 활성 | inert 면제 범위, z-toast·linear easing 근거, Toast 타이머·마크업, VR reducedMotion 무효 발견 |
| [2026-08-19 테마 생성기 구현 중 결정](decisions/2026-08-19-theme-generator-implementation.md) | 활성 | **솔버 비단조 버그(hue 264)와 노랑 전제 반전**, tsc 방출·index 재수출, Tailwind 실측 3건 |
| [2026-08-19 어드민 1차 구현 중 결정](decisions/2026-08-19-admin-batch-implementation.md) | 활성 | Tabs onFocus 활성화·키 별칭 roving·hidden display 함정, Table border-collapse, barrel 정렬 실수 |
| [2026-08-28 우선순위 컴포넌트 1차 구현 중 결정](decisions/2026-08-28-priority-components-batch-implementation.md) | 활성 | 5종 구현 경계, Accordion duplicate value ID P1 수정, Storybook P2 보완, 최종 검증 |
| [2026-09-05 컴포넌트 구성 규칙](decisions/2026-09-05-component-composition-rules.md) | 활성 | leaf·compound·preset 판별 순서, 서브컴포넌트 이름 관례, dg-studio 승격 후보 판정 |
| [2026-09-05 승격 1차 구현 중 결정](decisions/2026-09-05-studio-promotion-batch-implementation.md) | 활성 | StatePanel compound 형태, Slider 채움 변수, segmented 강제 horizontal, Tabs responsive matchMedia, Alert actions slot |
| [2026-09-06 배포 자동화](decisions/2026-09-06-release-automation.md) | 활성 | npm trusted publishing(OIDC)+changesets/action v2, Version PR 머지=배포 승인, setup-node registry-url·pnpm 11 함정 |
| [2026-09-06 compound named export](decisions/2026-09-06-compound-named-exports.md) | 활성 | RSC 경계에서 객체 export 실패 근거, `{Compound}{Sub}` 규약, Tabs.Content tabIndex override |
| [2026-09-06 승격 2차 구현 중 결정](decisions/2026-09-06-studio-promotion-batch-2-implementation.md) | 활성 | SaveStatus·MultiSelect 검색/onCreate·FileInput 구현 결정, 디자인 검토 5건 전후 값, `[hidden]` vs display 함정 |
| [2026-09-13 컴포넌트 모션 API](decisions/2026-09-13-component-motion-api.md) | 활성 | `motion` prop 6종과 기본값(Avatar만 none), 기존 토큰 재사용, 포인터 대 키보드 판별, 공용 FLIP 헬퍼, VR 기준 CI 전용 갱신 |
| [2026-09-25 Table v2 구현 중 결정](decisions/2026-09-25-table-v2-implementation.md) | 활성 | dual API, 순수 데이터 모델, 네이티브 표 가상화, 접근성·패키지 export 판단 |

## 스펙

| 문서 | 상태 | 다루는 것 |
|------|------|-----------|
| [2026-11-04 Carousel 스펙](specs/2026-11-04-carousel.md) | 승인 · 구현 전 | scroll-snap 기반 compound, 마우스 드래그·키보드·inert, 자동재생 제외, 질문 10개 추천대로 확정, 소비처 게이트 미확인 |
| [2026-12-28 DataTable 고도화 스펙](specs/2026-12-28-data-table-upgrade.md) | 구현 완료 | 고정 머리글, 행 열기, 열 폭, 행 펼치기의 API와 합격 조건 |
| [2026-12-28 움직임 스펙](specs/2026-12-28-motion-upgrade.md) | 구현 완료 | 달 넘김, `useListMotion`, 탭 내용, 겹치는 토스트 |
| [2026-12-28 차트 고도화 스펙](specs/2026-12-28-chart-upgrade.md) | 구현 완료 | 값이 바뀔 때의 움직임, `onRangeChange` |
| [2026-12-24 간소화 스프레드시트 스펙](specs/2026-12-24-web-sheet.md) | 구현 완료(실제 Excel·기기 확인 남음) | 새 패키지 `@dg-design/sheet`. xlsx를 열어 고치고 받는다. 표와 명령 함수만 낸다. [계획](plans/2026-12-25-web-sheet.md), [조사](reports/web-sheet-research/) |
| [2026-12-24 확인 창(alertdialog) 스펙](specs/2026-12-24-alert-dialog.md) | 구현 완료 | `role="alertdialog"`면 바깥 누름으로 닫히지 않는다. 새 prop 없음 |
| [2026-12-24 Avatar.Group 스펙](specs/2026-12-24-avatar-group.md) | 구현 완료 | 지름의 1/4 겹침, `mask` 분리선, `Avatar.Count` |
| [2026-12-24 ButtonGroup 스펙](specs/2026-12-24-button-group.md) | 구현 완료 | 붙은 버튼, solid·weak는 1px 틈 |
| [2026-12-24 DataTable 서버 모드 스펙](specs/2026-12-24-data-table-server.md) | 구현 완료 | `manual`·`totalCount`, `loading`은 막대와 Skeleton 두 모양 |
| [2026-12-24 Field.Set·Legend 스펙](specs/2026-12-24-field-set.md) | 구현 완료 | 네이티브 fieldset, 그룹 오류는 글과 낭독만 |
| [2026-12-24 Select 검색 스펙](specs/2026-12-24-select-search.md) | 구현 완료 | `search="content"`, 서버 검색, MultiSelect와 공용 훅 |
| [2026-12-24 하위 메뉴 스펙](specs/2026-12-24-submenu.md) | 구현 완료 | `Sub`·`SubTrigger`·`SubContent`, 좁으면 아래로 |
| [2026-12-24 Toast 갱신 스펙](specs/2026-12-24-toast-update.md) | 구현 완료 | `toast()`가 `update`·`close`를 돌려준다 |
| [2026-12-24 Command·Kbd 스펙](specs/2026-12-24-command.md) | 구현 완료 | 단축키 표시, 명령 팔레트, 모달의 Tab 가두기 |
| [2026-12-24 Calendar 스펙](specs/2026-12-24-calendar.md) | 구현 완료 | 펼친 달력(하루·기간·날짜 점), 서버 렌더링과 오늘 표시 |
| [2026-12-24 올린 파일 목록 예제 스펙](specs/2026-12-24-file-list-example.md) | 구현 완료 | 새 부품 없이 `List`·`Progress`를 조합한 `UploadList` 예제, 목록과 폼 값, 삭제 뒤 포커스 |
| [2026-12-24 Select 값 비우기 스펙](specs/2026-12-24-select-empty-option.md) | 구현 완료 | `value=""` 옵션으로 비운다. X 버튼·새 prop 없음 |
| [2026-12-24 NumberField 스펙](specs/2026-12-24-number-field.md) | 구현 완료 | `number \| null` 입력, blur·Enter에 확정, 범위 밖은 가까운 값으로, 쉼표 기본 |
| [2026-12-24 ColorField 스펙](specs/2026-12-24-color-field.md) | 구현 완료 | 네이티브 색 칸 + `#rrggbb` 글자 칸, 글자는 blur·Enter에 확정, 고르다 취소하면 처음 값 |
| [2026-12-24 ResizeHandle 확정 콜백 스펙](specs/2026-12-24-resize-handle-commit.md) | 구현 완료 | `onValueCommit`으로 조절이 끝났을 때 한 번 저장, 취소하면 부르지 않음 |
| [2026-10-27 Icon 스펙](specs/2026-10-27-icon.md) | 승인 · 구현 전 | 자체 SVG 세트 `react/icon`, B1a 새 하위 경로 · B1b 내부 SVG 교체 |
| [2026-10-27 ToggleGroup 스펙](specs/2026-10-27-toggle-group.md) | 승인 · 구현 전 | single·multiple 토글 묶음, react-aria useToggleButtonGroup |
| [2026-10-27 TableOfContents 스펙](specs/2026-10-27-table-of-contents.md) | 승인 · 구현 전 | inline·collapsible 목차, aria-current=location, 선택형 관찰 훅 |
| [2026-10-27 ResizeHandle 스펙](specs/2026-10-27-resize-handle.md) | 구현 완료 | role=separator 크기 조절 손잡이 + useResizeHandle |
| [2026-10-27 CodeBlock 스펙](specs/2026-10-27-code-block.md) | 승인 · 구현 전 | 이름 있는 스크롤 영역, filename, 복사(CopyButton) |
| [2026-10-09 P3 접근성·API 스펙](specs/2026-10-09-p3-a11y-api.md) | npm 0.19.0 배포 | 메뉴 체크·라디오 항목, 옵션 label·textValue, DataTable align, Toast action |
| [사용 가이드 스킬](decisions/2026-10-09-usage-skill.md) · [설정 가이드](../packages/react/AGENT-SETUP.md) | npm react 0.21.0 배포 | P7 — 컴포넌트 42개 예제(`packages/react/skill-src`) → 패키지 스킬 `skill/dg-design` |
| [2026-10-09 P6 폼 확장 스펙](specs/2026-10-09-p6-form-variants.md) | npm react 0.21.0 배포 | TextField·TextArea `variant` box·line(모바일 밀도 전용) |
| [2026-10-09 P5 표시 방식 스펙](specs/2026-10-09-p5-presentation.md) | npm react 0.21.0 배포 | Dialog·Sheet 작업형 부품(Toolbar·Body·Aside·Footer), Dialog·Sheet `size`, Select·MultiSelect `presentation` |
| [2026-10-09 P4 새 종류 스펙](specs/2026-10-09-p4-new-kinds.md) · [구현 계획](plans/2026-10-09-p4-new-kinds.md) | npm react 0.20.0 · tokens 0.10.0 배포 | List·SectionHeader, Chip·FilterChip, FilterToolbox, Select chip 트리거, PropertyField, 목록·설정 행 토큰 |
| [2026-09-27 DatePicker 스펙](specs/2026-09-27-datepicker.md) | npm 0.16.1 배포 · 실기기 QA 후속 | 단일/범위 × 날짜/시간, 시간대, 모바일 시트, 프리셋, 합격 조건 |
| [2026-09-25 Table v2 구현 스펙](specs/2026-09-25-table-v2.md) | npm 0.16.0 배포 · 스크린리더 QA 후속 | 공개 API, 구현 경계, 합격 조건 |

## QA

| 문서 | 상태 | 다루는 것 |
|------|------|-----------|
| [2026-09-27 DatePicker QA](qa/2026-09-27-datepicker.md) | npm 0.16.1 배포 · 실기기 QA 대기 | 값·DST·브라우저·모바일 자동 검증과 남은 실기기 검증 |
| [2026-09-25 Table v2 QA](qa/2026-09-25-table-v2.md) | npm 0.16.0 배포 · 스크린리더 QA 대기 | 1만 행·고정 열·접근성·브라우저 성능 실측과 남은 스크린리더 검증 |

## 아카이브 (완료)

[specs/archive/README.md](specs/archive/README.md) — 릴리스별 완료 스펙 17건 목록. 현행 규칙의 근거로 삼지 말 것.
