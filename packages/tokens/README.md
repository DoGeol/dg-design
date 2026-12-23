# @dg-design/tokens

Dogeol Design System(DDS)의 토큰 패키지. OKLCH 파생 팔레트에서 생성한 CSS 변수와 Tailwind v4 브릿지를 제공한다.

## 설치

```sh
pnpm add @dg-design/tokens
```

## 사용법

`tokens.css`는 자동 로드되지 않는다. 앱 진입점에서 직접 import한다 — 수동 로드가 설계 의도이며, 로드 순서 제어권을 소비 앱에 둔다.

```ts
import "@dg-design/tokens/tokens.css";
```
다크 모드는 `<html data-dds-theme="dark">`로 전환한다. 시스템 감지는 소비 앱 책임이다. 하위 요소에 `data-dds-theme="light"`/`"dark"`를 붙이면 그 영역만 모드가 바뀌고, 중첩되면 가장 가까운 조상을 따른다. 네이티브 컨트롤과 스크롤바도 같이 바뀐다(`color-scheme` 포함)([중첩 스코프](../../docs/customization.md#다크-모드와-중첩-스코프)).

모바일 밀도는 `<html data-dds-density="mobile">`로 전환한다. 역할 토큰(`--dds-space-*`·`--dds-size-*`·역할 radius 등)만 바뀌고 색·스케일은 그대로다. 루트에만 붙인다. 속성이 없어도 터치 기기에서는 조작 영역(44)과 입력 글자(16px)가 커진다([밀도](../../docs/customization.md#밀도)).

## Tailwind v4 브릿지

`tokens.css` 선로드 후 브릿지를 `@import`한다 (값을 복제하지 않고 변수만 재바인딩).

```css
@layer theme, base, dds, components, utilities;

@import "tailwindcss";
@import "@dg-design/tokens/tokens.css";
@import "@dg-design/tokens/tailwind.css";
```

맨 위 한 줄은 `@dg-design/react`를 같이 쓸 때 필요하다. 컴포넌트 CSS(`dds`)가 Tailwind의 리셋(`base`)은 이기고 유틸(`utilities`)에는 지게 한다([로드 순서](../../docs/customization.md#로드-순서)).

유틸 예시: `<div class="bg-bg-brand-solid">`, `gap-field-gap`, `rounded-field`, `duration-fast`, `z-overlay` (Tailwind 4.3.3에서 컴파일 확인), `shadow-overlay`, `font-regular`

`text-field`는 글자 크기만 바꾼다. 다른 `text-*`와 달리 줄 높이 짝이 없다. `spin`과 `r-full`은 내보내지 않는다. Tailwind 기본 `animate-spin`과 `rounded-full`이 같은 값이다.

## 토큰 문법

`--dds-{category}-{role}-{intent}-{emphasis}[-{state}]` (예: `--dds-color-bg-brand-solid-hover`). role마다 축이 달라 모든 조합이 존재하진 않는다.

`--dds-color-palette-*`는 **내부 구현이며 공개 API가 아니다.** 직접 참조하지 말 것.

## 공개 API (semver 대상)

| 공개 | 비공개 |
|------|--------|
| semantic 색 토큰 · dimension/radius/typography 스케일 · 역할 토큰 · `data-dds-theme` · `data-dds-density` · exports 경로 | `--dds-color-palette-*` |

## 커스터마이즈

브랜드 hex 하나로 전체 토큰 CSS를 새로 생성하는 `createTheme`(+ CLI, 회색에 가까운 색은 거부하고 빨강 계열은 경고한다), 토큰 오버라이드, `@layer` 규칙은 [docs/customization.md](../../docs/customization.md)에서 다룬다.
