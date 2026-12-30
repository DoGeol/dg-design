/** 색이 아닌 토큰. 바깥에서는 tokens.ts로 읽는다. */

// ── 비색상 (모드 분기 없음 → semantic 레이어 없음)

/** 4px 배수 수치 스케일. 컴포넌트가 직접 참조한다. */
export const dimension = {
  x0_5: "2px",
  x1: "4px",
  x1_5: "6px",
  x2: "8px",
  x2_5: "10px",
  x3: "12px",
  x3_5: "14px",
  x4: "16px",
  x4_5: "18px",
  x5: "20px",
  x6: "24px",
  x7: "28px",
  x8: "32px",
  x9: "36px",
  x10: "40px",
  x12: "48px",
  x13: "52px",
  x14: "56px",
  x16: "64px",
} as const;

/**
 * 오버레이 층은 하나. 모든 DDS 오버레이가 같은 값을 쓰고, 오버레이끼리의 순서는
 * portal이 body에 append되는 DOM 순서가 정한다 — 층을 나누면 그 순서를 두 곳에서
 * 관리하게 된다.
 *
 * 2000은 흔한 앱 크롬 스택 위: Bootstrap 최대 1080(tooltip), MUI 1500(tooltip),
 * Chakra 1800(tooltip). 정수 상한 근처(999999)로 도망가지 않아 소비 앱이 의도적으로
 * DDS 위에 무언가를 올릴 여지를 남긴다.
 *
 * toast만 별도 층이다. Toast viewport는 마운트 시 1회 생성돼 body 앞쪽에 남으므로
 * 나중에 append되는 모달 아래로 깔린다 — DOM 순서 규칙이 유일하게 통하지 않는 곳이라
 * 값으로 올린다(dialog-stack의 inert 면제와 짝). 2100은 overlay 위 한 칸이고,
 * 사이의 2001~2099는 소비 앱이 자기 것을 끼워 넣을 여지로 비워둔다.
 */
export const zIndex = { overlay: "2000", toast: "2100" } as const;

export const radius = {
  r0_5: "2px",
  r1: "4px",
  r1_5: "6px",
  r2: "8px",
  r2_5: "10px",
  r3: "12px",
  r3_5: "14px",
  r4: "16px",
  r5: "20px",
  r6: "24px",
  "r-full": "9999px",
} as const;

/** font-size와 line-height는 별도 스케일이되 `t` 인덱스를 공유한다. */
export const fontSize = {
  t1: "0.6875rem",
  t2: "0.75rem",
  t3: "0.8125rem",
  t4: "0.875rem",
  t5: "1rem",
  t6: "1.125rem",
  t7: "1.25rem",
  t8: "1.375rem",
  t9: "1.5rem",
  t10: "1.625rem",
} as const;

export const lineHeight = {
  t1: "0.9375rem",
  t2: "1rem",
  t3: "1.125rem",
  t4: "1.1875rem",
  t5: "1.375rem",
  t6: "1.5rem",
  t7: "1.6875rem",
  t8: "1.875rem",
  t9: "2rem",
  t10: "2.1875rem",
} as const;

/** 누르는 것과 라벨은 semibold, 배지·표 머리글은 medium. bold는 앱의 큰 제목용이다. */
export const fontWeight = { regular: "400", medium: "500", semibold: "600", bold: "700" } as const;

/**
 * 그림자. 이름은 크기가 아니라 높이다: 파임(inset) < 평평(card) < 솟음(raised) < 뜸(overlay).
 * 회색만 쓴다 — 색을 띤 그림자는 쓰지 않기로 했다(2026-12-27 사용자 결정).
 *
 * 경계는 그림자가 아니라 테두리 1px가 맡는다. 어두운 그림자는 다크 배경에서 거의 안 보이고
 * 고대비 모드는 그림자를 지운다.
 */
export const shadow = {
  inset: {
    light: "inset 0 1px 2px rgb(17 22 27 / 0.2), inset 0 0 0 1px rgb(17 22 27 / 0.07)",
    dark: "inset 0 1px 3px rgb(0 0 0 / 0.55), inset 0 0 0 1px rgb(255 255 255 / 0.06)",
  },
  card: {
    light: "0 1px 2px rgb(17 22 27 / 0.05), 0 4px 10px -3px rgb(17 22 27 / 0.07)",
    dark: "0 4px 12px -4px rgb(0 0 0 / 0.5)",
  },
  raised: {
    light: "0 1px 2px rgb(17 22 27 / 0.1), 0 3px 6px -3px rgb(17 22 27 / 0.12)",
    dark: "0 2px 4px rgb(0 0 0 / 0.4)",
  },
  "raised-hover": {
    light: "0 2px 3px rgb(17 22 27 / 0.1), 0 7px 12px -5px rgb(17 22 27 / 0.22)",
    dark: "0 6px 12px -4px rgb(0 0 0 / 0.7)",
  },
  overlay: {
    light: "0 6px 14px -4px rgb(17 22 27 / 0.1), 0 28px 56px -14px rgb(17 22 27 / 0.26)",
    dark: "0 2px 6px rgb(0 0 0 / 0.4), 0 30px 64px -14px rgb(0 0 0 / 0.8)",
  },
  // ── 버튼의 결. 높이가 아니라 면의 모서리다. 앱이 납작한 버튼을 쓰려고 끌 수 있게 토큰으로 둔다.
  // 다른 그림자와 쉼표로 이어 쓰므로 끄는 값은 `none`이 아니라 `0 0 transparent`다.
  // solid는 두 모드 모두 바탕보다 짙거나 밝은 색 면이라 값이 같다. weak·outline은 라이트는 아래 변을 어둡게, 다크는 위 변을 밝게 한다.
  "edge-solid": {
    light: "inset 0 1px 0 rgb(255 255 255 / 0.22), inset 0 -1px 0 rgb(0 0 0 / 0.16)",
    dark: "inset 0 1px 0 rgb(255 255 255 / 0.22), inset 0 -1px 0 rgb(0 0 0 / 0.16)",
  },
  "edge-weak": {
    light: "inset 0 -1px 0 rgb(17 22 27 / 0.07), 0 1px 1px rgb(17 22 27 / 0.07)",
    dark: "inset 0 1px 0 rgb(255 255 255 / 0.06), 0 1px 1px rgb(0 0 0 / 0.3)",
  },
  "edge-outline": {
    light: "inset 0 -1px 0 rgb(17 22 27 / 0.08)",
    dark: "inset 0 1px 0 rgb(255 255 255 / 0.06)",
  },
} as const satisfies Record<string, { light: string; dark: string }>;

/** 버튼 바탕에 얹는 광택. 끄는 값은 `none`이다. */
export const gradient = {
  // 흰 글자 4.5:1을 지키려고 글자가 시작되기 전에 거의 끝낸다. %로 적으면 두 줄 라벨의 첫 줄이 밝은 쪽에 걸린다.
  solid: {
    light: "linear-gradient(rgb(255 255 255 / 0.1), rgb(255 255 255 / 0) 14px)",
    dark: "linear-gradient(rgb(255 255 255 / 0.1), rgb(255 255 255 / 0) 14px)",
  },
  outline: {
    light: "linear-gradient(rgb(17 22 27 / 0), rgb(17 22 27 / 0.025))",
    dark: "linear-gradient(rgb(255 255 255 / 0.03), rgb(255 255 255 / 0))",
  },
} as const satisfies Record<string, { light: string; dark: string }>;

/**
 * duration-fast는 Switch·Checkbox의 150ms 하드코딩과 소급 통일 — 값을 바꾸면 그쪽 VR이 깨진다.
 *
 * spin은 한 번 도는 데 걸리는 시간이라 fast/base 스케일과 성격이 다르다(전이가 아니라
 * 주기). 1000ms는 Tailwind `animate-spin`의 기본값 — 가장 널리 쓰이는 값이라 사용자가
 * "정상 속도"로 읽는다.
 */
export const duration = {
  fast: "150ms",
  base: "200ms",
  // spring·glide 곡선과만 짝짓는다. 앞 150ms에 거의 다 움직이고 나머지는 잦아드는 꼬리다.
  spring: "420ms",
  spin: "1000ms",
} as const;

/**
 * out은 Material 표준 감속 곡선. 유한한 전이(열림·닫힘)는 전부 이 하나로 충분하다.
 *
 * linear는 "easing 1종으로 충분(YAGNI)"을 뒤집은 것이다. 근거: Spinner의 무한 회전은
 * 전이가 아니라 반복이라, 감속 곡선을 쓰면 매 바퀴 이음매에서 눈에 띄게 걸린다.
 * 유한 전이용 곡선을 늘린 게 아니라 무한 애니메이션이라는 새 범주가 생긴 것이다.
 */
export const easing = {
  out: "cubic-bezier(0, 0, 0.2, 1)",
  linear: "linear",
  // 아래 springs를 못 읽는 브라우저가 쓰는 값.
  spring: "cubic-bezier(0, 0, 0.2, 1)",
  glide: "cubic-bezier(0, 0, 0.2, 1)",
} as const;

/**
 * 스프링 곡선. `linear()`를 읽는 브라우저(Chrome 113·Safari 17.2·Firefox 112)에서만 위 값을 덮는다.
 * 못 읽는 브라우저에서 변수에 그대로 두면 그 전환 선언 전체가 무효가 된다.
 *
 * spring은 4% 넘쳤다 돌아온다 — 나타나는 패널과 눌렀다 뗀 버튼. glide는 1%만 넘친다 —
 * 테두리 안에서 옮겨 다니는 배경은 많이 넘치면 끝에서 잘린다.
 */
export const springs: Partial<Record<keyof typeof easing, string>> = {
  spring:
    "linear(0, 0.0536, 0.179, 0.335, 0.4939, 0.6388, 0.7611, 0.8578, 0.9297, 0.9796, 1.0114, 1.0293, 1.0372, 1.0382, 1.035, 1.0297, 1.0235, 1.0176, 1.0122, 1.0079, 1.0045, 1.002, 1.0003, 0.9993, 0.9987, 0.9985, 0.9986, 0.9987, 1)",
  glide:
    "linear(0, 0.0414, 0.1392, 0.2634, 0.3938, 0.518, 0.629, 0.7237, 0.8014, 0.8629, 0.9102, 0.9453, 0.9705, 0.9878, 0.9991, 1.0059, 1.0095, 1.0109, 1.011, 1.0102, 1.0089, 1.0075, 1.006, 1.0047, 1.0036, 1.0026, 1.0018, 1.0012, 1)",
};

// ── 역할 (밀도 분기 있음)

/** desktop은 `:root`, mobile은 `[data-dds-density="mobile"]` 블록에 들어간다. mobile이 없으면 두 밀도가 같다. */
export type RoleValue = { desktop: string; mobile?: string };

/**
 * 역할 토큰. 컴포넌트·앱이 스케일 스텝 대신 "무엇에 쓰는 값인지"로 고른다.
 * `--dds-{group}-{id}`로 방출한다. 값은 flex 적용 결정(docs/decisions/2026-10-09-flex-adoption-direction.md)
 * 치수표 그대로다. 새 역할은 그 값을 읽는 컴포넌트와 함께 넣는다.
 *
 * 스케일 스텝을 참조해 값의 출처를 하나로 둔다. 스케일에 없는 값만 리터럴이다.
 */
export const roles = {
  space: {
    // page-inset·field-gap·group-gap은 앱 레이아웃용 — 컴포넌트는 읽지 않는다.
    "page-inset": { desktop: dimension.x8, mobile: dimension.x5 },
    "field-gap": { desktop: dimension.x3, mobile: dimension.x3_5 },
    "group-gap": { desktop: dimension.x6, mobile: dimension.x7 },
    "panel-inset": { desktop: dimension.x10, mobile: dimension.x5 },
    "field-inset": { desktop: dimension.x3, mobile: dimension.x4 },
    // field-xsmall-*: 데스크톱 28 입력(Button xsmall과 같은 줄). 모바일은 medium 값 — 16px 미만 입력은 iOS가 확대한다.
    "field-xsmall-inset": { desktop: dimension.x2, mobile: dimension.x4 },
    // field-small-*: 데스크톱 32 입력(Button small과 같은 줄). 모바일은 field-xsmall과 같은 이유로 medium 값.
    "field-small-inset": { desktop: dimension.x2_5, mobile: dimension.x4 },
    "select-panel-inset": { desktop: dimension.x2 },
    "menu-inset": { desktop: dimension.x1_5 },
    "sheet-inset": { desktop: dimension.x6, mobile: dimension.x5 },
    "tab-inset": { desktop: dimension.x3 },
    "tab-panel-gap": { desktop: dimension.x6 },
    "list-inset": { desktop: dimension.x3, mobile: dimension.x4 },
    "list-leading-gap": { desktop: dimension.x2 },
    // 올린 버튼이 뜨는 거리. 여백이 아니지만 길이라 여기 둔다. 끄는 값은 `0px`(단위가 있어야 calc가 읽는다).
    "hover-lift": { desktop: "1px" },
  },
  size: {
    // 모바일 44는 누르기에 권하는 가장 작은 크기다. 더 키우면 한 화면에 보이는 칸이 준다(2026-12-30 사용자 결정, 전에는 56).
    "field-height": { desktop: dimension.x10, mobile: "44px" },
    "field-xsmall-height": { desktop: dimension.x7, mobile: "44px" },
    "field-small-height": { desktop: dimension.x8, mobile: "44px" },
    // 큰 버튼과 큰 입력이 함께 읽는다.
    "cta-height": { desktop: dimension.x12, mobile: dimension.x13 },
    "option-height": { desktop: dimension.x9, mobile: dimension.x12 },
    "menu-item-height": { desktop: dimension.x9, mobile: dimension.x12 },
    "chip-height": { desktop: dimension.x6, mobile: dimension.x8 },
    // 누르는 칩(FilterChip·Select 칩 트리거). 태그 칩(24)은 28 입력 안에 들어가야 해서 따로 둔다.
    "filter-chip-height": { desktop: dimension.x7, mobile: dimension.x8 },
    mark: { desktop: dimension.x4_5 },
    "tab-height": { desktop: dimension.x10 },
    "list-row-1": { desktop: dimension.x12, mobile: dimension.x14 },
    "list-row-2": { desktop: dimension.x14, mobile: dimension.x16 },
    // 속성 행(PropertyField)이 먼저 읽는다 — 입력(40)보다 높은 설정 행 리듬이다.
    "setting-row-height": { desktop: dimension.x12, mobile: dimension.x14 },
    // 44는 4px 스케일에 없다 — 표 행과 모바일 조작 부품에만 쓰여 스텝을 늘리지 않는다.
    "table-row": { desktop: "44px" },
    // 데스크톱 24는 WCAG 2.5.8 최소, 모바일 44는 터치 행 최소.
    "touch-target": { desktop: dimension.x6, mobile: "44px" },
  },
  radius: {
    // 모바일은 나란히 놓는 버튼·`large` 입력과 같은 12다.
    field: { desktop: radius.r2_5, mobile: radius.r3 },
    "field-small": { desktop: radius.r2, mobile: radius.r3 },
    "field-xsmall": { desktop: radius.r2, mobile: radius.r3 },
    button: { desktop: radius.r2_5, mobile: radius.r3 },
    // 패널 안 행은 패널 반경 − 패널 여백으로 동심을 맞춘다(16 − 8 = 8, 14 − 6 = 8).
    "select-panel": { desktop: radius.r4 },
    option: { desktop: radius.r2 },
    menu: { desktop: radius.r3_5 },
    "menu-item": { desktop: radius.r2 },
    chip: { desktop: radius["r-full"] },
    // Sheet는 화면 가장자리에 붙는 면이라 모서리가 없다(2026-10-09 사용자 결정).
    sheet: { desktop: "0" },
    // 모바일 속성 묶음 표면.
    "setting-row": { desktop: radius.r3_5 },
  },
  "font-size": {
    field: { desktop: fontSize.t4, mobile: fontSize.t5 },
    "field-small": { desktop: fontSize.t3, mobile: fontSize.t5 },
    "field-xsmall": { desktop: fontSize.t2, mobile: fontSize.t5 },
    body: { desktop: fontSize.t4, mobile: fontSize.t5 },
    "title-page": { desktop: fontSize.t9, mobile: fontSize.t8 },
    "title-section": { desktop: fontSize.t6 },
    "title-card": { desktop: fontSize.t5 },
  },
  "line-height": {
    // 모바일 16/24는 t 인덱스 짝(t5 = 16/22)을 벗어난다 — 역할이 짝을 정한다.
    body: { desktop: lineHeight.t4, mobile: lineHeight.t6 },
    // 모바일은 TextArea 본문 줄(24)에 맞춘다. 높이가 고정된 TextField·Select는 줄 높이와 상관없이 가운데다.
    "field-small": { desktop: lineHeight.t3, mobile: lineHeight.t6 },
    "field-xsmall": { desktop: lineHeight.t2, mobile: lineHeight.t6 },
    "title-page": { desktop: lineHeight.t9, mobile: lineHeight.t8 },
    "title-section": { desktop: lineHeight.t6 },
    "title-card": { desktop: lineHeight.t5 },
  },
  "letter-spacing": {
    // 글자가 커질수록 사이가 벌어져 보인다. 18px부터 쓰고 16px 아래에는 쓰지 않는다.
    title: { desktop: "-0.02em" },
  },
  stroke: {
    "icon-width": { desktop: "2" },
  },
} as const satisfies Record<string, Record<string, RoleValue>>;
