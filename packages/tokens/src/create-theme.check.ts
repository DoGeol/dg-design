/**
 * createTheme 셀프체크. generate처럼 의존성 0으로 빌드마다 돈다 —
 * 실패하면 빌드가 실패한다(대비 검사와 같은 지위).
 */
import { strict as assert } from "node:assert";

import { roleEntries, tailwindCss, tokensCss } from "./color-core.ts";
import { createTheme } from "./create-theme.ts";
import { gradient, palette, roles, semanticColors, shadow } from "./tokens.ts";

// 빨강 경고는 2번에서 내용을 확인한다. hue 스윕(3번)이 콘솔을 채우지 않게 여기 모은다.
const warnings: string[] = [];
console.warn = (message: string) => void warnings.push(message);

/** 블록 하나의 모드별 변수(semantic 색·그림자·광택) → 값. palette·스케일은 뺀다. */
function semanticBlock(css: string, selector: string): Map<string, string> {
  const start = css.indexOf(`${selector} {`);
  assert.ok(start >= 0, `${selector} 블록 없음`);
  const body = css.slice(start, css.indexOf("\n}", start));
  return new Map(
    [...body.matchAll(/(--dds-(?:color-(?!palette-)|shadow-|gradient-)[\w-]+): ([^;]+);/g)].map((m) => [m[1]!, m[2]!]),
  );
}

/**
 * 중첩 라이트 스코프 계약: `[data-dds-theme="light"]`가 다크 블록의 semantic을 빠짐없이
 * 재정의하고, 값은 `:root` 라이트와 같다. 빠지면 다크 조상의 값이 새어 들어온다.
 */
function assertLightScope(css: string, label: string) {
  const root = semanticBlock(css, ":root");
  const light = semanticBlock(css, '[data-dds-theme="light"]');
  const dark = semanticBlock(css, '[data-dds-theme="dark"]');
  assert.equal(root.size, [semanticColors, shadow, gradient].flatMap(Object.keys).length, `${label}: :root 모드별 변수 개수`);
  assert.deepEqual([...light.keys()].sort(), [...dark.keys()].sort(), `${label}: 라이트·다크 키 불일치`);
  assert.deepEqual(light, root, `${label}: 라이트 스코프 값이 :root와 다름`);
  // 네이티브 컨트롤도 같은 스코프를 따른다. :root가 먼저 나오므로 순서까지 고정된다.
  assert.deepEqual(
    [...css.matchAll(/^  color-scheme: (\w+);$/gm)].map((m) => m[1]),
    ["light", "light", "dark"],
    `${label}: color-scheme`,
  );
}

// ── 0. 기본 tokens.css의 라이트 스코프
assertLightScope(tokensCss(palette), "tokens.css");

// intent 강도: 옅은 면은 완료가 오류·정보보다 진하지 않고, 다크 오류 글자는 본문색과 갈린다.
{
  const chroma = (token: string, mode: "light" | "dark") => palette[semanticColors[token]![mode]]!.c;
  const done = chroma("bg-positive-weak", "light");
  for (const intent of ["critical", "informative"])
    assert.ok(chroma(`bg-${intent}-weak`, "light") >= done * 0.9, `${intent} weak가 positive보다 흐리다`);
  for (const intent of ["critical", "informative"])
    assert.ok(chroma(`fg-${intent}`, "dark") >= 0.07, `다크 fg-${intent}가 무채색에 가깝다`);
}

// Tailwind 브릿지: semantic 색이 빠짐없이 같은 이름으로 나오고, 그림자·굵기 유틸이 있다.
{
  const bridge = tailwindCss();
  for (const line of [
    ...Object.keys(semanticColors).map((name) => `--color-${name}: var(--dds-color-${name});`),
    ...Object.keys(shadow).map((name) => `--shadow-${name}: var(--dds-shadow-${name});`),
    "--font-weight-regular: var(--dds-font-weight-regular);",
    "--font-weight-bold: var(--dds-font-weight-bold);",
  ])
    assert.ok(bridge.includes(line), `tailwind.css에 없음: ${line}`);
}

// ── 1. 임의 브랜드(보라)로 전량 생성 + 구조 확인
{
  const { css, brandHue } = createTheme({ brand: "#6A4FBB" });
  assert.ok(brandHue > 250 && brandHue < 320, `보라 hue 추출 실패: ${brandHue}`);

  const paletteCount = (css.match(/--dds-color-palette-/g) ?? []).length;
  assert.equal(paletteCount, Object.keys(palette).length, "palette 개수 불일치");

  const semanticCount = (css.match(/--dds-color-(?!palette-)/g) ?? []).length;
  // semantic은 :root·라이트 스코프·다크 세 번 나온다.
  assert.equal(semanticCount, Object.keys(semanticColors).length * 3, "semantic 개수 불일치");

  assertLightScope(css, "createTheme");
}

// ── 2. hex 경계: 축약형 허용, 쓰레기 문자열·무채색 거부, 빨강 경고
{
  assert.ok(createTheme({ brand: "#f60" }).css.length > 0, "#RGB 축약형이 거부됨");
  assert.throws(() => createTheme({ brand: "notacolor" }), /hex여야 한다/);
  // 회색·짙은 남색·거의 검정·거의 흰색 — hue만 쓰면 형광 파랑·보라·올리브가 된다.
  for (const brand of ["#808080", "#6b7280", "#0f172a", "#1a1a1b", "#FAFAF9", "#818080"])
    assert.throws(() => createTheme({ brand }), /무채색/, brand);
  // 저채도 실제 브랜드 색(짙은 남색·올리브)은 통과한다.
  for (const brand of ["#0a2540", "#1550A9", "#5b6b3a"]) assert.ok(createTheme({ brand }).css, brand);

  assert.deepEqual(warnings, [], "빨강이 아닌 브랜드에 경고함");
  createTheme({ brand: "#e11d48" });
  createTheme({ brand: "#FF0000" });
  assert.equal(warnings.length, 2, "빨강 브랜드 경고 없음");
  assert.match(warnings[0]!, /critical/);
}

// ── 3. hue 전수 스윕 — 검사에 걸리는 hue가 있으면 진단 메시지 형식을 검증하고,
//      전부 통과하면 그 사실 자체를 고정한다(회귀 시 이 단언이 알려준다).
{
  const failedHues: number[] = [];
  for (let hue = 0; hue < 360; hue += 1) {
    const rad = (hue * Math.PI) / 180;
    // hue만 실리면 되므로 채도 있는 중간 밝기 색을 합성해 hex로 넘긴다.
    const l = 0.6;
    const a = 0.12 * Math.cos(rad);
    const b = 0.12 * Math.sin(rad);
    const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const lin = [
      4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
      -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
      -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
    ].map((x) => Math.min(1, Math.max(0, x)));
    const hex = `#${lin
      .map((x) => {
        const srgb = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
        return Math.round(srgb * 255)
          .toString(16)
          .padStart(2, "0");
      })
      .join("")}`;
    try {
      createTheme({ brand: hex });
    } catch (error) {
      failedHues.push(hue);
      const message = error instanceof Error ? error.message : "";
      // 진단 계약: 실패 쌍·실측 대비·조정 방향이 반드시 담긴다.
      assert.ok(/on/.test(message) && /:1/.test(message), `진단에 쌍·대비 없음 (hue ${hue})`);
      assert.ok(message.includes("시도해라"), `진단에 조정 방향 없음 (hue ${hue})`);
    }
  }
  console.log(
    failedHues.length === 0
      ? "  createTheme: 360개 hue 전부 검사 통과"
      : `  createTheme: 실패 hue ${failedHues.length}개 (${failedHues.slice(0, 8).join(", ")}…) — 진단 형식 검증됨`,
  );
}

// ── 4. 밀도 블록: mobile 값이 있는 역할만 빠짐없이 재정의하고, :root에 없는 변수를 만들지 않는다.
//      createTheme 출력도 같은 블록을 가져야 tokens.css의 드롭인 교체가 된다.
{
  const vars = (css: string, selector: string) => {
    const start = css.indexOf(`${selector} {`);
    assert.ok(start >= 0, `${selector} 블록 없음`);
    const body = css.slice(start, css.indexOf("\n}", start));
    return [...body.matchAll(/(--dds-[\w-]+):/g)].map((m) => m[1]!);
  };
  const expected = roleEntries()
    .filter(([, , value]) => value.mobile !== undefined)
    .map(([group, id]) => `--dds-${group}-${id}`);
  for (const [label, css] of [
    ["tokens.css", tokensCss(palette)],
    ["createTheme", createTheme({ brand: "#6A4FBB" }).css],
  ] as const) {
    const root = new Set(vars(css, ":root"));
    const mobile = vars(css, '[data-dds-density="mobile"]');
    assert.deepEqual(mobile, expected, `${label}: mobile 밀도 블록이 역할 표와 다름`);
    for (const name of mobile) assert.ok(root.has(name), `${label}: ${name}이 :root에 없음`);
    // 터치 기기 폴백: touch-target과 입력 글자만, mobile 값으로, :root 뒤에.
    const coarse = css.indexOf("@media (pointer: coarse) {");
    assert.ok(coarse > css.indexOf(":root {"), `${label}: pointer: coarse 블록이 없거나 :root보다 앞`);
    const coarseBody = css.slice(coarse, css.indexOf("\n}", coarse));
    assert.deepEqual(
      [...coarseBody.matchAll(/(--dds-[\w-]+): ([^;]+);/g)].map((m) => `${m[1]}: ${m[2]}`),
      [
        `--dds-size-touch-target: ${roles.size["touch-target"].mobile}`,
        `--dds-font-size-field: ${roles["font-size"].field.mobile}`,
        `--dds-font-size-field-small: ${roles["font-size"]["field-small"].mobile}`,
        `--dds-line-height-field-small: ${roles["line-height"]["field-small"].mobile}`,
        `--dds-font-size-field-xsmall: ${roles["font-size"]["field-xsmall"].mobile}`,
        `--dds-line-height-field-xsmall: ${roles["line-height"]["field-xsmall"].mobile}`,
      ],
      `${label}: pointer: coarse 블록 내용이 다름`,
    );
  }
}

// ── 5. 스프링: 못 읽는 브라우저용 감속 곡선이 :root에 있고, linear()는 @supports 안에만 있다.
{
  const css = tokensCss(palette);
  const root = css.slice(css.indexOf(":root {"), css.indexOf("\n}"));
  assert.ok(root.includes("--dds-easing-spring: cubic-bezier("), ":root에 스프링 대체 곡선이 없음");
  assert.ok(!root.includes("linear("), ":root에 linear()가 새어 나옴");
  const supports = css.indexOf("@supports (transition-timing-function: linear(0, 1)) {");
  assert.ok(supports > 0 && css.indexOf("--dds-easing-spring: linear(") > supports, "@supports 스프링 블록 없음");
}

console.log("createTheme 셀프체크 통과");
