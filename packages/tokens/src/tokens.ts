/**
 * DDS 토큰 단일 진실 소스.
 *
 * palette = OKLCH 파생 램프(모드 무관 단일 값). semantic = palette 참조 + light/dark 쌍.
 * 값 추가·변경은 이 파일만 고친다. `generate.ts`는 여기서 읽어 CSS·타입을 만든다.
 */

export type Oklch = { l: number; c: number; h: number };

/** 청록. 스펙 Round 11 확정. */
export const BRAND_HUE = 195;
/** gray도 같은 hue를 쓰되 chroma만 낮춘다 — 완전 무채색이 아닌 차가운 중성. */
export const GRAY_HUE = 195;
export const GRAY_CHROMA = 0.005;

export const STEPS = [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000] as const;

/**
 * 램프 lightness (OKLCH L). 밝은 → 어두운, brand·gray 공용(gray-600만 예외, palette 참조).
 *
 * 선형 분할이 아니라 어두운 쪽에 스텝을 몰아준 분포다. 이유:
 * solid(700)·weak-pressed(300)·dark weak(800~1000)가 전부 대비 검사 대상이라
 * 램프 양 끝의 여유가 중간 구간의 균등함보다 중요하다.
 */
export const LIGHTNESS = [0.97, 0.929, 0.869, 0.76, 0.64, 0.54, 0.45, 0.36, 0.27, 0.18];

/**
 * brand 스텝별 chroma. hue 195의 sRGB 최대 chroma는 L≈0.87에서 0.148로 정점을 찍고
 * 양쪽으로 급히 좁아진다(L=0.97에서 0.044, L=0.45에서 0.077, L=0.18에서 0.031).
 * 각 스텝의 상한 대비 ~85~90%로 잡았다. 넘기면 generate가 gamut 검사에서 실패한다.
 */
const BRAND_CHROMA = [0.03, 0.06, 0.095, 0.1, 0.092, 0.082, 0.068, 0.055, 0.041, 0.027];

/**
 * 스텝별 "sRGB 상한 대비 비율". 위 brand 램프(hue 195, 수작업)의 실측값이고,
 * 다른 hue의 램프는 이 프로파일 × 해당 (L, hue) 상한으로 파생한다 — 균일 비율을 쓰면
 * 밝은 영역 상한이 큰 hue(green 등)에서 네온색이 튀어 램프 패밀리가 깨진다.
 *
 * brand·gray는 이 프로파일이 아니라 수작업 배열을 그대로 쓴다(기본 팔레트 불변).
 */
export const CHROMA_RATIO_PROFILE = [0.69, 0.54, 0.64, 0.77, 0.84, 0.89, 0.88, 0.89, 0.89, 0.86];

/** intent 램프 hue. 관례 위치에서 출발해 gamut·대비 검사를 통과한 값 그대로 확정. */
export const INTENT_HUES = {
  critical: 25,
  positive: 145,
  warning: 85,
  informative: 250,
} as const;

/**
 * intent 스텝별 chroma. hue마다 sRGB 상한 곡선이 달라 램프별로 다시 잡았다.
 * 해당 (L, hue) 상한 × `CHROMA_RATIO_PROFILE`을 손으로 계산해 굳힌 값 —
 * 넘기면 generate가 gamut 검사에서 실패한다.
 */
const INTENT_CHROMA: Record<keyof typeof INTENT_HUES, number[]> = {
  critical: [0.01, 0.019, 0.045, 0.11, 0.207, 0.195, 0.162, 0.131, 0.097, 0.064],
  // 100만 0.035에서 낮췄다 — 옅은 면의 채도가 critical·informative의 두 배면 완료가 오류보다 눈에 띈다.
  positive: [0.02, 0.071, 0.175, 0.184, 0.17, 0.151, 0.125, 0.101, 0.076, 0.05],
  warning: [0.022, 0.041, 0.092, 0.12, 0.111, 0.099, 0.082, 0.066, 0.049, 0.033],
  informative: [0.01, 0.019, 0.043, 0.099, 0.153, 0.136, 0.113, 0.091, 0.068, 0.045],
};

/** brand·gray·intent 공용 파생 함수. chroma는 스칼라(gray) 또는 스텝별 배열. */
function ramp(name: string, hue: number, chroma: number | number[]): Record<string, Oklch> {
  return Object.fromEntries(
    STEPS.map((step, i) => [
      `${name}-${step}`,
      { l: LIGHTNESS[i]!, c: typeof chroma === "number" ? chroma : chroma[i]!, h: hue },
    ]),
  );
}

/** primitive 팔레트 63개 (brand 10 + gray 12 + intent 41). 비공개 API — 타입으로 export하지 않는다. */
export const palette: Record<string, Oklch> = {
  ...ramp("brand", BRAND_HUE, BRAND_CHROMA),
  "gray-00": { l: 1, c: 0, h: GRAY_HUE },
  ...ramp("gray", GRAY_HUE, GRAY_CHROMA),
  // fg-neutral-weak가 bg-transparent-pressed(gray-1000/0.12) 위에서도 4.5:1을 넘기도록
  // gray만 공용 램프(0.54)보다 어둡게 둔다. brand·intent 600은 그대로.
  "gray-600": { l: 0.5, c: GRAY_CHROMA, h: GRAY_HUE },
  // 다크 bg-layer-floating 전용. 페이지(1000)보다 밝고 weak 버튼 면(900)보다 어두워야 둘 다와 갈린다.
  "gray-950": { l: 0.225, c: GRAY_CHROMA, h: GRAY_HUE },
  ...ramp("critical", INTENT_HUES.critical, INTENT_CHROMA.critical),
  // 빨강·파랑은 L 0.97의 sRGB 상한이 낮아(0.015) 옅은 면이 흰색으로 보인다 — 100만 한 단계 내려 채도 자리를 만든다.
  "critical-100": { l: 0.96, c: 0.019, h: INTENT_HUES.critical },
  // 다크 fg-critical 전용. 300은 거의 흰 분홍이고 400은 눌린 면(700) 위에서 4.5:1에 못 미친다.
  "critical-350": { l: 0.82, c: 0.078, h: INTENT_HUES.critical },
  ...ramp("positive", INTENT_HUES.positive, INTENT_CHROMA.positive),
  ...ramp("warning", INTENT_HUES.warning, INTENT_CHROMA.warning),
  ...ramp("informative", INTENT_HUES.informative, INTENT_CHROMA.informative),
  "informative-100": { l: 0.96, c: 0.019, h: INTENT_HUES.informative },
};

/** `"brand-700"` 또는 알파 합성용 `"gray-1000/0.06"`. */
export type ColorRef = string;

/**
 * semantic 색 토큰 48개 (brand 8 + neutral 9 + intent 20 + 공통 10 + 오버레이 1).
 *
 * 모드별 방향: light는 hover/pressed가 어두워지고, dark는 밝아진다.
 * 양쪽 모두 페이지 배경과의 대비가 커지는 방향이다.
 *
 * intent 4종은 base 4개씩만 — Badge가 비인터랙티브라 hover/pressed가 없다.
 */
export const semanticColors: Record<string, { light: ColorRef; dark: ColorRef }> = {
  // ── brand (8)
  "bg-brand-solid": { light: "brand-700", dark: "brand-400" },
  "bg-brand-solid-hover": { light: "brand-800", dark: "brand-300" },
  "bg-brand-solid-pressed": { light: "brand-900", dark: "brand-200" },
  "bg-brand-weak": { light: "brand-100", dark: "brand-900" },
  "bg-brand-weak-hover": { light: "brand-200", dark: "brand-800" },
  "bg-brand-weak-pressed": { light: "brand-300", dark: "brand-700" },
  "fg-brand": { light: "brand-800", dark: "brand-300" },
  "fg-brand-contrast": { light: "gray-00", dark: "gray-1000" },

  // ── neutral (9)
  "bg-neutral-solid": { light: "gray-800", dark: "gray-300" },
  "bg-neutral-solid-hover": { light: "gray-900", dark: "gray-200" },
  "bg-neutral-solid-pressed": { light: "gray-1000", dark: "gray-100" },
  "bg-neutral-weak": { light: "gray-100", dark: "gray-900" },
  "bg-neutral-weak-hover": { light: "gray-200", dark: "gray-800" },
  "bg-neutral-weak-pressed": { light: "gray-300", dark: "gray-700" },
  "fg-neutral": { light: "gray-900", dark: "gray-100" },
  // 도움말·그룹 라벨 등 상시 노출 보조 텍스트. fg-disabled와 회색조가 비슷해 보이지만
  // 그쪽은 WCAG 면제 대상이라 4.5:1을 보장하지 않는다 — 겸용하면 본문 텍스트가 AA를 놓친다.
  "fg-neutral-weak": { light: "gray-600", dark: "gray-400" },
  "fg-neutral-contrast": { light: "gray-00", dark: "gray-1000" },

  // ── critical (8) — intent 중 유일하게 hover/pressed가 있다. Badge 때는 base만 뒀는데
  // (비인터랙티브) 파괴적 액션 Button이 생기면서 상태 축이 필요해졌다. 스텝은 brand와 동형.
  "bg-critical-solid": { light: "critical-700", dark: "critical-400" },
  "bg-critical-solid-hover": { light: "critical-800", dark: "critical-300" },
  "bg-critical-solid-pressed": { light: "critical-900", dark: "critical-200" },
  "bg-critical-weak": { light: "critical-100", dark: "critical-900" },
  "bg-critical-weak-hover": { light: "critical-200", dark: "critical-800" },
  "bg-critical-weak-pressed": { light: "critical-300", dark: "critical-700" },
  "fg-critical": { light: "critical-800", dark: "critical-350" },
  "fg-critical-contrast": { light: "gray-00", dark: "gray-1000" },

  // ── positive (4)
  "bg-positive-solid": { light: "positive-700", dark: "positive-400" },
  "bg-positive-weak": { light: "positive-100", dark: "positive-900" },
  "fg-positive": { light: "positive-800", dark: "positive-300" },
  "fg-positive-contrast": { light: "gray-00", dark: "gray-1000" },

  // ── warning (4)
  // 유일하게 solid가 밝은 쪽 스텝이고 contrast가 양 모드 모두 어둡다.
  // 황색은 어두운 스텝에서 갈색으로 읽혀 경고로 안 보이고, 밝은 황색 위 흰 글자는 4.5:1이 불가능하다.
  "bg-warning-solid": { light: "warning-400", dark: "warning-300" },
  "bg-warning-weak": { light: "warning-100", dark: "warning-900" },
  "fg-warning": { light: "warning-800", dark: "warning-300" },
  "fg-warning-contrast": { light: "gray-1000", dark: "gray-1000" },

  // ── informative (4)
  "bg-informative-solid": { light: "informative-700", dark: "informative-400" },
  "bg-informative-weak": { light: "informative-100", dark: "informative-900" },
  "fg-informative": { light: "informative-800", dark: "informative-400" },
  "fg-informative-contrast": { light: "gray-00", dark: "gray-1000" },

  // ── 공통 (10)
  "bg-layer-default": { light: "gray-00", dark: "gray-1000" },
  // 페이지 위에 떠 있는 면(Dialog·Popover·메뉴·Select 목록). 라이트는 그림자가, 다크는 이 밝기 차이가 층을 만든다.
  "bg-layer-floating": { light: "gray-00", dark: "gray-950" },
  "bg-disabled": { light: "gray-200", dark: "gray-800" },
  "bg-transparent-hover": { light: "gray-1000/0.06", dark: "gray-00/0.08" },
  "bg-transparent-pressed": { light: "gray-1000/0.12", dark: "gray-00/0.14" },
  // 다크도 500 — 600은 bg-disabled 위 1.81:1이라 잠긴 Checkbox의 켜짐·꺼짐이 안 읽힌다(면제 대상이지만 정보다).
  "fg-disabled": { light: "gray-500", dark: "gray-500" },
  "stroke-focus-ring": { light: "brand-700", dark: "brand-400" },
  "stroke-neutral": { light: "gray-600", dark: "gray-500" },
  "stroke-neutral-weak": { light: "gray-200", dark: "gray-800" },
  "stroke-critical": { light: "critical-600", dark: "critical-500" },

  // ── 오버레이 (1)
  // Dialog 등의 백드롭. 전체 페이지를 덮는 막이라 표면색이 아니라 고정 알파의
  // gray-1000으로 두 모드 동일 처리 — 다크에서도 gray-1000이 밝은 카드류를
  // 균일 비율로 어둡게 하므로 모드별로 다른 베이스가 필요 없다. 대비 검사 없음.
  "bg-overlay": { light: "gray-1000/0.5", dark: "gray-1000/0.5" },
};

/** `backdrop`은 알파 bg가 깔리는 면. 기본은 bg-layer-default. */
export type ContrastCheck = { fg: string; bg: string; backdrop?: string; min: number };

/** 명시 배열. 규칙 기반 생성을 쓰지 않는다 (스펙 "대비 검사"). */
export const contrastChecks: ContrastCheck[] = [
  // brand solid
  { fg: "fg-brand-contrast", bg: "bg-brand-solid", min: 4.5 },
  { fg: "fg-brand-contrast", bg: "bg-brand-solid-hover", min: 4.5 },
  { fg: "fg-brand-contrast", bg: "bg-brand-solid-pressed", min: 4.5 },
  // brand weak
  { fg: "fg-brand", bg: "bg-brand-weak", min: 4.5 },
  { fg: "fg-brand", bg: "bg-brand-weak-hover", min: 4.5 },
  { fg: "fg-brand", bg: "bg-brand-weak-pressed", min: 4.5 },
  // neutral solid
  { fg: "fg-neutral-contrast", bg: "bg-neutral-solid", min: 4.5 },
  { fg: "fg-neutral-contrast", bg: "bg-neutral-solid-hover", min: 4.5 },
  { fg: "fg-neutral-contrast", bg: "bg-neutral-solid-pressed", min: 4.5 },
  // neutral weak
  { fg: "fg-neutral", bg: "bg-neutral-weak", min: 4.5 },
  { fg: "fg-neutral", bg: "bg-neutral-weak-hover", min: 4.5 },
  { fg: "fg-neutral", bg: "bg-neutral-weak-pressed", min: 4.5 },
  // critical
  { fg: "fg-critical-contrast", bg: "bg-critical-solid", min: 4.5 },
  { fg: "fg-critical-contrast", bg: "bg-critical-solid-hover", min: 4.5 },
  { fg: "fg-critical-contrast", bg: "bg-critical-solid-pressed", min: 4.5 },
  { fg: "fg-critical", bg: "bg-critical-weak", min: 4.5 },
  { fg: "fg-critical", bg: "bg-critical-weak-hover", min: 4.5 },
  { fg: "fg-critical", bg: "bg-critical-weak-pressed", min: 4.5 },
  { fg: "fg-critical", bg: "bg-layer-default", min: 4.5 },
  // positive
  { fg: "fg-positive-contrast", bg: "bg-positive-solid", min: 4.5 },
  { fg: "fg-positive", bg: "bg-positive-weak", min: 4.5 },
  { fg: "fg-positive", bg: "bg-layer-default", min: 4.5 },
  // warning
  { fg: "fg-warning-contrast", bg: "bg-warning-solid", min: 4.5 },
  { fg: "fg-warning", bg: "bg-warning-weak", min: 4.5 },
  { fg: "fg-warning", bg: "bg-layer-default", min: 4.5 },
  // informative
  { fg: "fg-informative-contrast", bg: "bg-informative-solid", min: 4.5 },
  { fg: "fg-informative", bg: "bg-informative-weak", min: 4.5 },
  { fg: "fg-informative", bg: "bg-layer-default", min: 4.5 },
  // ghost — 페이지 배경 위
  { fg: "fg-brand", bg: "bg-layer-default", min: 4.5 },
  { fg: "fg-neutral", bg: "bg-layer-default", min: 4.5 },
  // 보조 텍스트 — 상시 노출이라 아래 fg-disabled 면제가 적용되지 않는다
  { fg: "fg-neutral-weak", bg: "bg-layer-default", min: 4.5 },
  // 보조 텍스트가 약한 배경 위에 놓이는 조합(예: StatePanel 본문) — F4
  { fg: "fg-neutral-weak", bg: "bg-neutral-weak", min: 4.5 },
  // 메뉴 단축키·List 메타처럼 hover·pressed 행 위에 놓이는 보조 텍스트
  { fg: "fg-neutral-weak", bg: "bg-transparent-hover", min: 4.5 },
  { fg: "fg-neutral-weak", bg: "bg-transparent-pressed", min: 4.5 },
  // 채워진 hover 행 위 보조 텍스트(드롭존·표 선택 행·위험 메뉴 항목). pressed는 누르는 순간뿐이라 보장하지 않는다.
  { fg: "fg-neutral-weak", bg: "bg-neutral-weak-hover", min: 4.5 },
  { fg: "fg-neutral-weak", bg: "bg-brand-weak-hover", min: 4.5 },
  { fg: "fg-neutral-weak", bg: "bg-critical-weak-hover", min: 4.5 },
  // 떠 있는 면 위 글자
  { fg: "fg-neutral", bg: "bg-layer-floating", min: 4.5 },
  { fg: "fg-neutral-weak", bg: "bg-layer-floating", min: 4.5 },
  { fg: "fg-brand", bg: "bg-layer-floating", min: 4.5 },
  { fg: "fg-critical", bg: "bg-layer-floating", min: 4.5 },
  { fg: "fg-positive", bg: "bg-layer-floating", min: 4.5 },
  { fg: "fg-warning", bg: "bg-layer-floating", min: 4.5 },
  { fg: "fg-informative", bg: "bg-layer-floating", min: 4.5 },
  { fg: "fg-neutral-weak", bg: "bg-transparent-hover", backdrop: "bg-layer-floating", min: 4.5 },
  { fg: "fg-neutral-weak", bg: "bg-transparent-pressed", backdrop: "bg-layer-floating", min: 4.5 },
  // 포커스 링 (비텍스트)
  { fg: "stroke-focus-ring", bg: "bg-layer-default", min: 3.0 }, // WCAG 1.4.11
  { fg: "stroke-focus-ring", bg: "bg-neutral-weak", min: 3.0 },
  { fg: "stroke-focus-ring", bg: "bg-brand-weak", min: 3.0 },
  { fg: "stroke-focus-ring", bg: "bg-layer-floating", min: 3.0 },
  // 인터랙티브 컨트롤 테두리 (비텍스트)
  { fg: "stroke-neutral", bg: "bg-layer-default", min: 3.0 }, // WCAG 1.4.11
  { fg: "stroke-critical", bg: "bg-layer-default", min: 3.0 }, // WCAG 1.4.11
  { fg: "stroke-neutral", bg: "bg-layer-floating", min: 3.0 },
  { fg: "stroke-critical", bg: "bg-layer-floating", min: 3.0 },
  // Switch 켜짐·꺼짐 트랙, Slider 채운·남은 구간
  { fg: "bg-brand-solid", bg: "bg-neutral-weak-pressed", min: 3.0 },
  // 비활성은 WCAG 1.4.3 면제라 4.5를 요구하지 않는다. 잠긴 값은 읽혀야 하므로 바닥만 둔다.
  { fg: "fg-disabled", bg: "bg-disabled", min: 2.5 },
];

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

export const fontWeight = { regular: "400", bold: "700" } as const;

/**
 * 그림자. 소비자가 부유 패널(Dialog·Sheet·Popover·Menu·Select 목록 등)뿐이라
 * sm/md/lg 스케일을 만들지 않는다 — 소비자 늘면 그때. 모드 분기 없음: 어두운 알파
 * 그림자는 다크 배경에서 거의 보이지 않으므로 패널 경계는 그림자가 아니라 각 패널의
 * stroke-neutral-weak 테두리 1px가 맡는다(백드롭 없는 Popover·Menu도 같다). 그림자는
 * 라이트에서 깊이감만 더한다.
 */
export const shadow = {
  overlay: "0 12px 32px rgba(15, 15, 15, 0.18), 0 4px 8px rgba(15, 15, 15, 0.08)",
} as const;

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
} as const;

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
    "select-panel-inset": { desktop: dimension.x2 },
    "menu-inset": { desktop: dimension.x1_5 },
    "sheet-inset": { desktop: dimension.x6, mobile: dimension.x5 },
    "tab-inset": { desktop: dimension.x3 },
    "tab-panel-gap": { desktop: dimension.x6 },
    "list-inset": { desktop: dimension.x3, mobile: dimension.x4 },
    "list-leading-gap": { desktop: dimension.x2 },
  },
  size: {
    "field-height": { desktop: dimension.x10, mobile: dimension.x14 },
    "field-xsmall-height": { desktop: dimension.x7, mobile: dimension.x14 },
    "cta-height": { desktop: dimension.x12, mobile: dimension.x13 },
    "option-height": { desktop: dimension.x9, mobile: dimension.x12 },
    "menu-item-height": { desktop: dimension.x9, mobile: dimension.x12 },
    "chip-height": { desktop: dimension.x6, mobile: dimension.x8 },
    mark: { desktop: dimension.x4 },
    "tab-height": { desktop: dimension.x10 },
    "list-row-1": { desktop: dimension.x12, mobile: dimension.x14 },
    "list-row-2": { desktop: dimension.x14, mobile: dimension.x16 },
    // 속성 행(PropertyField)이 먼저 읽는다 — 입력(40)보다 높은 설정 행 리듬이다.
    "setting-row-height": { desktop: dimension.x12, mobile: dimension.x14 },
    // 44는 4px 스케일에 없다 — 표 행과 모바일 조작 영역에만 쓰여 스텝을 늘리지 않는다.
    "table-row": { desktop: "44px" },
    // 데스크톱 24는 WCAG 2.5.8 최소, 모바일 44는 터치 행 최소.
    "touch-target": { desktop: dimension.x6, mobile: "44px" },
  },
  radius: {
    field: { desktop: radius.r1, mobile: radius.r3_5 },
    "field-xsmall": { desktop: radius.r1, mobile: radius.r3_5 },
    button: { desktop: radius.r1_5, mobile: radius.r3 },
    // 패널 안 행은 패널 반경 − 패널 여백으로 동심을 맞춘다(12 − 8 = 4, 12 − 6 = 6).
    "select-panel": { desktop: radius.r3 },
    option: { desktop: radius.r1 },
    menu: { desktop: radius.r3 },
    "menu-item": { desktop: radius.r1_5 },
    chip: { desktop: radius.r1_5 },
    // Sheet는 화면 가장자리에 붙는 면이라 모서리가 없다(2026-10-09 사용자 결정).
    sheet: { desktop: "0" },
    // 모바일 속성 묶음 표면. 모바일 입력 반경(14)과 같은 톤.
    "setting-row": { desktop: radius.r3_5 },
  },
  "font-size": {
    field: { desktop: fontSize.t4, mobile: fontSize.t5 },
    "field-xsmall": { desktop: fontSize.t2, mobile: fontSize.t5 },
    body: { desktop: fontSize.t4, mobile: fontSize.t5 },
  },
  "line-height": {
    // 모바일 16/24는 t 인덱스 짝(t5 = 16/22)을 벗어난다 — 역할이 짝을 정한다.
    body: { desktop: lineHeight.t4, mobile: lineHeight.t6 },
    // 모바일은 TextArea 본문 줄(24)에 맞춘다. 높이가 고정된 TextField·Select는 줄 높이와 상관없이 가운데다.
    "field-xsmall": { desktop: lineHeight.t2, mobile: lineHeight.t6 },
  },
  stroke: {
    "icon-width": { desktop: "2" },
  },
} as const satisfies Record<string, Record<string, RoleValue>>;
