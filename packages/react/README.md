# @dg-design/react

Dogeol Design System(DDS)의 React 컴포넌트 패키지.

> **코딩 에이전트용 사용 가이드 스킬**이 패키지에 들어 있다(`skill/dg-design/`). 연결 방법은 [AGENT-SETUP.md](./AGENT-SETUP.md) — 에이전트에게 "설치된 dg-design의 설정 가이드를 읽고 스킬을 구성해줘"라고 요청하면 된다.

## 설치

```sh
pnpm add @dg-design/react @dg-design/tokens
```

peer dependency: `react` / `react-dom` `^18 || ^19`

배포는 GitHub Actions에서 npm trusted publishing으로 이뤄지며, 각 버전에 provenance가 첨부된다.

컴포넌트 CSS는 side-effect import로 자동 로드되지만, 토큰 값(`--dds-*`)은 별도 패키지에 있다. 소비 앱이 진입점에서 `@dg-design/tokens/tokens.css`를 직접 로드해야 한다.

```ts
import "@dg-design/tokens/tokens.css";
```

글꼴은 앱이 정한다. 컴포넌트는 부모의 `font-family`를 물려받으므로 `body`에 지정한다. 비워 두면 브라우저 기본 글꼴(대개 명조)로 그려진다.

앱에 `* { margin: 0; padding: 0 }`나 `button { … }` 같은 전역 리셋이 있으면 **레이어 안에 넣는다**. 레이어 밖 규칙은 컴포넌트 CSS(`@layer dds`)를 항상 이겨서 여백·버튼 배경·테두리가 오류 없이 사라진다. 템플릿이 만든 전역 CSS(Next.js `globals.css`, Vite `index.css` 등)도 확인한다.

```css
/* 앱 진입점 CSS 맨 위 */
@layer reset, dds;

@layer reset {
  * { margin: 0; padding: 0; box-sizing: border-box; }
}
```

Tailwind v4를 같이 쓰면 대신 `@layer theme, base, dds, components, utilities;`를 맨 위에 둔다. `dds`가 `base`보다 앞이면 Tailwind의 리셋(preflight)이 컴포넌트를 이긴다. 이 CSS는 컴포넌트를 쓰는 파일보다 먼저 import한다(예: `main.tsx`의 첫 import). 나중에 읽히면 `dds`가 먼저 등록돼 순서가 뒤집힌다. 자세한 내용은 [로드 순서](https://github.com/DoGeol/dg-design/blob/main/docs/customization.md#로드-순서)에 있다.

### 모바일 밀도

화면 폭으로 자동 전환하지 않는다. 켜지 않으면 휴대폰에서도 입력 높이가 데스크톱 값(40px)이다. 터치 기기에서 저절로 바뀌는 것은 입력 글자(16px)와 일부 컨트롤의 조작 영역(44px)뿐이다. 모바일 화면이면 앱이 `<html>`에 `data-dds-density="mobile"`을 붙인다(입력 높이 56px, 버튼·목록·간격도 함께 바뀐다). 폭에 따라 바꾸려면:

```js
const mobile = matchMedia("(max-width: 767px)");
const applyDensity = () => {
  if (mobile.matches) document.documentElement.setAttribute("data-dds-density", "mobile");
  else document.documentElement.removeAttribute("data-dds-density");
};
applyDensity();
mobile.addEventListener("change", applyDensity);
```

- 하위 요소가 아니라 `<html>`에만 붙인다. Select 목록·Dialog 같은 오버레이는 `body`에 그려져 하위 요소의 밀도를 받지 못한다.
- SSR이면 이 코드를 `<head>`의 인라인 스크립트로 넣는다. 하이드레이션 뒤에 붙이면 데스크톱 치수가 먼저 보인다. React가 `<html>`을 그리면 속성이 서버 마크업과 달라지므로 `<html suppressHydrationWarning>`을 함께 준다.

## 사용

컴포넌트는 배럴(`@dg-design/react`)과 서브패스(`@dg-design/react/<컴포넌트>`) 두 방식으로 가져올 수 있다. 배럴에서 컴포넌트 하나만 가져올 때 쓰지 않는 컴포넌트의 CSS까지 번들에 실리는지는 번들러에 따라 다르다(예: Vite는 쓰는 것만, esbuild는 전부 싣는다). 서브패스는 번들러와 상관없이 그 컴포넌트가 쓰는 CSS만 실으므로 서브패스를 권장한다.

### Button

```tsx
import { Button } from "@dg-design/react/button";

<Button intent="brand" variant="solid" size="medium">확인</Button>
<Button intent="neutral" variant="weak" size="small">취소</Button>
<Button variant="ghost" disabled>비활성</Button>
```

- `intent`: `"brand" | "neutral" | "critical"` (기본 `"brand"`). `critical`은 삭제·탈퇴처럼 되돌릴 수 없는 실행에만 쓴다
- `variant`: `"solid" | "weak" | "outline" | "ghost"` (기본 `"solid"`)
- `size`: `"xsmall" | "small" | "medium" | "large"` (기본 `"medium"`)
- `iconOnly`: 아이콘만 있는 정사각 버튼. 접근 이름은 `aria-label`로 준다
- `disabled`: native `disabled` 속성

### Dialog

```tsx
import { Button } from "@dg-design/react/button";
import { Dialog } from "@dg-design/react/dialog";

<Dialog.Root>
  <Dialog.Trigger asChild>
    <Button>열기</Button>
  </Dialog.Trigger>
  <Dialog.Overlay />
  <Dialog.Content>
    <Dialog.Title>제목</Dialog.Title>
    <Dialog.Description>설명</Dialog.Description>
    <Dialog.Close asChild>
      <Button variant="weak" intent="neutral">닫기</Button>
    </Dialog.Close>
  </Dialog.Content>
</Dialog.Root>
```

### Select

```tsx
import { Select } from "@dg-design/react/select";

<Select.Root name="fruit" onValueChange={(value) => console.log(value)}>
  <Select.Trigger placeholder="과일을 고르세요" />
  <Select.Content>
    <Select.Option value="apple">Apple</Select.Option>
    <Select.Option value="banana">Banana</Select.Option>
  </Select.Content>
</Select.Root>
```

다른 컴포넌트도 `@dg-design/react/<kebab-case 이름>`(예: `./context-menu`, `./text-field`)으로 가져온다. 전체 목록은 패키지 `package.json`의 `exports`에 있고, 컴포넌트별 API와 예제는 `skill/dg-design/references/`에 있다.

배럴에서 한 번에 가져와도 된다:

```ts
import { Button, Dialog, Select } from "@dg-design/react";
```

## 번들러 요구사항

컴포넌트 CSS는 side-effect import(`import "./button.css"`)로 자동 로드된다. **`.css` import를 처리하는 번들러(Vite, webpack, Next.js 등)가 있어야 하며**, 없는 환경(Jest 기본 설정, 순수 Node 실행, `tsx` 스크립트 등)에서는 스타일이 빠지는 게 아니라 `ERR_UNKNOWN_FILE_EXTENSION`으로 **크래시한다**.

Jest에서는 `moduleNameMapper`로 CSS import를 빈 모듈로 돌리고, 이 패키지를 변환 대상에 넣는다. ESM으로만 배포하는데 Jest는 기본으로 `node_modules`를 변환하지 않아, 빼면 `Must use import to load ES Module`로 실패한다:

```js
// jest.config.js
module.exports = {
  moduleNameMapper: {
    "\\.css$": "<rootDir>/test/style-mock.js",
  },
  transformIgnorePatterns: ["/node_modules/(?!(.pnpm/)?@dg-design)"],
};
```

```js
// test/style-mock.js
module.exports = {};
```

## 스타일 오버라이드

`className` prop으로 오버라이드한다. 컴포넌트가 방출하는 CSS 클래스 이름(`.dds-button--variant_solid` 등)은 **공개 API가 아니며** 예고 없이 바뀔 수 있다 — 직접 참조하지 말 것.

`className`과 컴포넌트 CSS(`@layer dds`)가 실제로 어떤 순서로 이기는지, 토큰 오버라이드·`createTheme` 전체 브랜드 교체까지 포함한 계약 전체는 [docs/customization.md](../../docs/customization.md) 참고.
