/**
 * DDS 토큰 단일 진실 소스.
 *
 * palette = OKLCH 파생 램프(모드 무관 단일 값). semantic = palette 참조 + light/dark 쌍.
 * 색은 이 파일, 치수·글자·그림자·모션·역할은 scales.ts다. 값 추가·변경은 두 파일만 고친다.
 * `generate.ts`는 여기서 읽어 CSS·타입을 만든다.
 */
export * from "./scales.ts";

export type Oklch = { l: number; c: number; h: number };

/** 청록. 195에서 5도 초록 쪽으로 옮겼다 — 195는 solid 밝기의 sRGB 상한이 낮아 탁하다(2026-12-27). */
export const BRAND_HUE = 190;
/** 푸른 기가 도는 중성. brand(190)와 같은 hue면 회색이 녹색으로 읽힌다. */
export const GRAY_HUE = 238;

export const STEPS = [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000] as const;

/**
 * 램프 lightness (OKLCH L). 밝은 → 어두운, brand·gray 공용(gray-600만 예외, palette 참조).
 *
 * 선형 분할이 아니라 어두운 쪽에 스텝을 몰아준 분포다. 이유:
 * solid(700)·weak-pressed(300)·dark weak(800~1000)가 전부 대비 검사 대상이라
 * 램프 양 끝의 여유가 중간 구간의 균등함보다 중요하다.
 */
export const LIGHTNESS = [0.97, 0.929, 0.869, 0.76, 0.64, 0.54, 0.45, 0.36, 0.27, 0.18];

/** gray 스텝별 chroma. 밝은 면은 거의 무채색, 글자·어두운 면은 푸른 기를 준다(2026-12-27 새 디자인). */
const GRAY_CHROMA = [0.006, 0.008, 0.013, 0.022, 0.024, 0.027, 0.026, 0.026, 0.024, 0.013];

/**
 * 라이트 solid·포커스 전용 스텝의 lightness. 700을 직접 밝히면 다크 weak-pressed(700)가 4.5:1을 놓친다 —
 * 두 모드가 같은 램프를 나눠 쓰므로 칸을 따로 둔다.
 */
export const SOLID_LIGHTNESS = 0.53;

/**
 * brand 스텝별 chroma. sRGB 상한은 L≈0.87에서 정점을 찍고 양쪽으로 급히 좁아진다.
 * 어두운 스텝은 상한의 85~90%, 옅은 면(100·200)은 형광으로 보이지 않게 그보다 낮췄다.
 * 넘기면 generate가 gamut 검사에서 실패한다.
 */
const BRAND_CHROMA = [0.024, 0.042, 0.095, 0.1, 0.092, 0.082, 0.068, 0.055, 0.041, 0.027];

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
  critical: [0.01, 0.019, 0.045, 0.135, 0.207, 0.195, 0.162, 0.131, 0.072, 0.064],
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

/** primitive 팔레트. 비공개 API — 타입으로 export하지 않는다. */
export const palette: Record<string, Oklch> = {
  ...ramp("brand", BRAND_HUE, BRAND_CHROMA),
  "brand-650": { l: SOLID_LIGHTNESS, c: 0.09, h: BRAND_HUE },
  "gray-00": { l: 1, c: 0, h: GRAY_HUE },
  ...ramp("gray", GRAY_HUE, GRAY_CHROMA),
  // fg-neutral-weak가 bg-transparent-pressed(gray-1000/0.12) 위에서도 4.5:1을 넘기도록
  // gray만 공용 램프(0.54)보다 어둡게 둔다. brand·intent 600은 그대로.
  "gray-600": { l: 0.5, c: 0.027, h: GRAY_HUE },
  // 페이지(50)와 흰 카드 사이에 weak 면(100)이 묻히지 않게 공용 램프(0.97)보다 내린다.
  "gray-100": { l: 0.956, c: 0.006, h: GRAY_HUE },
  "gray-150": { l: 0.942, c: 0.008, h: GRAY_HUE },
  "gray-50": { l: 0.971, c: 0.003, h: GRAY_HUE },
  // 다크의 층: 페이지(1000) < 카드(950) < 떠 있는 패널(925) < 솟은 칸·weak 면(875). 그림자가 안 보이는 만큼 밝기로 가른다.
  "gray-950": { l: 0.22, c: 0.016, h: GRAY_HUE },
  "gray-925": { l: 0.255, c: 0.018, h: GRAY_HUE },
  "gray-875": { l: 0.3, c: 0.021, h: GRAY_HUE },
  ...ramp("critical", INTENT_HUES.critical, INTENT_CHROMA.critical),
  "critical-650": { l: 0.55, c: 0.195, h: INTENT_HUES.critical },
  // 빨강·파랑은 L 0.97의 sRGB 상한이 낮아(0.015) 옅은 면이 흰색으로 보인다 — 100만 한 단계 내려 채도 자리를 만든다.
  "critical-100": { l: 0.96, c: 0.019, h: INTENT_HUES.critical },
  // 다크 fg-critical 전용. 300은 거의 흰 분홍이고 400은 눌린 면(700) 위에서 4.5:1에 못 미친다.
  "critical-350": { l: 0.82, c: 0.078, h: INTENT_HUES.critical },
  ...ramp("positive", INTENT_HUES.positive, INTENT_CHROMA.positive),
  "positive-650": { l: 0.52, c: 0.14, h: INTENT_HUES.positive },
  ...ramp("warning", INTENT_HUES.warning, INTENT_CHROMA.warning),
  "warning-350": { l: 0.83, c: 0.148, h: INTENT_HUES.warning },
  ...ramp("informative", INTENT_HUES.informative, INTENT_CHROMA.informative),
  "informative-650": { l: SOLID_LIGHTNESS, c: 0.14, h: INTENT_HUES.informative },
  "informative-100": { l: 0.96, c: 0.019, h: INTENT_HUES.informative },
};

/** `"brand-700"` 또는 알파 합성용 `"gray-1000/0.06"`. */
export type ColorRef = string;

/**
 * semantic 색 토큰.
 *
 * 모드별 방향: light는 hover/pressed가 어두워지고, dark는 밝아진다.
 * 양쪽 모두 페이지 배경과의 대비가 커지는 방향이다.
 *
 * intent 4종은 base 4개씩만 — Badge가 비인터랙티브라 hover/pressed가 없다.
 */
export const semanticColors: Record<string, { light: ColorRef; dark: ColorRef }> = {
  // ── brand (8)
  "bg-brand-solid": { light: "brand-650", dark: "brand-400" },
  "bg-brand-solid-hover": { light: "brand-700", dark: "brand-300" },
  "bg-brand-solid-pressed": { light: "brand-800", dark: "brand-200" },
  "bg-brand-weak": { light: "brand-100", dark: "brand-900" },
  "bg-brand-weak-hover": { light: "brand-200", dark: "brand-800" },
  "bg-brand-weak-pressed": { light: "brand-300", dark: "brand-700" },
  "fg-brand": { light: "brand-700", dark: "brand-300" },
  "fg-brand-contrast": { light: "gray-00", dark: "gray-1000" },

  // ── neutral (9)
  "bg-neutral-solid": { light: "gray-800", dark: "gray-300" },
  "bg-neutral-solid-hover": { light: "gray-900", dark: "gray-200" },
  "bg-neutral-solid-pressed": { light: "gray-1000", dark: "gray-100" },
  "bg-neutral-weak": { light: "gray-100", dark: "gray-875" },
  "bg-neutral-weak-hover": { light: "gray-200", dark: "gray-800" },
  "bg-neutral-weak-pressed": { light: "gray-300", dark: "gray-700" },
  "fg-neutral": { light: "gray-900", dark: "gray-100" },
  // 도움말·그룹 라벨 등 상시 노출 보조 텍스트. fg-disabled와 회색조가 비슷해 보이지만
  // 그쪽은 WCAG 면제 대상이라 4.5:1을 보장하지 않는다 — 겸용하면 본문 텍스트가 AA를 놓친다.
  "fg-neutral-weak": { light: "gray-600", dark: "gray-400" },
  "fg-neutral-contrast": { light: "gray-00", dark: "gray-1000" },

  // ── critical (8) — intent 중 유일하게 hover/pressed가 있다. Badge 때는 base만 뒀는데
  // (비인터랙티브) 파괴적 액션 Button이 생기면서 상태 축이 필요해졌다. 스텝은 brand와 동형.
  "bg-critical-solid": { light: "critical-650", dark: "critical-400" },
  "bg-critical-solid-hover": { light: "critical-700", dark: "critical-300" },
  "bg-critical-solid-pressed": { light: "critical-800", dark: "critical-200" },
  "bg-critical-weak": { light: "critical-100", dark: "critical-900" },
  "bg-critical-weak-hover": { light: "critical-200", dark: "critical-800" },
  "bg-critical-weak-pressed": { light: "critical-300", dark: "critical-700" },
  "fg-critical": { light: "critical-700", dark: "critical-350" },
  "fg-critical-contrast": { light: "gray-00", dark: "gray-1000" },

  // ── positive (4)
  "bg-positive-solid": { light: "positive-650", dark: "positive-400" },
  "bg-positive-weak": { light: "positive-100", dark: "positive-900" },
  "fg-positive": { light: "positive-700", dark: "positive-300" },
  "fg-positive-contrast": { light: "gray-00", dark: "gray-1000" },

  // ── warning (4)
  // 유일하게 solid가 밝은 쪽 스텝이고 contrast가 양 모드 모두 어둡다.
  // 황색은 어두운 스텝에서 갈색으로 읽혀 경고로 안 보이고, 밝은 황색 위 흰 글자는 4.5:1이 불가능하다.
  "bg-warning-solid": { light: "warning-350", dark: "warning-350" },
  "bg-warning-weak": { light: "warning-100", dark: "warning-900" },
  "fg-warning": { light: "warning-700", dark: "warning-300" },
  "fg-warning-contrast": { light: "gray-1000", dark: "gray-1000" },

  // ── informative (4)
  "bg-informative-solid": { light: "informative-650", dark: "informative-400" },
  "bg-informative-weak": { light: "informative-100", dark: "informative-900" },
  "fg-informative": { light: "informative-700", dark: "informative-400" },
  "fg-informative-contrast": { light: "gray-00", dark: "gray-1000" },

  // ── 공통
  // 앱의 페이지 배경. 카드(default)가 그 위에 뜨도록 한 단계 낮다. 부품에서는 읽기 전용 칸의 파인 바탕으로만 쓴다.
  "bg-layer-base": { light: "gray-50", dark: "gray-1000" },
  "bg-layer-default": { light: "gray-00", dark: "gray-950" },
  // 페이지 위에 떠 있는 면(Dialog·Popover·메뉴·Select 목록). 라이트는 그림자가, 다크는 이 밝기 차이가 층을 만든다.
  "bg-layer-floating": { light: "gray-00", dark: "gray-925" },
  // 손이 닿는 솟은 면(입력 칸·outline 버튼·필터 칩). 다크는 떠 있는 패널 위에서도 갈리게 가장 밝다.
  "bg-raised": { light: "gray-00", dark: "gray-875" },
  // 못 쓰는 면이 쓰는 면보다 눈에 띄지 않게: 라이트는 연한 면(100)에 가깝게, 다크는 솟은 칸(875)보다 어둡게.
  "bg-disabled": { light: "gray-150", dark: "gray-900" },
  "bg-transparent-hover": { light: "gray-1000/0.06", dark: "gray-00/0.08" },
  "bg-transparent-pressed": { light: "gray-1000/0.12", dark: "gray-00/0.14" },
  // 다크도 500 — 600은 bg-disabled 위 1.81:1이라 잠긴 Checkbox의 켜짐·꺼짐이 안 읽힌다(면제 대상이지만 정보다).
  "fg-disabled": { light: "gray-500", dark: "gray-500" },
  "stroke-focus-ring": { light: "brand-650", dark: "brand-400" },
  "stroke-neutral": { light: "gray-500", dark: "gray-500" },
  "stroke-neutral-weak": { light: "gray-200", dark: "gray-800" },
  // 솟은 면의 테두리. 빛이 위에서 온다: 라이트는 아래 변이, 다크는 위 변이 3:1을 지키고 나머지 변은 옅다.
  // 글자가 스스로를 알리는 버튼은 옅은 변만, 비어 있을 수 있는 입력 칸은 짙은 변까지 쓴다.
  "stroke-raised": { light: "gray-1000/0.17", dark: "gray-00/0.14" },
  "stroke-field-top": { light: "gray-1000/0.17", dark: "gray-500" },
  "stroke-field-bottom": { light: "gray-500", dark: "gray-00/0.1" },
  "stroke-critical": { light: "critical-600", dark: "critical-500" },

  // ── 오버레이
  // Dialog 등의 백드롭. 두 모드 모두 gray-1000이고 알파만 다르다 — 라이트는 패널 그림자가
  // 막에 묻히지 않게 옅고, 다크는 카드와 패널의 밝기 차이가 작아 더 짙다. 대비 검사 없음.
  "bg-overlay": { light: "gray-1000/0.4", dark: "gray-1000/0.65" },
};

/** `backdrop`은 알파 bg가 깔리는 면. 기본은 bg-layer-default. `mode`를 주면 그 모드에서만 잰다. */
export type ContrastCheck = { fg: string; bg: string; backdrop?: string; min: number; mode?: "light" | "dark" };

/** 글자가 놓이는 면마다 같은 글자색을 잰다. */
const textOn = (bg: string): ContrastCheck[] =>
  ["fg-neutral", "fg-neutral-weak", "fg-brand", "fg-critical", "fg-positive", "fg-warning", "fg-informative"].map(
    (fg) => ({ fg, bg, min: 4.5 }),
  );

/** 입력 칸의 짙은 변. 모드마다 다른 변이 3:1을 맡는다(WCAG 1.4.11). */
const fieldEdgeOn = (bg: string): ContrastCheck[] => [
  { fg: "stroke-field-bottom", bg, min: 3.0, mode: "light" },
  { fg: "stroke-field-top", bg, min: 3.0, mode: "dark" },
];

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
  ...textOn("bg-layer-floating"),
  // 페이지 배경과 솟은 면 위 글자
  ...textOn("bg-layer-base"),
  ...textOn("bg-raised"),
  { fg: "fg-neutral-weak", bg: "bg-transparent-hover", backdrop: "bg-layer-floating", min: 4.5 },
  { fg: "fg-neutral-weak", bg: "bg-transparent-pressed", backdrop: "bg-layer-floating", min: 4.5 },
  // 포커스 링 (비텍스트)
  { fg: "stroke-focus-ring", bg: "bg-layer-default", min: 3.0 }, // WCAG 1.4.11
  { fg: "stroke-focus-ring", bg: "bg-neutral-weak", min: 3.0 },
  { fg: "stroke-focus-ring", bg: "bg-brand-weak", min: 3.0 },
  { fg: "stroke-focus-ring", bg: "bg-layer-floating", min: 3.0 },
  { fg: "stroke-focus-ring", bg: "bg-layer-base", min: 3.0 },
  { fg: "stroke-focus-ring", bg: "bg-raised", min: 3.0 },
  // 인터랙티브 컨트롤 테두리 (비텍스트)
  { fg: "stroke-neutral", bg: "bg-layer-default", min: 3.0 }, // WCAG 1.4.11
  { fg: "stroke-critical", bg: "bg-layer-default", min: 3.0 }, // WCAG 1.4.11
  { fg: "stroke-neutral", bg: "bg-layer-floating", min: 3.0 },
  { fg: "stroke-critical", bg: "bg-layer-floating", min: 3.0 },
  ...fieldEdgeOn("bg-layer-default"),
  ...fieldEdgeOn("bg-layer-floating"),
  ...fieldEdgeOn("bg-layer-base"),
  // Switch 켜짐·꺼짐 트랙, Slider 채운·남은 구간
  { fg: "bg-brand-solid", bg: "bg-neutral-weak-pressed", min: 3.0 },
  // 비활성은 WCAG 1.4.3 면제라 4.5를 요구하지 않는다. 잠긴 값은 읽혀야 하므로 바닥만 둔다.
  { fg: "fg-disabled", bg: "bg-disabled", min: 2.5 },
];
