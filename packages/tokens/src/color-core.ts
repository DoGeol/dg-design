/**
 * 색 수학·검사·CSS 방출. 외부 의존성 0, I/O 0.
 *
 * `generate.ts`(기본 팔레트)와 임의 브랜드 팔레트가 같은 변환·같은 검사·같은 방출을
 * 쓰도록 palette를 인자로 받는다. 스케일(dimension·radius·타이포·모션)은 테마 축이
 * 아니라서 tokens.ts에서 직접 읽는다.
 */
import {
  type ColorRef,
  type Oklch,
  contrastChecks,
  dimension,
  duration,
  easing,
  fontSize,
  fontWeight,
  gradient,
  lineHeight,
  radius,
  roles,
  type RoleValue,
  semanticColors,
  shadow,
  springs,
  zIndex,
} from "./tokens.ts";

export type Palette = Record<string, Oklch>;

export const MODES = ["light", "dark"] as const;
export type Mode = (typeof MODES)[number];
type Rgb = [number, number, number];

// ── 색 변환 (OKLab 행렬 / sRGB 감마 / WCAG 상대휘도 전부 직접 구현)

/** OKLCH → linear sRGB. 클리핑하지 않는다 — gamut 판정을 호출부에 맡긴다. */
function oklchToLinearSrgb({ l, c, h }: Oklch): Rgb {
  const rad = (h * Math.PI) / 180;
  const a = c * Math.cos(rad);
  const b = c * Math.sin(rad);

  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;

  return [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ];
}

const gammaEncode = (x: number) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);

/** 감마 클리핑으로 색이 조용히 왜곡되는 것을 막는다. */
const GAMUT_EPS = 1e-4;

const outOfGamut = (linear: Rgb) => linear.find((x) => x < -GAMUT_EPS || x > 1 + GAMUT_EPS);

function oklchToRgb8(name: string, color: Oklch): Rgb {
  const linear = oklchToLinearSrgb(color);
  const out = outOfGamut(linear);
  if (out !== undefined) {
    throw new Error(
      `palette "${name}" (oklch ${color.l} ${color.c} ${color.h})가 sRGB 밖이다: ` +
        `linear [${linear.map((x) => x.toFixed(4)).join(", ")}]. chroma를 낮춰라.`,
    );
  }
  return linear.map((x) => Math.round(gammaEncode(Math.min(1, Math.max(0, x))) * 255)) as Rgb;
}

/**
 * 주어진 (lightness, hue)에서 "0부터 거기까지 전부" sRGB gamut 안인 최대 chroma.
 *
 * 경계가 chroma에 대해 단조라고 가정하면 안 된다 — 각 linear 채널은 chroma의 3차식이라
 * 중간에서 음수로 파였다 되돌아올 수 있다(실측: hue 264, L 0.27에서 R이 c≈0.167에
 * 밖이었다가 c≈0.188에 다시 안). 그래서 순수 이진 탐색은 "되돌아온 지점"을 최대치로
 * 잡을 수 있고, 그 아래 비율점(× CHROMA_RATIO_PROFILE)이 gamut 밖에 걸린다.
 * 거친 스캔으로 첫 이탈 구간을 찾고 그 안에서만 이진 탐색한다 — 결과 이하의 모든
 * chroma가 안전해져 비율 곱이 항상 통과한다. 판정은 `oklchToRgb8`과 같은 `GAMUT_EPS`.
 */
export function maxChroma(l: number, h: number, tolerance = 1e-5): number {
  const HI = 0.5; // OKLCH sRGB 최대치(~0.32)보다 넉넉한 상한
  const STEP = 1e-3;

  let lo = 0;
  let hi = HI;
  for (let c = STEP; c <= HI; c += STEP) {
    if (outOfGamut(oklchToLinearSrgb({ l, c, h })) !== undefined) {
      hi = c;
      break;
    }
    lo = c;
  }
  while (hi - lo > tolerance) {
    const mid = (lo + hi) / 2;
    if (outOfGamut(oklchToLinearSrgb({ l, c: mid, h })) === undefined) lo = mid;
    else hi = mid;
  }
  return lo;
}

const toHex = (rgb: Rgb) => `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`;

/** WCAG 2.x 상대휘도. 실제 방출되는 8비트 값에서 계산한다. */
function luminance([r, g, b]: Rgb): number {
  const lin = ([r, g, b] as Rgb).map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function contrastRatio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** `over` 위에 알파 합성. 알파 토큰은 그 자체로 대비를 잴 수 없다. */
const composite = (fg: Rgb, bg: Rgb, alpha: number) =>
  fg.map((v, i) => Math.round(v * alpha + bg[i]! * (1 - alpha))) as Rgb;

// ── 해석

function parseRef(palette: Palette, ref: ColorRef): { rgb: Rgb; alpha?: number } {
  const [name, alpha] = ref.split("/");
  const color = palette[name!];
  if (!color) throw new Error(`알 수 없는 palette 참조: "${ref}"`);
  return { rgb: oklchToRgb8(name!, color), alpha: alpha ? Number(alpha) : undefined };
}

const cssColor = ({ rgb, alpha }: { rgb: Rgb; alpha?: number }) =>
  alpha === undefined ? toHex(rgb) : `rgb(${rgb.join(" ")} / ${alpha})`;

/** 대비 계산용 실색. 알파가 있으면 backdrop 위에 합성한다. */
function flatten(palette: Palette, token: string, mode: Mode, backdrop: Rgb): Rgb {
  const entry = semanticColors[token];
  if (!entry) throw new Error(`대비 검사가 존재하지 않는 토큰을 참조한다: "${token}"`);
  const { rgb, alpha } = parseRef(palette, entry[mode]);
  return alpha === undefined ? rgb : composite(rgb, backdrop, alpha);
}

// ── 대비 검사

/** 검사표를 문자열 행으로 돌려준다. 실패가 하나라도 있으면 throw — 출력은 호출부 몫. */
export function checkContrast(palette: Palette): string[] {
  const rows: string[] = [];
  const failures: string[] = [];

  for (const mode of MODES) {
    for (const { fg, bg, backdrop: under = "bg-layer-default", min } of contrastChecks) {
      const backdrop = parseRef(palette, semanticColors[under]![mode]).rgb;
      const pair = `${fg} on ${bg}${under === "bg-layer-default" ? "" : ` over ${under}`}`;
      const ratio = contrastRatio(
        flatten(palette, fg, mode, backdrop),
        flatten(palette, bg, mode, backdrop),
      );
      const ok = ratio >= min;
      rows.push(
        `  ${mode.padEnd(5)}  ${ok ? "✓" : "✗"} ${ratio.toFixed(2).padStart(5)}:1  ${pair}  (min ${min}:1)`,
      );
      if (!ok) {
        failures.push(`${mode} "${pair}" = ${ratio.toFixed(2)}:1 (min ${min}:1)`);
      }
    }
  }

  if (failures.length > 0) {
    throw new Error(
      `대비 검사 실패 ${failures.length}건 — 토큰 값을 고쳐라:\n` +
        failures.map((f) => `  ✗ ${f}`).join("\n"),
    );
  }
  return rows;
}

// ── 방출

/** 역할 토큰을 `[group, id, 값]`으로 편다. 방출·Tailwind·타입이 같은 순서를 쓴다. */
export const roleEntries = (): [group: string, id: string, value: RoleValue][] =>
  Object.entries(roles).flatMap(([group, entries]) =>
    Object.entries(entries as Record<string, RoleValue>).map(([id, value]) => [group, id, value] as [string, string, RoleValue]),
  );

const block = (selector: string, lines: string[]) =>
  `${selector} {\n${lines.map((l) => (l ? `  ${l}` : "")).join("\n")}\n}`;

export function tokensCss(
  palette: Palette,
  header = "/* 생성 파일. 직접 고치지 말고 src/tokens.ts를 고친 뒤 `pnpm generate`. */",
): string {
  const paletteVars = Object.entries(palette).map(
    ([name, color]) => `--dds-color-palette-${name}: ${toHex(oklchToRgb8(name, color))};`,
  );
  const semanticVars = (mode: Mode) =>
    Object.entries(semanticColors).map(
      ([name, value]) => `--dds-color-${name}: ${cssColor(parseRef(palette, value[mode]))};`,
    );
  // 그림자와 광택은 모드마다 값이 달라 색과 같은 블록에 둔다. `:root`에만 두면 중첩 스코프가 바깥 모드 값을 물려받는다.
  const shadowVars = (mode: Mode) => [
    ...Object.entries(shadow).map(([name, value]) => `--dds-shadow-${name}: ${value[mode]};`),
    ...Object.entries(gradient).map(([name, value]) => `--dds-gradient-${name}: ${value[mode]};`),
  ];
  const scale = (prefix: string, entries: Record<string, string>) =>
    Object.entries(entries).map(([name, value]) => `--dds-${prefix}-${name}: ${value};`);
  const roleVars = (density: "desktop" | "mobile") =>
    roleEntries().flatMap(([group, id, value]) => {
      const v = density === "desktop" ? value.desktop : value.mobile;
      return v === undefined ? [] : [`--dds-${group}-${id}: ${v};`];
    });

  return [
    header,
    "",
    block(":root", [
      "/* palette — 내부 구현. 모드 무관 단일 램프라 다크에서 재정의하지 않는다. */",
      ...paletteVars,
      "",
      "/* semantic (light) */",
      // 네이티브 컨트롤·스크롤바·자동완성 배경도 테마를 따르게 한다.
      "color-scheme: light;",
      ...semanticVars("light"),
      ...shadowVars("light"),
      "",
      "/* dimension / radius / z / typography / motion — 모드 분기 없음 */",
      ...scale("dimension", dimension),
      ...scale("radius", radius),
      ...scale("z", zIndex),
      ...scale("font-size", fontSize),
      ...scale("line-height", lineHeight),
      ...scale("font-weight", fontWeight),
      ...scale("duration", duration),
      ...scale("easing", easing),
      "",
      "/* 역할 (desktop 밀도) */",
      ...roleVars("desktop"),
    ]),
    "",
    // `linear()`를 모르는 브라우저는 :root의 감속 곡선을 그대로 쓴다. :root 뒤에 와야 이긴다.
    `@supports (transition-timing-function: linear(0, 1)) {\n${block(
      ":root",
      Object.entries(springs).map(([name, value]) => `--dds-easing-${name}: ${value};`),
    )
      .split("\n")
      .map((l) => `  ${l}`)
      .join("\n")}\n}`,
    "",
    // 밀도 없이 쓰는 터치 기기 폴백. 조작 영역과 입력 글자(16px 미만이면 iOS가 초점 때 화면을 확대한다)만 올린다 —
    // 다른 역할은 데스크톱 폼 높이를 바꾼다. xsmall 줄 높이 24는 높이 28 안에 들어간다.
    // :root와 특이도가 같아 이 블록이 뒤에 와야 이긴다. (docs/decisions/2026-11-01-touch-target-coarse.md)
    `@media (pointer: coarse) {\n${block(":root", [
      `--dds-size-touch-target: ${roles.size["touch-target"].mobile};`,
      `--dds-font-size-field: ${roles["font-size"].field.mobile};`,
      `--dds-font-size-field-small: ${roles["font-size"]["field-small"].mobile};`,
      `--dds-line-height-field-small: ${roles["line-height"]["field-small"].mobile};`,
      `--dds-font-size-field-xsmall: ${roles["font-size"]["field-xsmall"].mobile};`,
      `--dds-line-height-field-xsmall: ${roles["line-height"]["field-xsmall"].mobile};`,
    ])
      .split("\n")
      .map((l) => `  ${l}`)
      .join("\n")}\n}`,
    "",
    // 중첩 스코프용. `:root`만으로는 다크 조상 아래의 라이트 영역이 다크 값을 상속한다.
    block('[data-dds-theme="light"]', ["/* semantic (light) — 중첩 스코프 */", "color-scheme: light;", ...semanticVars("light"), ...shadowVars("light")]),
    "",
    block('[data-dds-theme="dark"]', ["/* semantic (dark) */", "color-scheme: dark;", ...semanticVars("dark"), ...shadowVars("dark")]),
    "",
    // 루트(<html>) 지정 전제. 포털은 body에 붙어 하위 스코프를 벗어나므로 중첩을 지원하지 않는다.
    // 값이 desktop과 같은 역할은 넣지 않는다 — :root 값이 그대로 쓰인다.
    block('[data-dds-density="mobile"]', ["/* 역할 (mobile 밀도) */", ...roleVars("mobile")]),
    "",
  ].join("\n");
}

/**
 * Tailwind v4 브릿지. 값을 복제하지 않고 참조만 재바인딩한다 (tokens.css 선로드 필수).
 *
 * duration·z-index의 네임스페이스는 `--transition-duration-*`·`--z-index-*`다(`duration-fast`,
 * `z-overlay`). 예전에 `--duration-*`·`--z-*`로 시험해 "Tailwind가 읽지 않는다"고 결론 내고
 * 뺐었는데, 이름이 틀렸던 것이다.
 *
 * 역할 토큰은 space·size를 `--spacing-*`(`gap-field-gap`, `h-field-height`), radius를
 * `--radius-*`(`rounded-field`), 글자를 `--text-*`(`text-body`)로 잇는다. line-height 역할은
 * 같은 id의 `--text-*--line-height`로 붙고, letter-spacing은 `--tracking-*`(`tracking-title`)다. `text-field`는 짝 역할이 없어 글자 크기만 바꾼다.
 *
 * radius의 `r-full`도 뺐다 — `rounded-r-full`은 Tailwind 자체 문법에서 "우측만
 * full"(방향 접두 `r-` + 크기 `full`)로 먼저 해석돼 우리 키와 클래스명이 충돌한다
 * (실측: 좌우 코너에 다른 값이 섞여 방출됨). 어차피 Tailwind 기본 `rounded-full`이
 * 같은 값(완전 원형)을 이미 프리픽스 없이 제공해 바인딩이 불필요하다.
 *
 * `inline`은 중첩 테마 스코프 때문이다. 일반 `@theme`이면 유틸이 `var(--color-*)`를 쓰고
 * 그 변수가 `:root`에서 해석돼, `[data-dds-theme]` 하위에서도 루트 모드 값이 고정된다
 * (실측: 다크 루트 아래 라이트 스코프의 `bg-bg-layer-default`가 여전히 다크).
 * `inline`은 유틸에 `var(--dds-*)`를 직접 박아 가장 가까운 스코프를 따르게 한다.
 */
export const tailwindCss = () =>
  [
    "/* 생성 파일. `tokens.css`를 먼저 로드해야 동작한다. */",
    "",
    block("@theme inline", [
      ...Object.keys(semanticColors).map((name) => `--color-${name}: var(--dds-color-${name});`),
      "",
      ...Object.keys(radius)
        .filter((name) => name !== "r-full")
        .map((name) => `--radius-${name}: var(--dds-radius-${name});`),
      "",
      ...Object.keys(dimension).map((name) => `--spacing-${name}: var(--dds-dimension-${name});`),
      "",
      ...Object.keys(fontSize).flatMap((name) => [
        `--text-${name}: var(--dds-font-size-${name});`,
        `--text-${name}--line-height: var(--dds-line-height-${name});`,
      ]),
      "",
      ...Object.keys(fontWeight).map((name) => `--font-weight-${name}: var(--dds-font-weight-${name});`),
      ...Object.keys(shadow).map((name) => `--shadow-${name}: var(--dds-shadow-${name});`),
      "",
      ...Object.keys(easing).map((name) => `--ease-${name}: var(--dds-easing-${name});`),
      "",
      // spin은 전이가 아니라 회전 주기라 `duration-*`로 내보내지 않는다.
      ...Object.keys(duration)
        .filter((name) => name !== "spin")
        .map((name) => `--transition-duration-${name}: var(--dds-duration-${name});`),
      ...Object.keys(zIndex).map((name) => `--z-index-${name}: var(--dds-z-${name});`),
      "",
      ...roleEntries().map(([group, id]) => {
        const ns = {
          space: "spacing",
          size: "spacing",
          radius: "radius",
          "font-size": "text",
          "letter-spacing": "tracking",
          stroke: "stroke-width",
        }[group];
        const target = ns ? `--${ns}-${id}` : `--text-${id}--line-height`;
        return `${target}: var(--dds-${group}-${id});`;
      }),
    ]),
    "",
  ].join("\n");
