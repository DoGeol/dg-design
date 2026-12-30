# @dg-design/tokens

## 0.17.0

### Minor Changes

- 0238765: 화면마다 손으로 만들던 제목 줄, 글자 링크, 창의 닫기 단추를 더했다.
  
  - `Heading` — 페이지(24, 모바일 22)·묶음(18)·카드(16) 제목 줄. 건수, 설명, 오른쪽 행동을 받고 좁으면 행동이 아래로 내려간다.
  - `TextLink` — 글 속 링크(늘 밑줄)와 홀로 선 링크. `arrow="back"`·`"forward"`로 되돌아가기와 "모두 보기"를 그린다.
  - 내용 없는 `<Dialog.Close />`·`<Sheet.Close />`가 X 단추(이름 "닫기")를 그린다. `Toolbar` 끝이나 제목 옆에 둔다. 내용이나 `asChild`를 준 곳은 그대로다.
  - 토큰: `--dds-font-size-title-page`·`-section`·`-card`와 같은 이름의 `line-height`, `--dds-letter-spacing-title`(Tailwind `tracking-title`).
  - `AppShell`의 메뉴를 닫는 단추도 같은 모양이 됐다.
- 4b8d2af: 모바일 밀도의 크기를 맞추고, 두 칸 폼과 고대비 모드를 고쳤다.
  
  - **모바일 밀도에서 입력이 56px에서 44px로 줄고 버튼은 40px에서 44px로 커진다.** `xsmall`·`small`·`medium` 입력(TextField·TextArea·Select·MultiSelect·DatePicker·NumberField·TimeField·ColorField)과 `medium` 크기의 Button·ToggleGroup·칸 고르기가 44이고, `large`는 모두 52다. 입력 모서리는 14에서 12가 됐다. 한 줄에 놓으려고 `--dds-size-field-height`를 덮어쓴 곳이 있으면 지운다.
  - `Field`를 `1fr 1fr` 격자에 두면 입력이 줄지 않고 칸을 밀어내던 것을 고쳤다.
  - 고대비 모드(`forced-colors`)에서 구분선이 사라지고, 켜진 필터와 꺼진 필터가 똑같아 보이고, Alert·Badge·Chip·Tooltip의 경계와 입력 포커스가 보이지 않던 것을 고쳤다.

## 0.16.0

### Minor Changes

- a900e7b: - `--dds-color-stroke-field` is the border of inputs. It replaces `--dds-color-stroke-field-top` and `--dds-color-stroke-field-bottom`, which are gone. If you set those two, set `--dds-color-stroke-field` instead. Upgrade together with `@dg-design/react` 0.38.0.
  - New button finish tokens: `--dds-shadow-edge-solid`, `--dds-shadow-edge-weak`, `--dds-shadow-edge-outline`, `--dds-gradient-solid`, `--dds-gradient-outline`, `--dds-space-hover-lift`. To turn a shadow token off, use `0 0 transparent`, not `none`: shadows are joined in a list, and `none` in a list drops the whole declaration.

## 0.15.0

### Minor Changes

- 91c55af: Tokens for the new look. Upgrade together with `@dg-design/react` 0.37.0, and generate saved `createTheme` CSS again.
  
  - Shadows by height: `--dds-shadow-inset`, `--dds-shadow-card`, `--dds-shadow-raised`, `--dds-shadow-raised-hover`, `--dds-shadow-overlay`. Each theme has its own values and nested themes follow them.
  - Surfaces: `--dds-color-bg-layer-base` for the page and `--dds-color-bg-raised` for buttons and inputs. Borders: `--dds-color-stroke-raised`, `--dds-color-stroke-field-top`, `--dds-color-stroke-field-bottom`.
  - Motion: `--dds-duration-spring` with `--dds-easing-spring` or `--dds-easing-glide`. Browsers without `linear()` get the old ease-out curve.
  - `--dds-font-weight-medium` and `--dds-font-weight-semibold`.
  - `field-small` roles for height, inset, radius and text, and `--dds-size-filter-chip-height`.
  - Changed values: the default teal is brighter in light mode, grays are more neutral, `--dds-radius-field` 4 → 10, `--dds-radius-button` 6 → 10, `--dds-radius-select-panel` 12 → 16, `--dds-radius-option` 4 → 8, `--dds-radius-menu` 12 → 14, `--dds-radius-menu-item` 6 → 8, `--dds-radius-chip` is a full pill, `--dds-size-mark` 16 → 18.

## 0.14.0

### Minor Changes

- f6f1ba1: Add a floating surface token and fix the color findings from the full design system review.
  
  - New `--dds-color-bg-layer-floating` for panels above the page. It matches the page in light mode and is one step lighter in dark mode. `@dg-design/react` 0.32.0 and later needs this version, and a saved `createTheme` CSS file must be generated again.
  - Touch devices without `data-dds-density` now get 16px input text, so iOS does not zoom in on focus. Input heights stay the same.
  - Theme blocks now set `color-scheme`. To keep your own value, set it after `tokens.css` on `:root` or `[data-dds-theme]`, outside any layer.
  - Dark `fg-disabled`, `fg-critical`, and `fg-informative`, and light `critical`, `positive`, and `informative` weak backgrounds changed for clearer contrast.
  - `createTheme` rejects brand colors that are close to gray (OKLCH chroma below 0.05), and warns when a red brand color looks like the critical color.
  - The Tailwind bridge adds `shadow-overlay`, `font-regular`, and `font-bold`.

### Patch Changes

- ccc8d46: Document the Tailwind cascade layer order required by `@dg-design/react`.

## 0.13.1

### Patch Changes

- d504201: 라이트 모드 gray-600을 조금 진하게 했다(OKLCH L 0.54 → 0.50).
  
  - 바꾼 이유: 보조 텍스트(`fg-neutral-weak`)가 hover·pressed 배경 위에서 WCAG 4.5:1에 못 미쳤다. 해당 위치는 메뉴 단축키와 List 메타 텍스트다.
  - 대비 검사에 이 두 조합을 추가했다.
  - `createTheme`도 같은 gray 값을 쓴다.

## 0.13.0

### Minor Changes

- b1e7998: dg-studio에서 모은 모바일·토큰 문제를 고칩니다.
  
  - **tokens**: 터치 기기(`@media (pointer: coarse)`)에서는 `data-dds-density="mobile"` 없이도 `--dds-size-touch-target`이 44px입니다. 다른 역할 토큰은 바뀌지 않아 데스크톱 폼 높이는 그대로입니다. 이 토큰을 직접 읽는 라벨 없는 Checkbox·Switch, Slider, Pagination, Collapsible이 터치 기기에서 44px이 되고, 밀도에 묶인 조작 영역 확장(Button xsmall·ToggleGroup·CopyButton·Chip·Tabs 등)은 계속 밀도 전용입니다. `createTheme` 출력도 같습니다.
  - **TableOfContents**: collapsible 트리거 최소 높이가 밀도와 관계없이 44px입니다(이전 40px).
  - **CopyButton**: 40rem 이하 화면에서 높이가 44px입니다. 데스크톱은 32px 그대로입니다.
  - **CodeBlock**: 코드 글자를 12px(t2)에서 13px(t3)로 키웠습니다. 파일명과 CopyButton이 정의되지 않은 `--dds-font-weight-medium`을 참조해 기본 굵기로 떨어지던 것을 `--dds-font-weight-bold`로 고쳤습니다.
  - **ToggleGroup**: `wrap` prop을 추가했습니다. horizontal에서 `wrap`이면 넘치는 항목이 가로 스크롤 대신 다음 줄로 갑니다. 기본값은 `false`(지금처럼 가로 스크롤)입니다.

## 0.12.0

### Minor Changes

- 88c9493: Add initial icon set with 16 self-contained SVG icons and the `--dds-stroke-icon-width` token.
  
  - Add `@dg-design/react/icon` with 16 24x24 grid icons (`ChevronUpIcon`, `ChevronDownIcon`, `ChevronLeftIcon`, `ChevronRightIcon`, `CloseIcon`, `MenuIcon`, `ExternalLinkIcon`, `PlusIcon`, `MinusIcon`, `SunIcon`, `MoonIcon`, `DragHandleIcon`, `CheckIcon`, `CopyIcon`, `SearchIcon`, `SettingsIcon`).
  - Support sizes 16, 20 (default), and 24 with proportional stroke width scaling, inheriting color via `currentColor`.
  - Provide accessible naming contract: non-empty `label` sets `role="img"` and `aria-label`, while omitting `label` marks the icon decorative with `aria-hidden="true"` and `focusable="false"`.
  - Add `--dds-stroke-icon-width: 2` role token in `@dg-design/tokens` and bind to Tailwind v4 bridge (`--stroke-width-icon-width`).

## 0.11.1

### Patch Changes

- 7cc8fe2: Fixes from dg-studio feedback (#51).
  
  - A disabled Chip now sets `aria-disabled="true"` on its root, so assistive tech reads it as disabled even without a remove button, and axe no longer reports its dimmed text as a contrast failure.
  - `List.SectionHeader` `count` accepts a string, so a unit can be included (`count="3개"`). A bare number is still read without a unit.
  - A bottom Sheet without a Footer now keeps its last content clear of the iOS home indicator (`env(safe-area-inset-bottom)`), with plain content, with `Sheet.Body`, and with `Sheet.Aside` (on narrow screens, where the Aside stacks under the Body, only the Aside gets the extra space).
  - Responsive Tabs no longer leave the 24px tab-panel gap above the content once the tab list is hidden (`data-wide`).
  - In a `List.Item` with `List.Action`, badges and text inside `List.Trailing` pass clicks through to the row. Buttons, links, form controls, and elements with `tabindex` or an interactive `role` in Trailing are still pressed on their own.
  - Both packages now ship `CHANGELOG.md`.

## 0.11.0

### Minor Changes

- e919cb4: Add `field-xsmall` role tokens (`--dds-size-field-xsmall-height`, `--dds-space-field-xsmall-inset`, `--dds-radius-field-xsmall`, `--dds-font-size-field-xsmall`, `--dds-line-height-field-xsmall`). Desktop values are the 28px xsmall input; mobile density maps them to the medium input (56px, 16px text).

## 0.10.0

### Minor Changes

- 5ea44a1: P4 새 종류: List·SectionHeader, Chip·FilterChip, FilterToolbox, PropertyField와 목록·설정 행 역할 토큰.
  
  - tokens: `--dds-size-list-row-1`·`--dds-size-list-row-2`·`--dds-space-list-inset`·`--dds-space-list-leading-gap`·`--dds-size-setting-row-height`·`--dds-radius-setting-row`(모바일 밀도 값 포함, Tailwind 브릿지 연결).
  - react 하위 경로 4개: `@dg-design/react/list`(Root·Section·SectionHeader·Item·Leading·Action·Title·Meta·Trailing, 묶음 접기), `/chip`(Chip 제거·초점 이동, FilterChip aria-pressed), `/filter-toolbox`(group·Chips·Count status·Actions 껍데기), `/property-field`(Group·Root·Label·Trigger·Description·ErrorMessage — 라벨 왼쪽·값 오른쪽 속성 행).
  - `Select.Trigger variant="chip"` + `active`: 칩 모양 고정 필터. 열린 패널은 최소 12rem.
  - MultiSelect 검색 트리거의 칩이 `Chip`으로 바뀌었다. 칩을 지우면 초점이 다음 칩(마지막이면 검색 입력)으로 간다. 비공개 `dds-multi-select__chip*` 클래스는 없어졌다.
  - 모바일 밀도에서 칩 제거 버튼·필터 칩·목록 trailing 버튼의 조작 영역이 44px다(보이는 크기는 그대로).
  - FilterToolbox·Select chip·PropertyField는 실사용 전 **초기 API**다 — 첫 소비 앱 적용에서 다음 minor에 바뀔 수 있다.
  - react 0.20.0은 tokens 0.10.0 이상과 함께 올린다.

## 0.9.0

### Minor Changes

- 020f77d: 역할 토큰 30개와 모바일 밀도를 추가합니다. `--dds-space-*`(페이지·필드·묶음 간격, 패널·입력·Sheet·탭 여백), `--dds-size-*`(필드·CTA·옵션·메뉴 항목·Chip·탭·표 행 높이, 조작 영역, mark), 역할 radius(`--dds-radius-field`·`button`·`select-panel`·`option`·`menu`·`menu-item`·`chip`·`sheet`), `--dds-font-size-field`·`body`, `--dds-line-height-body`입니다. `<html data-dds-density="mobile">`이면 모바일 값으로 바뀝니다. 컴포넌트는 아직 이 토큰을 읽지 않아 화면은 그대로입니다.
  
  Tailwind 브릿지에 역할 토큰(`gap-field-gap`, `h-field-height`, `rounded-field`, `text-body` 등)과 `duration-fast`·`duration-base`, `z-overlay`·`z-toast`를 추가합니다. 이전 브릿지는 duration·z-index 네임스페이스 이름을 잘못 알아 이 둘을 빼 두었습니다.

## 0.8.0

### Minor Changes

- b397311: 중첩 테마 스코프: `tokens.css`와 `createTheme` 생성 CSS가 `[data-dds-theme="light"]` 블록을 추가로 내보낸다. 다크 블록이 재정의하는 semantic 색 47개 전부를 `:root`와 같은 라이트 값으로 담아, `<html data-dds-theme="dark">` 아래에서 `data-dds-theme="light"`를 붙인 영역이 더 이상 다크 값을 상속하지 않는다. 다크 안의 라이트, 라이트 안의 다크, 여러 겹 중첩 모두 가장 가까운 조상을 따른다. `:root` 기본값은 그대로다.
  
  Tailwind 브릿지(`tailwind.css`)는 `@theme` 대신 `@theme inline`으로 방출한다. 일반 `@theme`은 유틸이 `:root`에서 해석된 `--color-*`를 참조해 스코프를 무시했다(실측: 다크 루트 아래 라이트 영역의 `bg-bg-layer-default`가 다크). 이제 유틸이 `var(--dds-color-*)`를 직접 쓴다. 유틸 이름과 결과 값은 같고, 앱 CSS에서 `var(--color-*)`를 직접 참조하는 경우만 여전히 루트 모드 값을 받는다.
  
  minor인 이유: 새 공개 셀렉터(`data-dds-theme="light"`의 스코프 의미)가 생기는 기능 추가다. 기존 출력에서 지워진 것은 없다.

## 0.7.1

### Patch Changes

- 948b18c: 승격 2차: `SaveStatus`(저장 상태 4종 leaf), `MultiSelect` 검색 입력(`search="trigger" | "content"`)과 `onCreate` Promise 생성 흐름, `FileInput` compound(선택·드롭·검증). 디자인 검토 반영 — 다크 `fg-neutral-weak` 대비 상향(검사 쌍 추가), Slider hit box 24px·미채움 트랙 `stroke-neutral`, StatePanel 제목 t5, responsive Tabs wide 모드에서 고아 tabpanel role 제거.

## 0.7.0

### Minor Changes

- 8440042: createTheme — 브랜드 hex 하나로 WCAG 검사를 통과한 테마 생성
  
  - `createTheme({ brand: "#6A4FBB" })` → 기존 tokens.css와 드롭인 호환인 CSS 문자열. hue만 추출해 DDS 규칙(고정 lightness + hue별 sRGB 상한 × 비율 프로파일)으로 팔레트를 재파생하고, **기본 팔레트와 같은 대비·gamut 검사를 전량 통과시킨 뒤에만** 방출한다. 360개 hue 전수 스윕 통과 — 유채색이면 어떤 브랜드든 된다
  - CLI 동반: `npx dds-tokens --brand "#6A4FBB" -o dds-tokens.css` (실패 시 exit 1 + 진단)
  - Tailwind 브릿지 확장: radius·spacing·타이포·easing 유틸 추가(`rounded-r2`, `p-x4`, `text-t4`, `ease-out`). duration·z는 Tailwind v4 제약으로 괄호 임의값 문법(`z-(--dds-z-toast)`) 사용 — [docs/customization.md](https://github.com/DoGeol/dg-design/blob/main/docs/customization.md) 참고
  - 커스터마이즈 계약 문서 신설 — 공개/비공개 표면, `@layer` 우선 규칙, 오버라이드 예시 3종

## 0.6.0

### Minor Changes

- 3ec9ff0: 검토에서 나온 P1 6건 수정
  
  **버그 수정**
  
  - 중첩 오버레이가 조상을 닫던 문제 — `Popover` 안에서 `Select`·`DropdownMenu`를 열면 팝오버가 닫히며 자식까지 언마운트됐다. 단일 열림 싱글턴을 스택으로 바꾸고, 자손 패널 클릭을 바깥 클릭 판정에서 면제했다. 형제 단일 열림 계약은 그대로다
  - `Select`·`RadioGroup`의 controlled 값을 `undefined`로 되돌려도 UI가 따라오지 않던 문제 — 폼 리셋 시 옛 값을 계속 표시했다. controlled 판정을 값이 아니라 prop 존재로 바꿨다
  - `Checkbox`·`Switch`·`RadioGroup`이 `Field`와 연동되지 않던 문제 — 라벨 클릭이 컨트롤을 조작하지 못하고 `aria-invalid`·`aria-describedby`도 걸리지 않았다
  
  **토큰**
  
  - `--dds-z-overlay` 신설 — 오버레이가 전부 `z-index: auto`라 소비 앱의 sticky 헤더 밑에 깔렸다
  - `--dds-color-fg-neutral-weak` 신설 — `fg-disabled`가 비활성 컨트롤과 보조 텍스트를 겸해 `Field` 설명문·그룹 라벨이 WCAG AA에 미달(3.36:1)했다. 신규 토큰은 5.03:1(라이트)·5.61:1(다크)이고 대비 검사에도 추가됐다
  
  **패키징**
  
  - 컴포넌트별 서브패스 export 추가 — `@dg-design/react/button`처럼 딥임포트가 가능해져 CSS 트리셰이킹이 동작한다(Button만 쓸 때 41.4KB → 4.3KB). 기존 `@dg-design/react` 진입점은 그대로다
  
  **후속 (B1·B2)**
  
  - 목록에서 뺀 옵션이 `Select`의 닫힌 상태 typeahead로 선택되던 문제 — 옵션 등록 캐시가 소비자가 제거한 값을 계속 후보로 들고 있었다
  - `Field` 안 `RadioGroup`에 접근 이름이 없던 문제 — `FieldContext.labelId`를 추가하고 그룹이 `aria-labelledby`로 참조한다
  
  **Button (C2·A1·D1)**
  
  - `Button`에 `intent="critical"` 추가 — 삭제·탈퇴 같은 파괴적 액션 버튼을 만들 수 없었다. `critical`에 solid·weak의 hover/pressed 토큰 4종이 함께 신설됐다
  - `Button`에 `asChild` 추가 — 링크를 버튼 외관으로 렌더할 수 있다
  - `Button` 테스트 신설 — 컴포넌트 중 유일하게 테스트가 없었다
  
  **알림 묶음 (A2·A3·A4)**
  
  - `Toast` 추가 — `useToast()` 훅으로 띄우는 일시 알림. 모달 위에서도 보이고 조작된다
  - `Alert` 추가 — intent 6종 인라인 메시지. 신규 색 토큰 0
  - `Spinner`·`Progress` 추가, `Button`에 `loading` 추가
  - **live region 정책 신설** — critical intent는 `role="alert"`, 나머지는 `role="status"`. DDS에 live region이 하나도 없어 비동기 결과가 스크린리더에 전달되지 않던 문제
  - 토큰 `--dds-z-toast`·`--dds-duration-spin`·`--dds-easing-linear` 신설
  
  **버그 수정 (B3~B6)**
  
  - `ContextMenu`가 닫힐 때 포커스가 트리거로 돌아오지 않고 사라지던 문제
  - `Tooltip` Provider 그룹에서 다른 툴팁이 열려 있는데도 지연 생략이 풀리던 문제
  - `DropdownMenu` 트리거의 ArrowUp이 마지막 항목이 아니라 첫 항목으로 열리던 문제
  - 닫히는 오버레이가 퇴장 애니메이션 동안 `inert` 상태가 되던 문제
  
  **일관성·접근성 다듬기 (D2~D8)**
  
  - 값까지 같던 오버레이 keyframes를 공용으로 (`keyframes` 26 → 16개, 시각 변화 없음)
  - `closeOnEscape`·`closeOnOutsideClick`을 `DropdownMenu`·`Select`·`MultiSelect`에도 노출(기본값 동일 — 동작 무변경)
  - `Popover`에 `initialFocusRef` 추가 (`Dialog`·`Sheet`와 같은 이름·타입)
  - `Select`·`MultiSelect`·`DropdownMenu` 트리거에 `aria-controls`, `Tooltip`·`HoverCard` arrow에 `aria-hidden`
  - i18n: `Toast.Provider`의 `closeLabel`, `MultiSelect.Trigger`의 `formatCount`
  - `RadioGroup` 비활성 테두리를 `Checkbox`와 같은 정책으로, transition easing 토큰 4곳 적용

## 0.5.0

### Minor Changes

- 70169a4: 모션 토큰과 오버레이 토큰 신설, Switch·Checkbox 소급 교체입니다.
  
  **신설 토큰:**
  - `bg-overlay` — 다이얼로그·모달 오버레이 배경. gray-1000/알파 조합. light: 50% 알파, dark: 70% 알파. 대비 검사 미실시 (배경 투명).
  - `shadow-overlay` — 다이얼로그 그림자(첫 번째 드롭 그림자). light: `0 20px 25px -5px rgba(0, 0, 0, 0.1)`, dark: `0 20px 25px -5px rgba(0, 0, 0, 0.3)`.
  - `duration-fast` — 빠른 모션(150ms). Checkbox·Switch 토그 애니메이션, Dialog 진입 애니메이션 용도.
  - `duration-base` — 기본 모션(200ms). Dialog 퇴장·배경 페이드 애니메이션 용도.
  - **easing**: `ease-out-cubic`(cubic-bezier(0.33, 1, 0.68, 1)) — 표준 deceleration easing.
  
  **소급 변경:**
  - `packages/react/src/checkbox/` `packages/react/src/switch/` — 하드코딩된 `150ms` transition-duration을 CSS 변수 `var(--dds-duration-fast)` 참조로 교체. vitest 및 기존 VR 기준과 시각 무변화 확인.
  
  **타입·dist 변화:**
  - semantic colors 41개 → 42개 (bg-overlay 추가)
  - semantic tokens 신규 섹션 — shadows, durations, easings 추가
  - tokens.css: CSS 변수 4개 추가 (bg-overlay, shadow-overlay, duration-fast, duration-base)
  - tailwind.css: 테마 객체 확장
  
  **검증:**
  - `pnpm generate` ✓ (대비 검사 미실시 항목 신설, 기존 검사 전건 통과)
  - CSS 생성 및 타입 일관성 ✓

## 0.4.0

### Minor Changes

- 2e15a5a: `stroke-critical` semantic 토큰을 추가했습니다. 폼 컨트롤의 error 테두리와 주의 필요 구분선 용도로 사용됩니다.
  
  **추가 토큰:**
  - `stroke-critical` — error 상태 테두리(TextField invalid 등). light: critical-600, dark: critical-500. WCAG 1.4.11(비텍스트 그래픽 요소) min 3.0 통과.
  
  **대비 검사 확장:**
  - `stroke-critical on bg-layer-default` × 2모드(light/dark) = 2건 추가
  - 모든 검사 min 3.0 통과 (기존 stroke-neutral과 동형)
  
  **대비 결과:**
  - light: critical-600(#c41615) on bg-layer-default(#ffffff) = 5.65:1
  - dark: critical-500(#f45656) on bg-layer-default(#1a1a1a) = 5.03:1
  
  **타입 변화:**
  - semantic colors 40개 → 41개 증가
  - contrast checks 26건 → 28건 증가 (기존 검사 전건 유지)

## 0.3.0

### Minor Changes

- bd9ddbf: stroke 축을 신설했습니다. 인터랙티브 컨트롤 테두리와 구분선 용도로 `stroke-neutral` · `stroke-neutral-weak` 2개 semantic 토큰을 추가했습니다.
  
  **추가 토큰:**
  - `stroke-neutral` — 인터랙티브 컨트롤 테두리(미체크 Checkbox 등). light: gray-600, dark: gray-500. WCAG 1.4.11(비텍스트 그래픽 요소) min 3.0 통과.
  - `stroke-neutral-weak` — 구분선·비필수 장식. light: gray-200, dark: gray-800. 대비 검사 없음.
  
  **대비 검사 확장:**
  - `stroke-neutral on bg-layer-default` × 2모드(light/dark) = 2건 추가
  - 모든 검사 min 3.0 통과 (기존 stroke-focus-ring과 동형)
  
  **상태쌍 설계:**
  - stroke에는 hover/pressed 상태 토큰이 없음. 인터랙티브 시각 피드백은 기존 `bg-transparent-hover` · `bg-transparent-pressed`로 대체(재사용 결정).
  - 호버 반응은 배경 투명도 변화로 충분하다고 판정.
  
  **타입 변화:**
  - semantic colors 38개 → 40개 증가
  - contrast checks 24건 → 26건 증가 (기존 검사 전건 유지)

## 0.2.0

### Minor Changes

- a2fd2ed: Intent 축을 완성했습니다. critical, positive, warning, informative 4종 intent에 palette 램프 4개(40개 값)와 semantic 토큰 16개를 추가했습니다.
  
  **추가 토큰:**
  - palette: `critical`(hue ~25, 적) · `positive`(hue ~145, 녹) · `warning`(hue ~85, 황) · `informative`(hue ~250, 청) 각 10단계
  - semantic: `bg-{intent}-solid`, `bg-{intent}-weak`, `fg-{intent}`, `fg-{intent}-contrast` (4종 intent × 4토큰 = 16개)
  
  **대비 검사 확장:**
  - intent당 3쌍(fg-contrast on bg-solid, fg on bg-weak, fg on bg-layer-default) × 2모드(light/dark) = 24건 추가
  - 모든 검사 min 4.5:1 통과 (gamut 검사 포함)
  
  **특수 처리:**
  - `fg-warning-contrast`는 어두운 값(gray-1000 계열) — 황색 solid 위에서 흰 글자는 4.5:1 불가능하므로 dark fg로 대체
  - 나머지 3종 intent는 light fg 방향(seed와 동일)

### Patch Changes

- e0f365f: 패키지 메타데이터를 보강했습니다. MIT 라이선스를 명시하고 LICENSE 파일을 배포 아카이브에 포함하며, repository·homepage·bugs·description·keywords 필드를 추가해 npm 페이지에서 저장소로 이동할 수 있게 했습니다. 코드 동작 변화는 없습니다.

## 0.1.0

### Minor Changes

- 5af25d5: 0.1.0 첫 릴리스 — 토큰 파이프라인(OKLCH 파생 팔레트 + WCAG 대비 검증 + Tailwind v4 브릿지)과 Button 컴포넌트를 공개한다.
