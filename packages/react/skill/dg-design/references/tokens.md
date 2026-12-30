<!-- 생성 파일 — packages/tokens/src의 tokens.ts와 usage.ts에서 만든다. 직접 고치지 않는다. -->

# 토큰 이름표

CSS에서 쓸 수 있는 토큰의 전부다. 맞는 역할 토큰을 먼저 쓰고, 없으면 `*`가 붙은 스케일에서 고른다.

- 괄호 안은 `data-dds-density="mobile"`일 때의 값이다. 괄호가 없으면 같다.
- 색은 라이트 값이고 다크에서는 저절로 바뀐다. `createTheme`을 쓰는 앱은 브랜드 색이 다르다.
- `-hover`·`-pressed`는 앞 이름의 끝에 붙인다(`--dds-color-bg-brand-solid-hover`). `*`에는 값 앞의 글자를 넣는다(`--dds-dimension-x4`).

## 간격·크기

| 이름 | 어디에 쓰나 | 기본값(모바일 값) |
| --- | --- | --- |
| `--dds-space-page-inset` | 페이지 좌우 여백 | 32px (20px) |
| `--dds-space-field-gap` | 폼에서 필드 사이 | 12px (14px) |
| `--dds-space-group-gap` | 묶음 사이 | 24px (28px) |
| `--dds-space-panel-inset` | 작업형 Dialog 안쪽 | 40px (20px) |
| `--dds-space-sheet-inset` | Sheet 안쪽 | 24px (20px) |
| `--dds-space-field-inset` | 입력 안쪽 좌우 | 12px (16px) |
| `--dds-space-field-xsmall-inset` | `xsmall` 입력 안쪽 좌우 | 8px (16px) |
| `--dds-space-field-small-inset` | `small` 입력 안쪽 좌우 | 10px (16px) |
| `--dds-space-select-panel-inset` | Select 목록 패널 안쪽 | 8px |
| `--dds-space-menu-inset` | 메뉴 패널 안쪽 | 6px |
| `--dds-space-tab-inset` | 탭 좌우 | 12px |
| `--dds-space-tab-panel-gap` | 탭 줄과 패널 사이 | 24px |
| `--dds-space-list-inset` | List 행 좌우 | 12px (16px) |
| `--dds-space-list-leading-gap` | List 행의 앞 아이콘과 글자 사이 | 8px |
| `--dds-space-hover-lift` | 올린 버튼이 뜨는 거리. 끄는 값은 `0px` | 1px |
| `--dds-size-field-height` | 입력 높이 | 40px (44px) |
| `--dds-size-field-xsmall-height` | `xsmall` 입력 높이 | 28px (44px) |
| `--dds-size-field-small-height` | `small` 입력 높이 | 32px (44px) |
| `--dds-size-cta-height` | 큰 버튼과 `large` 입력 높이 | 48px (52px) |
| `--dds-size-option-height` | Select 옵션 높이 | 36px (48px) |
| `--dds-size-menu-item-height` | 메뉴 항목 높이 | 36px (48px) |
| `--dds-size-chip-height` | Chip 높이 | 24px (32px) |
| `--dds-size-filter-chip-height` | 누르는 칩(FilterChip) 높이 | 28px (32px) |
| `--dds-size-mark` | 선택 표시 크기 | 18px |
| `--dds-size-tab-height` | 탭 높이 | 40px |
| `--dds-size-list-row-1` | 한 줄 List 행의 최소 높이 | 48px (56px) |
| `--dds-size-list-row-2` | 메타가 있는 List 행의 최소 높이 | 56px (64px) |
| `--dds-size-setting-row-height` | 설정 행 높이 | 48px (56px) |
| `--dds-size-table-row` | 직접 만드는 표의 행 높이 | 44px |
| `--dds-size-touch-target` | 조작 영역의 최소 크기 | 24px (44px) |
| `--dds-dimension-*` | 역할 토큰이 없는 간격·크기 | x0_5 2px, x1 4px, x1_5 6px, x2 8px, x2_5 10px, x3 12px, x3_5 14px, x4 16px, x4_5 18px, x5 20px, x6 24px, x7 28px, x8 32px, x9 36px, x10 40px, x12 48px, x13 52px, x14 56px, x16 64px |

## 글자

| 이름 | 어디에 쓰나 | 기본값(모바일 값) |
| --- | --- | --- |
| `--dds-font-size-body` | 본문 글자 | 0.875rem (1rem) |
| `--dds-line-height-body` | 본문 줄 높이 | 1.1875rem (1.5rem) |
| `--dds-font-size-field` | 입력 글자 | 0.875rem (1rem) |
| `--dds-font-size-field-xsmall` | `xsmall` 입력 글자 | 0.75rem (1rem) |
| `--dds-line-height-field-xsmall` | `xsmall` 입력 줄 높이 | 1rem (1.5rem) |
| `--dds-font-size-field-small` | `small` 입력 글자 | 0.8125rem (1rem) |
| `--dds-line-height-field-small` | `small` 입력 줄 높이 | 1.125rem (1.5rem) |
| `--dds-font-size-title-page` | 페이지 제목. 굵기는 `bold`. 부품은 `Heading` | 1.5rem (1.375rem) |
| `--dds-line-height-title-page` | 페이지 제목 줄 높이 | 2rem (1.875rem) |
| `--dds-font-size-title-section` | 묶음 제목. 굵기는 `semibold` | 1.125rem |
| `--dds-line-height-title-section` | 묶음 제목 줄 높이 | 1.5rem |
| `--dds-font-size-title-card` | 카드 제목. 굵기는 `semibold` | 1rem |
| `--dds-line-height-title-card` | 카드 제목 줄 높이 | 1.375rem |
| `--dds-letter-spacing-title` | 18px 이상 제목과 큰 숫자의 글자 사이 | -0.02em |
| `--dds-font-size-*` | 그 밖의 글자 크기 | t1 0.6875rem, t2 0.75rem, t3 0.8125rem, t4 0.875rem, t5 1rem, t6 1.125rem, t7 1.25rem, t8 1.375rem, t9 1.5rem, t10 1.625rem |
| `--dds-line-height-*` | 같은 번호 글자 크기의 줄 높이 | t1 0.9375rem, t2 1rem, t3 1.125rem, t4 1.1875rem, t5 1.375rem, t6 1.5rem, t7 1.6875rem, t8 1.875rem, t9 2rem, t10 2.1875rem |
| `--dds-font-weight-*` | 글자 굵기. 버튼·라벨은 `semibold`, 배지·표 머리글은 `medium` | regular 400, medium 500, semibold 600, bold 700 |

## 모서리

| 이름 | 어디에 쓰나 | 기본값(모바일 값) |
| --- | --- | --- |
| `--dds-radius-field` | 입력 | 10px (12px) |
| `--dds-radius-field-small` | `small` 입력 | 8px (12px) |
| `--dds-radius-field-xsmall` | `xsmall` 입력 | 8px (12px) |
| `--dds-radius-button` | 버튼 | 10px (12px) |
| `--dds-radius-chip` | Chip | 9999px |
| `--dds-radius-select-panel` | Select 목록 패널 | 16px |
| `--dds-radius-option` | Select 옵션 | 8px |
| `--dds-radius-menu` | 메뉴 패널 | 14px |
| `--dds-radius-menu-item` | 메뉴 항목 | 8px |
| `--dds-radius-sheet` | Sheet | 0 |
| `--dds-radius-setting-row` | 모바일 설정 행 묶음 | 14px |
| `--dds-radius-*` | 카드·이미지 등 역할 토큰이 없는 곳. `r-full`은 원과 알약 모양 | r0_5 2px, r1 4px, r1_5 6px, r2 8px, r2_5 10px, r3 12px, r3_5 14px, r4 16px, r5 20px, r6 24px, r-full 9999px |

## 색

| 이름 | 어디에 쓰나 | 기본값(모바일 값) |
| --- | --- | --- |
| `--dds-color-bg-layer-base` | 페이지 배경. 카드보다 한 단계 낮다 | #f4f6f7 |
| `--dds-color-bg-layer-default` | 카드·본문 면 배경 | #ffffff |
| `--dds-color-bg-layer-floating` | 떠 있는 패널 배경 | #ffffff |
| `--dds-color-bg-raised` | 솟은 면(입력, outline 버튼) 배경 | #ffffff |
| `--dds-color-bg-overlay` | 모달 뒤 막 | rgb(12 18 23 / 0.4) |
| `--dds-color-fg-neutral` | 기본 글자 | #1b2831 |
| `--dds-color-fg-neutral-weak` | 보조 글자 | #556671 |
| `--dds-color-stroke-neutral-weak` | 구분선, 카드·패널 테두리 | #e3e8ec |
| `--dds-color-stroke-neutral` | 체크박스 등 조작 요소 테두리 | #7f8f99 |
| `--dds-color-stroke-raised` | 솟은 면의 옅은 테두리 | rgb(12 18 23 / 0.17) |
| `--dds-color-stroke-field` | 입력 테두리 | #7f8f99 |
| `--dds-color-stroke-critical` | 오류 테두리 | #c7272d |
| `--dds-color-stroke-focus-ring` | 포커스 링 | #087c77 |
| `--dds-color-bg-transparent-hover` | 배경 없는 행·버튼의 hover | rgb(12 18 23 / 0.06) |
| `--dds-color-bg-transparent-pressed` | 배경 없는 행·버튼의 pressed | rgb(12 18 23 / 0.12) |
| `--dds-color-bg-disabled` | 비활성 배경 | #e7edf1 |
| `--dds-color-fg-disabled` | 비활성 글자. 보조 글자에는 쓰지 않는다 | #7f8f99 |
| `--dds-color-bg-neutral-weak` `-hover` `-pressed` | 옅은 회색 면, 보조 버튼 | #edf1f4 · #e3e8ec · #ccd5dc |
| `--dds-color-bg-neutral-solid` `-hover` `-pressed` | 진한 회색 면 | #303f49 · #1b2831 · #0c1217 |
| `--dds-color-fg-neutral-contrast` | 진한 회색 면 위 글자 | #ffffff |
| `--dds-color-bg-brand-solid` `-hover` `-pressed` | 주 행동 버튼, 켜진 상태 | #087c77 · #1b615e · #104643 |
| `--dds-color-fg-brand-contrast` | 브랜드 solid 위 글자 | #ffffff |
| `--dds-color-bg-brand-weak` `-hover` `-pressed` | 선택된 항목의 옅은 면 | #e4fbf9 · #c9f1ee · #84e8e2 |
| `--dds-color-fg-brand` | 브랜드 글자, 브랜드 weak 위 글자 | #1b615e |
| `--dds-color-bg-critical-solid` `-hover` `-pressed` | 삭제 버튼 | #cb2b31 · #9b1c22 · #731115 |
| `--dds-color-fg-critical-contrast` | 삭제 버튼 글자 | #ffffff |
| `--dds-color-bg-critical-weak` `-hover` `-pressed` | 오류 안내 면 | #ffedeb · #f4e3e1 · #f0c9c5 |
| `--dds-color-fg-critical` | 오류 글자 | #9b1c22 |
| `--dds-color-bg-positive-solid` | 성공 solid 면 | #267d30 |
| `--dds-color-fg-positive-contrast` | 성공 solid 위 글자 | #ffffff |
| `--dds-color-bg-positive-weak` | 성공 안내 면 | #edf9ed |
| `--dds-color-fg-positive` | 성공 글자 | #196623 |
| `--dds-color-bg-warning-solid` | 주의 solid 면(밝은 노랑) | #f3bf42 |
| `--dds-color-fg-warning-contrast` | 주의 solid 위 글자(어두운 색) | #0c1217 |
| `--dds-color-bg-warning-weak` | 주의 안내 면 | #fcf4e5 |
| `--dds-color-fg-warning` | 주의 글자 | #6a5115 |
| `--dds-color-bg-informative-solid` | 정보 solid 면 | #166eb9 |
| `--dds-color-fg-informative-contrast` | 정보 solid 위 글자 | #ffffff |
| `--dds-color-bg-informative-weak` | 정보 안내 면 | #e9f3ff |
| `--dds-color-fg-informative` | 정보 글자 | #175891 |

## 그 밖

| 이름 | 어디에 쓰나 | 기본값(모바일 값) |
| --- | --- | --- |
| `--dds-shadow-inset` | 파인 면. 고르는 칸의 바탕, 눌린 상태 | inset 0 1px 2px rgb(17 22 27 / 0.2), inset 0 0 0 1px rgb(17 22 27 / 0.07) |
| `--dds-shadow-card` | 카드 | 0 1px 2px rgb(17 22 27 / 0.05), 0 4px 10px -3px rgb(17 22 27 / 0.07) |
| `--dds-shadow-raised` `-hover` | 손이 닿는 솟은 면. 버튼, 입력 | 0 1px 2px rgb(17 22 27 / 0.1), 0 3px 6px -3px rgb(17 22 27 / 0.12) · 0 2px 3px rgb(17 22 27 / 0.1), 0 7px 12px -5px rgb(17 22 27 / 0.22) |
| `--dds-shadow-overlay` | 떠 있는 패널 | 0 6px 14px -4px rgb(17 22 27 / 0.1), 0 28px 56px -14px rgb(17 22 27 / 0.26) |
| `--dds-shadow-edge-*` | 버튼(`solid`·`weak`·`outline`)의 모서리 결. 끄는 값은 `0 0 transparent`. `none`을 주면 outline 테두리까지 사라진다 | solid inset 0 1px 0 rgb(255 255 255 / 0.22), inset 0 -1px 0 rgb(0 0 0 / 0.16), weak inset 0 -1px 0 rgb(17 22 27 / 0.07), 0 1px 1px rgb(17 22 27 / 0.07), outline inset 0 -1px 0 rgb(17 22 27 / 0.08) |
| `--dds-gradient-*` | 버튼(`solid`·`outline`) 바탕의 광택. 끄는 값은 `none` | solid linear-gradient(rgb(255 255 255 / 0.1), rgb(255 255 255 / 0) 14px), outline linear-gradient(rgb(17 22 27 / 0), rgb(17 22 27 / 0.025)) |
| `--dds-z-*` | 겹침 순서. 앱 헤더는 `overlay`보다 낮게 둔다 | overlay 2000, toast 2100 |
| `--dds-duration-*` | 전환 시간. `fast`는 hover·닫힘, `base`는 높이 변화·뒤 막, `spring`은 `spring`·`glide` 곡선과 함께, `spin`은 회전 한 바퀴 | fast 150ms, base 200ms, spring 420ms, spin 1000ms |
| `--dds-easing-*` | 전환 곡선. `spring`은 나타나는 것, `glide`는 테두리 안에서 옮겨 가는 것, `linear`는 무한 회전에만 쓴다 | out cubic-bezier(0, 0, 0.2, 1), linear linear, spring cubic-bezier(0, 0, 0.2, 1), glide cubic-bezier(0, 0, 0.2, 1) |
| `--dds-stroke-icon-width` | 아이콘 선 두께(24 grid 기준) | 2 |
