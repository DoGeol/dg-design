# 커스터마이즈 계약

DDS를 프로젝트에 맞게 바꿀 때 무엇을 덮어써도 안전하고, 무엇이 예고 없이 바뀔 수 있는 내부 구현인지 정의한다. "계약"은 전자만 가리킨다 — semver가 지키는 표면.

## 로드 순서

| 순서 | 파일 | 필수 여부 |
|---|---|---|
| 1 | `@dg-design/tokens/tokens.css` (또는 `createTheme` 생성 CSS) | 필수 — 나머지 계층이 이 변수를 참조한다 |
| 2 | `@dg-design/tokens/tailwind.css` | Tailwind 쓸 때만 |
| 3 | 컴포넌트 CSS | 자동 — `@dg-design/react/*`를 import하면 side-effect로 따라온다. 소비 앱이 직접 로드할 필요 없음 |

Tailwind를 같이 쓴다면 앱 진입점 CSS 맨 위에서 레이어 순서를 직접 고정해 둔다(이유는 아래 "@layer dds 규칙" 절 참고):

```css
/* index.css — 다른 규칙보다 먼저 */
@layer theme, base, dds, components, utilities;

@import "tailwindcss";
@import "@dg-design/tokens/tokens.css";
@import "@dg-design/tokens/tailwind.css";
```

`dds`는 `base`와 `utilities` 사이에 둔다. `base`에는 Tailwind의 전역 리셋(preflight)이 있어서 `dds`가 그보다 앞이면 버튼 배경과 컴포넌트 여백이 지워지고, `utilities`보다 뒤면 유틸 클래스가 먹지 않는다.

Tailwind를 안 쓰면 `tokens.css`만 로드하면 된다. 단, 앱에 `* { margin: 0; padding: 0 }`나 `button { … }` 같은 전역 리셋이 있으면 **레이어 안에 넣는다**. 레이어 밖 규칙은 컴포넌트 CSS(`@layer dds`)를 항상 이겨서 여백·버튼 배경·테두리가 오류 없이 사라진다. 템플릿이 만든 전역 CSS(Next.js `globals.css`, Vite `index.css` 등)도 확인한다.

```css
/* 앱 진입점 CSS 맨 위 */
@layer reset, dds;

@layer reset {
  * { margin: 0; padding: 0; box-sizing: border-box; }
}
```

### 버전 짝

`@dg-design/react`는 `@dg-design/tokens`가 내는 CSS 변수를 전제로 컴포넌트를 만든다 — 신규 컴포넌트·신규 상태가 신규 토큰을 필요로 하면 react의 minor가 tokens의 minor를 끌고 올라간다. 구버전 `tokens.css` 위에 신버전 react를 얹으면 신규 변수가 정의되지 않아 그 변수를 쓰는 규칙만 조용히 무효화된다(에러 없음, 그냥 안 먹는다).

실제 사례(react 0.10.0 ↔ tokens 0.6.0): `Field` 설명문·그룹 라벨이 쓰는 `--dds-color-fg-neutral-weak`, 오버레이 `z-index`용 `--dds-z-overlay`·`--dds-z-toast`가 이 릴리스에서 같이 신설됐다. tokens를 0.5.x에 고정한 채 react만 0.10.0으로 올리면 오버레이가 다시 `z-index: auto`로 돌아가 소비 앱의 sticky 헤더 밑에 깔린다 — 정확히 0.6.0이 고친 버그가 재발한다. 두 패키지는 같이 올린다.

react 0.18.0부터 컴포넌트가 역할 토큰(tokens 0.9.0)을 읽는다. tokens 0.8.x 위에 react 0.18.0을 얹으면 입력 높이·반경, 메뉴·옵션 행, 탭, Sheet 여백 같은 치수가 정의되지 않아 브라우저 기본값으로 무너진다 — **react 0.18.0 이상은 tokens 0.9.0 이상과 함께 올린다.**

react 0.20.0의 List·PropertyField는 tokens 0.10.0의 목록·설정 행 역할(`--dds-size-list-row-*`·`--dds-space-list-*`·`--dds-size-setting-row-height`·`--dds-radius-setting-row`)을 읽는다 — **react 0.20.0 이상은 tokens 0.10.0 이상과 함께 올린다.**

react 0.23.0의 xsmall 입력(TextField·TextArea·Select·MultiSelect)은 tokens 0.11.0의 `field-xsmall` 역할(`--dds-size-field-xsmall-height`·`--dds-space-field-xsmall-inset`·`--dds-radius-field-xsmall`·`--dds-font-size-field-xsmall`·`--dds-line-height-field-xsmall`)을 읽는다 — **react 0.23.0 이상은 tokens 0.11.0 이상과 함께 올린다.**

react 0.32.0의 떠 있는 면(Select 목록 등)은 tokens 0.14.0의 `--dds-color-bg-layer-floating`을 읽는다. 이 변수가 없으면 패널 배경이 투명해진다 — **react 0.32.0 이상은 tokens 0.14.0 이상과 함께 올린다.** `createTheme` 결과를 파일로 저장해 쓰는 앱은 새 tokens로 다시 생성한다.

react 0.37.0의 새 모양은 tokens 0.15.0의 그림자(`--dds-shadow-inset`·`card`·`raised`·`raised-hover`), 면(`--dds-color-bg-raised`·`bg-layer-base`), 테두리(`--dds-color-stroke-raised`·`stroke-field-*`), 움직임(`--dds-duration-spring`·`--dds-easing-spring`·`glide`), `field-small` 역할을 읽는다. 이 변수가 없으면 입력과 외곽선 버튼의 배경이 투명해지고 창이 열리는 움직임이 멈춘다 — **react 0.37.0 이상은 tokens 0.15.0 이상과 함께 올리고 함께 내린다.** 저장해 둔 `createTheme` CSS는 다시 생성한다.

react 0.38.0의 입력과 버튼은 tokens 0.16.0의 `--dds-color-stroke-field`, `--dds-shadow-edge-*`, `--dds-gradient-*`, `--dds-space-hover-lift`를 읽는다. 이 변수가 없으면 입력의 테두리와 버튼의 그림자가 사라진다 — **react 0.38.0 이상은 tokens 0.16.0 이상과 함께 올린다.** 저장해 둔 `createTheme` CSS는 다시 생성한다. `--dds-color-stroke-field-top`·`-bottom`은 없어졌다. 이 둘을 덮어썼다면 `--dds-color-stroke-field` 하나로 바꾼다.

## 다크 모드와 중첩 스코프

`<html data-dds-theme="dark">`가 문서 전체를 다크로 바꾼다. 하위 요소에 `data-dds-theme="light"` 또는 `"dark"`를 붙이면 그 서브트리만 해당 모드가 된다 — 다크 안의 라이트, 라이트 안의 다크, 여러 겹 중첩 모두 **가장 가까운 조상의 값**을 따른다(tokens 0.8.0부터).

```html
<html data-dds-theme="dark">
  <main data-dds-theme="light"> <!-- 라이트로 고정한 영역 -->
    <aside data-dds-theme="dark">…</aside> <!-- 다시 다크 -->
  </main>
</html>
```

`tokens.css`는 `:root`(라이트 기본값) 외에 `[data-dds-theme="light"]`·`[data-dds-theme="dark"]` 두 블록이 semantic 색을 전부 재정의한다. palette·스케일은 모드 무관이라 스코프 블록에 없다. 세 블록은 `color-scheme`도 함께 정해서 네이티브 날짜 입력·스크롤바·자동완성 배경이 테마를 따른다(tokens 0.14.0부터). 앱이 `color-scheme`을 직접 정하려면 `tokens.css` 뒤에서 `@layer` 밖의 `:root`나 `[data-dds-theme="…"]` 규칙으로 적는다. `html { … }`은 명시도가 낮고 Tailwind `scheme-*` 유틸은 레이어 안이라 둘 다 진다.

Popover·Select·MultiSelect·DropdownMenu·ContextMenu·Tooltip·HoverCard와 DatePicker 팝오버는 `body`에 붙지만 트리거가 속한 구역의 테마를 따른다. Dialog·Sheet는 문서 테마를 따른다. 전체 화면 요소나 네이티브 `<dialog>` 안에서 연 오버레이는 `body` 대신 그 안에 붙지만 테마 규칙은 같다. 구역 테마가 필요하면 `Content`에 `data-dds-theme`를 직접 준다.

면은 네 단계다. 앱이 직접 만드는 면도 아래 짝을 쓴다. 그림자 값은 테마마다 달라서 중첩 스코프를 따라 바뀐다(tokens 0.15.0부터).

| 높이 | 배경 | 그림자 | 쓰는 곳 |
|---|---|---|---|
| 바닥 | `--dds-color-bg-layer-base` | 없음(파인 면은 `--dds-shadow-inset`) | 페이지, 읽기 전용 입력 |
| 평평 | `--dds-color-bg-layer-default` | `--dds-shadow-card` | 카드, 표 |
| 솟음 | `--dds-color-bg-raised` | `--dds-shadow-raised`, hover는 `raised-hover` | 버튼, 입력, 필터 칩 |
| 뜸 | `--dds-color-bg-layer-floating` | `--dds-shadow-overlay` | 창, 메뉴, 토스트, 앱이 만드는 팝업 |

경계는 그림자가 아니라 테두리 1px가 맡는다. 다크에서는 그림자가 거의 안 보이고 고대비 모드는 그림자를 지운다. 페이지 배경을 `bg-layer-default`로 두던 앱은 그대로 두어도 된다. 카드와 페이지가 같은 색이고 테두리와 그림자만 카드를 구분한다.

### 납작한 버튼

그림자와 광택 없이 색 면만 쓰는 화면은 그 구역에서 토큰을 끈다(tokens 0.16.0부터). 버튼마다 클래스를 붙이지 않아도 된다.

```css
.flat {
  --dds-shadow-raised: 0 0 transparent;
  --dds-shadow-raised-hover: 0 0 transparent;
  --dds-shadow-edge-solid: 0 0 transparent;
  --dds-shadow-edge-weak: 0 0 transparent;
  --dds-shadow-edge-outline: 0 0 transparent;
  --dds-gradient-solid: none;
  --dds-gradient-outline: none;
  --dds-space-hover-lift: 0px;
}
```

- **그림자 토큰을 끄는 값은 `none`이 아니라 `0 0 transparent`다.** 부품이 테두리와 그림자를 한 목록에 잇는데, 목록 안에 `none`이 있으면 선언 전체가 무효가 되어 outline 버튼과 필터 칩의 테두리까지 사라진다.
- `--dds-space-hover-lift`는 단위를 붙여 `0px`로 쓴다.
- 누르는 동안의 파인 그림자는 `--dds-shadow-inset`이다. 스위치 홈과 칸 고르기 바탕도 같은 값을 쓰므로 따로 적었다. 필요하면 같은 방법으로 끈다.
- `--dds-shadow-raised`는 입력, 칩, 스위치 노브도 함께 쓴다. 버튼만 바꾸려면 버튼을 감싼 요소에 적는다.
- `body`에 붙는 메뉴와 창에는 닿지 않는다. 거기까지 바꾸려면 `:root`에 적는다. 이때 `[data-dds-theme]`를 쓰는 앱은 그 셀렉터에도 같이 적는다.

스코프가 먹는 조건 둘:

- **값은 `--dds-color-*`로 직접 참조한다.** 앱 CSS에서 `:root`에 별칭(`--my-bg: var(--dds-color-bg-layer-default)`)을 정의하면 그 별칭은 루트에서 한 번 해석돼 하위 스코프를 따라가지 않는다. Tailwind 브릿지는 이 문제 때문에 `@theme inline`으로 방출한다 — 유틸 클래스가 `var(--dds-color-*)`를 직접 쓴다. 같은 이유로 Tailwind의 `--color-*` 변수를 `var()`로 직접 쓰면 루트 모드 값에 고정된다.
- **토큰을 손으로 오버라이드하면 스코프 셀렉터도 같이 적는다** — 아래 예시 ① 참고.

## 밀도

`<html data-dds-density="mobile">`이면 역할 토큰이 모바일 값으로 바뀐다(tokens 0.9.0부터). 속성이 없으면 데스크톱 값이다. 색·스케일은 밀도와 무관하다.

| 역할 토큰 | 데스크톱 | 모바일 |
|---|---|---|
| `--dds-space-page-inset` · `field-gap` · `group-gap` | 32 · 12 · 24 | 20 · 14 · 28 |
| `--dds-space-panel-inset` · `field-inset` · `sheet-inset` | 40 · 12 · 24 | 20 · 16 · 20 |
| `--dds-space-field-xsmall-inset` · `field-small-inset` | 8 · 10 | 16 · 16 |
| `--dds-space-select-panel-inset` · `menu-inset` · `tab-inset` · `tab-panel-gap` | 8 · 6 · 12 · 24 | 같음 |
| `--dds-space-list-inset` · `list-leading-gap` | 12 · 8 | 16 · 8 |
| `--dds-size-field-height` · `cta-height` | 40 · 48 | 44 · 52 |
| `--dds-size-field-xsmall-height` · `field-small-height` | 28 · 32 | 44 · 44 |
| `--dds-size-option-height` · `menu-item-height` · `chip-height` · `filter-chip-height` | 36 · 36 · 24 · 28 | 48 · 48 · 32 · 32 |
| `--dds-size-list-row-1` · `list-row-2` · `setting-row-height` | 48 · 56 · 48 | 56 · 64 · 56 |
| `--dds-size-touch-target` | 24 | 44 |
| `--dds-size-mark` · `tab-height` · `table-row` | 18 · 40 · 44 | 같음 |
| `--dds-radius-field` · `button` | 10 · 10 | 12 · 12 |
| `--dds-radius-field-xsmall` / `--dds-font-size-field-xsmall` / `--dds-line-height-field-xsmall` | 8 / 12 / 16 | 12 / 16 / 24 |
| `--dds-radius-field-small` / `--dds-font-size-field-small` / `--dds-line-height-field-small` | 8 / 13 / 18 | 12 / 16 / 24 |
| `--dds-radius-select-panel` · `option` · `menu` · `menu-item` · `chip` · `sheet` · `setting-row` | 16 · 8 · 14 · 8 · 9999 · 0 · 14 | 같음 |
| `--dds-font-size-field` · `body` / `--dds-line-height-body` | 14 · 14 / 19 | 16 · 16 / 24 |

값은 px 환산이다(글자는 rem으로 방출). 출처는 [flex 적용 방향](decisions/2026-10-09-flex-adoption-direction.md) 치수표이고, 반경과 작은 크기는 [새 디자인](decisions/2026-12-28-new-look.md)에서, 모바일 입력은 [화면 검토](decisions/2026-12-30-screen-review.md)에서 바꿨다. `page-inset`·`field-gap`·`group-gap`·`table-row`는 앱 레이아웃용이다(컴포넌트가 읽지 않는다). `panel-inset`은 Dialog 작업형 부품(Toolbar·Body·Footer)이 읽는다. 화면 폭 35rem 이하에서는 밀도와 상관없이 20px를 넘지 않는다. 나머지는 컴포넌트가 읽는다(`--dds-font-size-body`는 List와 TableOfContents의 글자다) — 밀도를 바꾸면 입력·버튼·옵션·메뉴·Sheet·목록·속성 행·조작 영역이 함께 바뀐다.

- **루트에만 붙인다.** 테마와 달리 하위 요소 중첩을 지원하지 않는다 — Dialog·Popover 같은 포털은 `body`에 붙어 하위 스코프를 벗어나므로, 화면 일부만 모바일로 두면 그 안에서 연 오버레이가 데스크톱 값으로 열린다.
- **속성이 없어도 터치 기기(`pointer: coarse`)에서는 여섯 값이 모바일 값이 된다**: `--dds-size-touch-target`(44), `--dds-font-size-field`·`field-small`·`field-xsmall`(16), `--dds-line-height-field-small`·`field-xsmall`(24). iOS는 16px 미만 입력에 초점이 가면 화면을 확대하기 때문이다. 입력 높이는 데스크톱 값 그대로다.
- 언제 모바일로 둘지(뷰포트 폭, 기기, 사용자 설정)는 소비 앱이 정한다.
- 역할 토큰을 `:root`에서 오버라이드하면 그 값이 밀도와 상관없이 쓰인다(tokens.css보다 나중에 로드되면 같은 명시도의 밀도 블록을 이긴다). 밀도마다 다르게 두려면 `:root:not([data-dds-density="mobile"])`과 `[data-dds-density="mobile"]`에 나눠 적는다.

## 공개 표면

| 표면 | 무엇을 보장하나 |
|---|---|
| semantic 색 토큰 (`--dds-color-*`) | 이름이 안정적이다. `tokens.css` 로드 뒤 재정의하면 반영된다 |
| 역할 토큰 (`--dds-space-*`·`--dds-size-*`·위 "밀도" 표의 radius·글자) | 이름이 안정적이다. 값은 밀도별로 바뀌고, 디자인 결정에 따라 minor에서 바뀔 수 있다 |
| `data-dds-theme` · `data-dds-density` | 속성 이름과 값(`light`·`dark`, `mobile`) |
| `data-dds-inert-exempt` | `body` 직속 노드에 달면 Dialog·Sheet가 열려도 그 노드를 `inert`로 만들지 않는다. 채팅 위젯이나 앱의 알림처럼 모달 위에서도 눌려야 하는 것에만 쓴다 |
| `className` | 각 컴포넌트가 `clsx`로 자기 클래스 뒤에 이어붙인다(대체가 아니라 추가) |
| `@layer dds` | 레이어 밖(어떤 `@layer`에도 안 든) 소비자 CSS는 항상 이긴다 — 아래 참고 |
| 서브패스 import (`@dg-design/react/<kebab-case>`) | 배럴(`@dg-design/react`)과 별개로 안정 — 트리셰이킹용 |
| `createTheme` | `packages/tokens`의 함수. 브랜드 hex 하나로 전체 CSS를 새로 만든다 |

### className

컴포넌트는 `className` prop을 받아 `clsx(내부 클래스, className)`으로 병합한다(예: `packages/react/src/button/Button.tsx`). 소비자 클래스가 뒤에 오지만, 승패는 이 순서가 아니라 아래 "@layer" 규칙이 정한다. 예외는 `useToast()`로 띄우는 알림이다. 소비자가 렌더하는 엘리먼트가 없어 `className`을 받을 자리가 없다. 정적으로 그리는 `ToastView`는 `className`을 받는다.

### @layer dds 규칙

컴포넌트 CSS는 전부 `@layer dds { ... }` 안에 있다(`packages/react/src/*/*.css`). CSS Cascade Layers 규격상 **어떤 `@layer`에도 안 든 규칙은 특정도·선언 순서와 무관하게 레이어 안 규칙을 항상 이긴다.** 그래서 소비자가 자기 CSS를 평범하게(레이어 없이) 쓰면 `.dds-*`를 특정도 계산이나 `!important` 없이 덮어쓸 수 있다.

단, **Tailwind 유틸리티는 이 "레이어 밖"에 속하지 않는다.** Tailwind v4는 `@import "tailwindcss"`가 스스로 `@layer theme, base, components, utilities;`를 선언하고 생성한 유틸리티 클래스를 `@layer utilities` 안에 채운다(`npx @tailwindcss/cli`로 직접 컴파일해 확인한 사실이고, `rounded-full` 같은 유틸리티도 예외 없이 그 안에 있다). 즉 `className="rounded-full"`은 `utilities` 레이어와 `dds` 레이어의 대결이고, 이름 있는 두 레이어 사이의 승패는 **어느 이름이 문서 전체에서 더 나중에 처음 언급되는지**로 정해진다 — 실제 규칙 내용이 어디 있는지가 아니라 이름이 처음 등장한 순서다.

앱 진입점 CSS(Tailwind import 포함)는 보통 컴포넌트 CSS(자바스크립트 side-effect import로 트리 깊숙이서 나중에 실려오는)보다 먼저 로드된다. 아무 조치 없이 두면 `dds`라는 이름이 `utilities`보다 나중에 처음 언급되고, 그러면 **`dds`가 이겨서 Tailwind 유틸리티가 아무 시각적 효과 없이 조용히 무시된다** — 클래스는 붙는데 아무 일도 안 일어나는, 기대와 정반대인 결과다.

고쳐 쓰기는 한 줄이다. 레이어 이름의 순서를 앱 진입점 맨 위에서 내용 없이 미리 선언해 둔다(위 "로드 순서"의 예시에 이미 들어 있다):

```css
@layer theme, base, dds, components, utilities;
```

빈 선언이라도 그 순서를 그 자리에서 고정한다 — 이후 각 레이어의 실제 규칙이 언제 어디서(컴포넌트 CSS든 Tailwind든) 채워지든 순서는 바뀌지 않는다. 이 한 줄이 없으면 결과가 번들러의 import 순서에 좌우된다. 단, 이 CSS가 컴포넌트를 쓰는 파일보다 **먼저** import돼야 한다(예: `main.tsx`의 첫 import). 컴포넌트가 먼저 읽히면 `dds`가 그 자리에서 등록돼 순서가 뒤집힌다.

자리도 정해져 있다. preflight는 `base` 레이어에서 `*`의 여백·테두리와 `button`의 배경·반경을 지우므로 `dds`는 **`base`보다 뒤**여야 하고, 유틸리티가 이기려면 **`utilities`보다 앞**이어야 한다. 예전 문서가 권한 `@layer dds, theme, base, components, utilities;`는 preflight가 컴포넌트를 이겨 solid 버튼 배경이 투명해지고 Dialog 여백이 0이 된다(Tailwind 4.3.5로 컴파일해 확인). 이 순서를 쓰고 있으면 위 한 줄로 바꾼다.

### createTheme

```ts
import { createTheme } from "@dg-design/tokens";

const { css, brandHue } = createTheme({ brand: "#6D28D9" }); // css: tokens.css 교체본, brandHue: 추출한 hue
```

hex에서 OKLCH hue만 뽑아 쓴다 — lightness·chroma는 스텝마다 DDS 규칙(gamut 상한 × 스텝별 채도 비율)으로 다시 계산되므로 **입력한 색이 그대로 램프에 박히지 않는다.** 그 대신 어떤 hue를 넣어도 기본 팔레트와 같은 대비·gamut 보증을 받는다. 검사를 통과하지 못하면 파일을 쓰지 않고 실패한 쌍·실측 대비·조정 방향을 담아 에러를 던진다(자동 보정 없음 — "통과했다면 정말 통과한 것"이 이 함수의 보증이다).

CLI는 이 함수의 얇은 래퍼다:

```sh
npx @dg-design/tokens --brand "#6D28D9" -o dds-tokens.css
```

실패 시 exit 1 + 진단 stderr. 함수·CLI 모두 의존성 0.

> 유채색이면 어떤 hue든 통과한다(360개 전수 스윕이 빌드마다 이를 고정한다). 무채색에 가까운 hex(OKLCH 채도 0.05 미만 — `#6b7280` 같은 회색, `#0f172a` 같은 짙은 남색, 거의 검정·흰색)는 에러로 거부된다. hue만 쓰므로 그대로 두면 회색 브랜드가 형광 파랑이 된다. 이런 브랜드는 함께 쓰는 강조색을 넣거나 기본 `tokens.css`에서 토큰을 직접 덮어쓴다(아래 예시 ①). 배경 결정은 [스펙](specs/archive/2026-08-19-theme-generator.md)과 [구현 결정 기록](decisions/2026-08-19-theme-generator-implementation.md) 참조.

## 비공개 표면

호환 보장이 없다 — 버전 사이에 예고 없이 바뀔 수 있다.

| 표면 | 예 |
|---|---|
| `.dds-*` 클래스명 | `.dds-button--variant_solid` |
| 컴포넌트 로컬 CSS 변수 | `--dds-button-solid-bg` |
| palette 스텝 | `--dds-color-palette-brand-700` |

semantic 토큰끼리도 서로 `var()`로 참조하지 않는다는 점을 함께 기억해 둔다 — `tokens.css`는 각 semantic 변수를 생성 시점에 palette를 조회해 나온 값 그대로(리터럴 hex/rgb) 박아 넣는다. 예를 들어 `bg-brand-solid`와 `stroke-focus-ring`은 지금은 같은 palette 스텝(`brand-700`/`brand-400`)에서 나와 값이 같지만, CSS 상으로는 완전히 독립된 두 변수다 — `--dds-color-bg-brand-solid`만 오버라이드해도 `--dds-color-stroke-focus-ring`은 안 바뀐다. 여러 semantic 토큰을 한 palette 스텝에 맞춰 같이 바꾸고 싶다면 그 토큰들을 각각 나열해야 한다(아래 예시 ①).

## 브랜드 hue 지원 범위

`createTheme`은 brand·gray hue만 바꾼다(intent 4종·radius·spacing·타이포·모션은 고정). 그리고 **고채도 노랑 계열(대략 hue 60~100°, `#FFD400`급)은 지원 대상이 아니다** — DDS의 warning intent가 이미 겪은 문제와 같다: 어두운 스텝의 OKLCH lightness를 낮추면 노랑은 다른 hue보다 훨씬 빨리 갈색·올리브로 보인다. 예를 들어 `#FFD400`을 brand로 넣으면 `brand-700`이 `#645416`(짙은 올리브)로 나온다 — 노란 브랜드가 아니라 갈색 브랜드다.

DDS 자신도 이 문제를 warning에서만 반전 규칙(밝은 스텝을 solid로 쓰고 글자를 어둡게)으로 풀었다. `createTheme`은 brand에 이 반전을 적용하지 않는다 — hue마다 다른 매핑 규칙을 얹으면 테마 축이 하나 늘어나기 때문이다(스펙이 명시적으로 범위 밖으로 둔 결정). 대비·gamut 검사는 수치만 보고 "노랑처럼 보이는가"는 판단하지 않으므로, 이 갈색화는 검사 통과 여부와 무관하게 일어날 수 있다 — 노랑 계열 hue를 넣은 결과가 갈색·올리브에 가깝다면 검사를 통과했더라도 의도한 지원 범위 밖으로 받아들이고 hue를 조정하라.

**빨강 계열(대략 hue 10~40°, `#E11D48`·`#FF0000`급)은 critical과 겹친다.** critical hue(25°)는 고정이라, 이 범위의 브랜드를 넣으면 주 버튼과 삭제 버튼, 포커스 테두리와 오류 테두리가 거의 같은 색이 된다. 대비 검사는 통과하므로 에러 없이 생성되고 콘솔 경고만 나온다. 이런 브랜드에서는 파괴적 동작을 색으로 구분하지 말고 버튼 문구("삭제")와 확인 Dialog로 구분하고, 오류에는 `Field.ErrorMessage` 문구를 반드시 함께 쓴다.

## 예시 3종

### ① 토큰 몇 개만 오버라이드

```css
/* my-theme.css — tokens.css보다 나중에 로드 */
:root,
[data-dds-theme="light"] {
  --dds-color-bg-brand-solid: #7c3aed;
  --dds-color-bg-brand-solid-hover: #6d28d9;
  --dds-color-bg-brand-solid-pressed: #5b21b6;
  --dds-color-fg-brand: #6d28d9;
}

[data-dds-theme="dark"] {
  --dds-color-bg-brand-solid: #a78bfa;
  --dds-color-bg-brand-solid-hover: #c4b5fd;
  --dds-color-bg-brand-solid-pressed: #ddd6fe;
  --dds-color-fg-brand: #c4b5fd;
}
```

```ts
// 앱 진입점
import "@dg-design/tokens/tokens.css";
import "./my-theme.css"; // tokens.css 다음
```

`var(--dds-color-bg-brand-solid)`를 참조하는 컴포넌트(Button의 `intent="brand" variant="solid"` 등)가 즉시 새 색을 쓴다. 라이트 값을 `:root`에만 넣으면 다크 조상 아래의 `[data-dds-theme="light"]` 영역에서는 `tokens.css`의 라이트 스코프 블록 값이 이긴다(같은 명시도, 요소 자신에 선언) — 중첩 스코프를 쓰면 위처럼 두 셀렉터를 함께 적는다. 주의 둘 더: 이 값은 손으로 넣은 것이라 `pnpm generate`의 대비 검사를 거치지 않는다 — WCAG 확인은 소비자 책임이다. 그리고 위 "비공개 표면"에서 설명했듯 semantic 토큰은 서로 연결돼 있지 않으므로, 포커스 링(`stroke-focus-ring`)처럼 같은 계열로 보이는 다른 토큰까지 바꾸려면 그것도 목록에 따로 추가해야 한다.

### ② Tailwind 유틸로 개별 인스턴스 커스텀

위 "로드 순서"에서 이미 `@layer theme, base, dds, components, utilities;`를 진입점에 넣었다면:

```tsx
import { Button } from "@dg-design/react/button";

<Button className="rounded-full">전체 반경</Button>
```

렌더된 클래스는 `dds-button dds-button--intent_brand dds-button--variant_solid dds-button--size_medium rounded-full`(clsx 병합, 대체 아님 — 실제 `cva` 설정으로 재현해 확인한 순서다). `border-radius`는 `.dds-button--size_medium`과 `.rounded-full`이 둘 다 정의하지만, 레이어 순서를 고정해 뒀으므로 `rounded-full`이 이긴다. 그 한 줄이 없으면 대부분의 번들러 구성에서 반대로 `.dds-button--size_medium`이 이겨, 클래스는 붙어도 시각적으로 아무 일도 안 일어난다(실제 Vite 프로덕션 빌드로 두 경우 다 재현해 컴퓨티드 스타일까지 확인했다).

### ③ createTheme으로 전체 브랜드 교체

```js
// scripts/build-theme.mjs — 빌드 전 1회 실행
import { writeFileSync } from "node:fs";
import { createTheme } from "@dg-design/tokens";

writeFileSync("src/styles/dds-tokens.css", createTheme({ brand: "#6D28D9" }).css);
```

```diff
  // 앱 진입점
- import "@dg-design/tokens/tokens.css";
+ import "./styles/dds-tokens.css";
  import "@dg-design/tokens/tailwind.css"; // 그대로 — 브릿지는 var() 참조뿐이라 브랜드 무관
```

생성 CSS는 기존 `tokens.css`와 같은 `:root` + `[data-dds-theme="light"]` + `[data-dds-theme="dark"]` + `[data-dds-density="mobile"]` 구조(중첩 스코프·밀도 포함)라 드롭인 교체다 — 둘 중 하나만 로드한다.
