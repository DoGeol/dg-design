# 저장소 배선 조사 — `@dg-design/sheet`

- 조사일: 2026-12-25 · 기준: `main` `8bc36aa` (react 0.36.0 · tokens 0.14.0)
- 스펙: `docs/specs/2026-12-24-web-sheet.md`
- 범위: 조사만. 레포 파일은 고치지 않았다. 시험 코드는 모두 `/tmp/claude-501/dds-review/sheet/wiring/` 안에 있다.
- 표기: **[측정]** 은 이 컴퓨터에서 직접 돌려 본 것, **[코드]** 는 레포·node_modules 소스를 읽어 확인한 것, **[추정]** 은 재현하지 못한 것이다.
- 사용자 요청("DDS 부품 제외")은 스펙에 이미 반영돼 있다. 아래 배선은 `@dg-design/react`·`@dg-design/tokens` 의존 없이 짰다.

## 0. 결론

1. 1차는 **빌드 없이 `src`를 그대로 내보내는 패키지**(S안)를 권한다. 새 파일이 줄고, Storybook typecheck가 dist를 기다리지 않고, Web Worker가 소비 앱의 Vite에서 그대로 돈다. lib 빌드(D안)는 npm 배포를 정할 때 더한다. 스펙은 lib 빌드를 요구하지 않는다(“방식만 참고”). 저장소의 dist 관습과 다르므로 사용자 결정이 필요하다.
2. 시험은 **코어 = node 환경, 화면 = jsdom 환경**으로 나눠야 한다. jsdom에서는 `Blob.stream`이 없고 `new Response(blob)`이 13바이트로 조용히 깨진다.
3. CI는 `ci.yml`의 Test 단계 한 곳만 바뀐다. 지금은 새 패키지의 시험이 CI에서 돌지 않는다.
4. changesets는 건드리지 않는다. `private: true`면 버전·CHANGELOG·태그·배포 모두 건너뛴다. `ignore`에 넣을 필요가 없다. 대신 **sheet 이름을 적은 changeset을 쓰면 안 된다**(배포 워크플로가 멈춘다).
5. 시각 회귀는 스토리 파일 하나, `title` 하나, id에 `matrix`가 든 정적 스토리 하나로 두면 기준이 PNG 2장 + TXT 2장만 는다.
6. 이름 충돌: `Sheet`는 이미 DDS 부품이다. 스토리 `title`과 VR 스펙 파일 이름에 `Sheet`·`sheet-functional`을 쓰면 겹친다.

## 1. 패키지 뼈대

### 1.1 두 안 비교

| | S안: `src` 내보내기(권고) | D안: Vite lib 빌드(react 방식) |
| --- | --- | --- |
| 새 파일 | `package.json`·`tsconfig.json`·`vitest.config.ts` | 왼쪽 + `vite.config.ts`, 개발 의존성 `vite-plugin-dts` |
| Storybook typecheck | dist 없이 통과 **[측정]** | dist 없으면 TS2307 **[측정]**. build 뒤에만 통과 |
| Storybook에서 고친 것 보기 | 바로 반영(HMR) **[추정]** | 패키지를 다시 빌드해야 보인다 **[코드]** (Storybook은 dist를 읽는다) |
| Web Worker | 소비 앱 Vite가 묶는다. Chromium·WebKit에서 동작 **[측정]** | 기본 설정이면 `/assets/…` 404로 실패 **[측정]**. `base: "./"`면 동작 **[측정]** |
| Node에서 코어만 import | 안 된다(확장자 없는 `.ts`) **[추정]** | 된다 **[측정]** |
| 루트 `pnpm build` | build 스크립트가 없어 건너뛴다 **[측정, 모의 워크스페이스]** | 포함된다. 실패하면 release도 막힌다 **[코드]** |
| 나중에 배포할 때 | `vite.config.ts` 하나와 `exports` 바꾸기 | 그대로 |

S안의 근거가 된 측정: 소비 앱(`app/`)을 exports=src로 Vite 8.4.2 빌드 → worker 파일이 `assets/parse.worker-*.js`로 나오고 Chromium·WebKit에서 `result=ok`. exports=dist(기본 base)로 빌드 → `404=["/assets/parse.worker-Ctao_N0S.js"]`, `worker 실패`.

S안에서 재지 못한 것: Storybook 빌더(10.6) 자체로는 돌려 보지 않았다(레포에서 빌드 금지). 순수 Vite 8.4.2로만 쟀다.

### 1.2 `packages/react/vite.config.ts`의 요소별 필요 여부 (D안을 고를 때)

| 요소 | 필요 | 근거 |
| --- | --- | --- |
| `lib.entry` 여러 개 + `preserveModules` | 필요 | `src/index.ts`·`src/core/index.ts` 두 진입점. 코어 그래프에 react가 없다 **[측정]** |
| `.css` external + CSS 복사 플러그인 | 필요 | `dist/view/SheetGrid.js`에 `import "./sheet.css"`가 남고 파일이 복사된다 **[측정]** |
| external 목록 | `react`, `react/*`만 | dependencies가 없다 |
| `vite-plugin-dts` | 필요 | Storybook typecheck가 dist의 d.ts를 읽는다 |
| `addImportExtensions`(d.ts 확장자) | 비공개인 동안 불필요 | 없으면 d.ts가 `'./view/SheetGrid'` 꼴 **[측정]**. Storybook은 `moduleResolution: bundler`라 풀린다. nodenext 소비자가 생길 때 필요 |
| `@vitejs/plugin-react` | 불필요 | 플러그인 없이 빌드·vitest 모두 `react/jsx-runtime`으로 변환된다 **[측정]** |
| `assertExternalImports` | 불필요 | 묶일 dependencies가 없다 |
| `renderBanner`('use client') | 그대로 쓰면 안 된다 | index가 아닌 모든 모듈에 붙어 코어까지 클라이언트 모듈이 된다 **[코드]**. 필요하면 화면 소스 첫 줄에 직접 쓴다 — dist에 남는다 **[측정]** (rolldown이 `MODULE_LEVEL_DIRECTIVE` 경고를 낸다) |
| `base: "./"` | worker를 쓰면 필요 | 1.1 표 |

측정에 쓴 D안 설정: `/tmp/claude-501/dds-review/sheet/wiring/pkg/vite.config.ts`. 뼈대 빌드 0.68초.

### 1.3 권고 파일 내용 (S안, 임시 폴더에서 typecheck·test 통과 **[측정]**)

`packages/sheet/package.json`

```json
{
  "name": "@dg-design/sheet",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "sideEffects": ["*.css"],
  "exports": {
    ".": "./src/index.ts",
    "./core": "./src/core/index.ts",
    "./package.json": "./package.json"
  },
  "scripts": {
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  },
  "peerDependencies": { "react": "^18 || ^19" },
  "devDependencies": {
    "@testing-library/react": "16.3.3",
    "@testing-library/user-event": "14.6.14",
    "@types/react": "catalog:",
    "@types/react-dom": "catalog:",
    "jsdom": "30.1.3",
    "react": "catalog:",
    "react-dom": "catalog:",
    "typescript": "catalog:",
    "vite": "catalog:",
    "vitest": "4.1.12"
  }
}
```

- 버전 지정은 `packages/react/package.json`과 글자까지 같게 둔다. lockfile에 새 패키지가 들어오지 않아 `minimumReleaseAge`에 걸리지 않는다 **[추정]** (install을 돌리지 않았다).
- `react-dom`은 testing-library용 개발 의존성이다. 화면 코드가 `react-dom`을 import하면 스펙의 “런타임 의존성은 react뿐”과 어긋난다.
- `version`은 다른 비공개 앱처럼 `0.0.0`.
- 진입점은 둘이다. `.`은 React 화면, `./core`는 문서 모델·명령·xlsx 읽기쓰기(React 없음). xlsx를 따로 `./xlsx`로 빼는 것은 필요해질 때 한다.

`packages/sheet/tsconfig.json`

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": { "jsx": "react-jsx", "noEmit": true },
  "include": ["src"]
}
```

`packages/sheet/vitest.config.ts`

```ts
import { defineConfig } from "vitest/config";

// 코어는 node(Blob.stream·Response가 온전하다), 화면은 jsdom.
export default defineConfig({
  test: {
    projects: [
      { extends: true, test: { name: "core", environment: "node", include: ["src/{core,xlsx}/**/*.test.ts"] } },
      { extends: true, test: { name: "view", environment: "jsdom", include: ["src/view/**/*.test.tsx"], setupFiles: ["./src/view/test-setup.ts"] } },
    ],
  },
});
```

- `src/css.d.ts`(`declare module "*.css";`)가 있어야 한다. 없으면 `TS2882` **[측정]**.
- “React 없는 진입점”을 지키는 가드: `src/core/boundary.test.ts` 10줄. `import.meta.glob`으로 `core`·`xlsx` 소스를 읽어 `react`·`view/` import를 찾는다. 일부러 새게 하면 실패한다 **[측정]**. 파일 첫 줄에 `/// <reference types="vite/client" />`가 없으면 `TS2339 Property 'glob'` **[측정]**.

## 2. 시험 환경 (vitest 4.1.12 · jsdom 30.1.3)

### 2.1 환경별 능력 **[측정]**

| 능력 | node 환경 (Node 24.22.1) | node 환경 (Node 22.22.0 = CI) | jsdom 환경 |
| --- | --- | --- | --- |
| `DecompressionStream`·`CompressionStream("deflate-raw")` 왕복 | 됨 (76000 → 286바이트 → 같음) | 됨 | 됨 |
| `Blob.stream()` · `File.stream()` | 됨 | 됨 | **없음** (`stream is not a function`) |
| `File.arrayBuffer()` · `File.slice(-22).arrayBuffer()` | 됨 | 됨 | 됨 |
| `new Response(blob).arrayBuffer()` | 76000바이트 | 76000바이트 | **13바이트**(`"[object Blob]"`, 오류 없음) |
| `TextDecoderStream` (한글이 조각 경계에 걸림) | 됨 | 됨 | 됨 |
| `new TextEncoder().encode("a") instanceof Uint8Array` | true | true | **false** |
| `FileReader` | 없음 | 없음 | 됨 |
| `DOMParser` | 없음 | 없음 | 있음 |
| `Worker` | 없음 | 없음 | 없음 |
| `ClipboardEvent` · `DataTransfer` · `ClipboardItem` | 없음 | 없음 | 없음 (user-event가 대신 만든다) |
| `ResizeObserver` · `requestIdleCallback` · `scheduler` | 없음 | 없음 | 없음 |
| `node:zlib`의 `crc32` | 있음 | 있음 | — |
| `Promise.try` · `RegExp.escape` | 있음 | **없음** | — |

결론: 코어(zip·xlsx·문서 모델) 시험은 node 환경에서 돌린다. jsdom에서 돌리면 조용히 틀린 값이 나온다. 화면 시험에서 문서가 필요하면 `File`을 거치지 말고 코어 함수로 메모리에서 만든다.

환경을 나누는 방법은 둘 다 된다 **[측정]**: 파일 첫 줄 `// @vitest-environment jsdom`, 또는 `projects`. 화면 setup(`cleanup`, `ResizeObserver` 대역)을 화면에만 걸 수 있어 `projects`를 권한다.

### 2.2 클립보드 **[측정]**

| 동작 | 결과 |
| --- | --- |
| `user.paste("1\t2\n3\t4")` | `paste` 이벤트, `text/plain`만 온다 |
| `user.copy()` — DOM 글자 선택이 없을 때 | **이벤트가 나지 않는다**(반환값 `undefined`). 표의 셀 선택은 DOM 선택이 아니다 |
| `user.copy()` — DOM 선택이 있을 때 | 이벤트가 나고, 핸들러의 `setData("text/plain"·"text/html")`가 반환된 `DataTransfer`에 담긴다 |
| `user.paste(위의 DataTransfer)` | `text/plain`·`text/html` 둘 다 온다. 패키지 안 복사(서식 포함) 시험에 쓴다 |
| 핸들러가 `preventDefault` 한 뒤 `navigator.clipboard.readText()` | 빈 글자. 대역 클립보드에 쓰이지 않는다 |
| `user.keyboard("{Control>}c{/Control}")`·`…v…` | `copy`·`paste` 이벤트가 나지 않는다 |

실제 브라우저에서는 선택이 없어도 `copy` 이벤트가 난다 **[추정]**. 그래서 표가 숨은 입력 칸에 선택을 두는 구조면 jsdom에서도 `user.copy()`가 돈다. 그렇지 않으면 시험에서 `getSelection().selectAllChildren(...)`을 먼저 부르거나, 이벤트 배선은 Playwright 기능 시험으로 넘긴다.

### 2.3 jsdom에서 못 재는 것 **[측정]**

`clientHeight`·`scrollHeight` = 0, `getBoundingClientRect()` 전부 0, `scrollTo`·`scrollIntoView`·`setPointerCapture`·`elementFromPoint` 없음, user-event 한글 입력의 `isComposing`은 false. 가상 스크롤, 끌어서 선택, 머리글 경계 끌기, 터치, 한글 조합, worker, 큰 파일 속도는 `apps/visual-regression/tests`의 Playwright 기능 시험으로 잰다. 가상 스크롤 계산은 높이를 인자로 받는 순수 함수로 빼면 node에서 시험할 수 있다(`use-virtual-viewport.ts`의 `visibleRange`가 그 꼴이다 **[코드]**).

### 2.4 타입 함정 (TypeScript 6.0.3, 레포 base 설정) **[측정]**

- `new Blob([data])`에서 `data: Uint8Array`면 `TS2322`(`Uint8Array<ArrayBufferLike>`는 `BlobPart`가 아니다). 바이트 타입을 `Uint8Array<ArrayBuffer>`로 통일하면 통과.
- `ReadableStream<Uint8Array>`를 `pipeThrough(new TextDecoderStream())`에 넘기면 `TS2345`. 같은 해법.
- `for await (const chunk of stream)`, `DecompressionStream("deflate-raw")`, `ClipboardItem`은 base `lib`로 통과.
- 시험에서 `node:fs`·`node:zlib`을 쓰면 `TS2591`. `@types/node`(tokens와 같은 `^22.20.7`)와 `"types": ["node"]`가 있어야 한다. 스펙이 2026-12-25에 “다른 구현으로 만든 파일을 함께 쓴다”로 바뀌어 필요해질 가능성이 높다. 그때는 `tsconfig.json`(시험 제외, node 타입 없음)과 `tsconfig.test.json`(시험 포함, node 타입)으로 나누고 typecheck를 `tsc --noEmit && tsc -p tsconfig.test.json`으로 둔다(react의 `tsconfig.skill.json` 선례 **[코드]**). 한 파일에 node 타입을 다 넣으면 코어가 `Buffer`를 써도 typecheck가 통과한다.

## 3. 루트 build·typecheck와 Storybook

- 루트 `pnpm build` = `pnpm -r run build`, `pnpm typecheck` = `pnpm -r run typecheck` **[코드]**. 스크립트가 있는 패키지만 돈다. 모의 워크스페이스(pnpm 10.28.2)에서 `-r run typecheck`가 tokens·react·sheet·storybook을 돌았다 **[측정]**.
- 빌드 순서는 workspace 의존성으로 정해진다. Storybook이 sheet를 `workspace:*`로 적으면 `tokens → react → sheet → storybook` **[측정]**. 레포의 pnpm은 10.32.1이라 버전이 다르다.
- Storybook에 필요한 것: `apps/storybook/package.json`의 dependencies에 `"@dg-design/sheet": "workspace:*"`, 그리고 `pnpm install`로 `pnpm-lock.yaml` 갱신. CI는 `--frozen-lockfile`이라 lockfile이 안 맞으면 설치에서 멈춘다 **[추정]**.
- 스토리 위치: `apps/storybook/src/*.stories.tsx` (`.storybook/main.ts`의 glob **[코드]**). 보조 파일은 kebab-case(`work-panel-demo.tsx` 선례).
- Storybook typecheck의 dist 문제: `apps/storybook`의 `tsc --noEmit`은 `exports`를 따라간다. D안이면 dist의 d.ts가 있어야 한다(CI는 build → typecheck 순서라 통과, 로컬에서 build 없이 `pnpm typecheck`를 돌리면 TS2307). S안이면 dist 없이 통과하고, sheet 소스가 Storybook의 tsconfig로 한 번 더 검사된다 **[측정, 소비 앱으로]**. Storybook에 `css.d.ts`가 이미 있어 CSS import도 통과한다 **[코드]**.
- Storybook preview는 `@dg-design/tokens/tokens.css`를 전역으로 넣고 body 색을 DDS 변수로 칠한다 **[코드]**. 표 패키지는 토큰을 쓰지 않으므로 다크에서 밝은 표가 어두운 배경 위에 놓인다. 스토리 쪽에서 `--sheet-*`를 정해 줄지 계획에서 정한다.

## 4. CI

| 파일·줄 | 바뀌나 | 이유 |
| --- | --- | --- |
| `ci.yml` 60~61 (Test) | **바뀐다** | 지금은 `pnpm --filter @dg-design/react run test`뿐이라 sheet 시험이 돌지 않는다 **[코드]** |
| `ci.yml` 51~52 (Build) | 그대로 | `pnpm build`가 전체를 돈다 |
| `ci.yml` 54~58 (check:subpaths·check:skill), 67~68 (publint) | 그대로 | react 전용. 비공개 패키지는 대상이 아니다 |
| `ci.yml` 63~65 (Typecheck) | 그대로 | `pnpm typecheck`가 전체를 돈다. D안이면 63행 주석에 sheet를 더한다 |
| `ci.yml` 70~134 (visual-regression) | 그대로 | `pnpm vr`이 `tests/`의 모든 스펙을 돈다. Chromium만 설치한다 |
| `release.yml` 전체 | 그대로 | build는 전체, publint는 react, `changeset publish`는 비공개를 건너뛴다(5장) |
| `visual-baseline.yml` 69 | 그대로 | 기준을 쓰는 스펙 이름이 적혀 있다. sheet용 시각 스펙을 따로 만들 때만 바뀐다 |

Test 단계 권고(단계를 하나 더한다. 실패한 쪽이 Actions 화면에서 바로 보인다):

```yaml
      - name: Test sheet
        run: pnpm --filter @dg-design/sheet run test
```

한 줄로 바꾸려면 `pnpm --filter "./packages/*" run test` — react·sheet만 돌고 test가 없는 tokens는 건너뛴다 **[측정, 모의]**. `pnpm -r run test`는 안 된다. `@dg-design/visual-regression`의 `test`(Playwright)까지 checks job에서 돈다 **[측정, 모의]**.

CI의 checks job은 Node 22, 로컬은 Node 24다. Node 22.22.0에서 코어 탐침은 모두 통과했다 **[측정]**. `Promise.try`·`RegExp.escape`는 22에 없다.

## 5. changesets (cli 3.1.0 · config 4.1.0)

- `privatePackages` 기본값은 `{}`이고 `{ version: false, tag: false }`로 읽힌다 **[코드]** (`@changesets/config/dist/index.mjs` 726~729, 755~762, `schema.json`).
- `shouldSkipPackage`: `ignore`에 있거나, `private`이고 허용하지 않았거나, `version`이 없으면 건너뛴다 **[코드]**.
- `changeset publish`: 배포 대상은 `!pkg.packageJson.private`만이고, 태그만 다는 것은 `privatePackages.tag`가 true일 때뿐이다 **[코드]** (`cli/dist/getPublishPlan.mjs` 640, 730).

임시 워크스페이스에서 잰 것 **[측정]** (`cs-run.sh`):

| 경우 | 결과 |
| --- | --- |
| 기본 설정, react만 적은 changeset | react 0.35.0 → 0.36.0. sheet·storybook은 버전·CHANGELOG 변화 없음 |
| 기본 설정, **sheet만 적은 changeset** | exit 0, 아무것도 안 바뀌고 **changeset 파일이 남는다** |
| 기본 설정, **react와 sheet를 함께 적은 changeset** | `Error: Found mixed changeset` exit 1 |
| `privatePackages.version: true` | react를 올릴 때 storybook이 0.0.1로 오르고 CHANGELOG가 생긴다 |
| `ignore: ["@x/sheet"]` | 기본 설정과 결과가 같다 |
| 빈 changeset | 파일만 지워지고 변화 없음 |
| 비공개만 있는 워크스페이스에서 `changeset publish` | `No unpublished projects to publish.` 태그 없음 |
| 같은 곳에서 `privatePackages.tag: true` | `@x/sheet@0.0.0`·`@x/storybook@0.0.0` 태그가 생긴다 |

권고: `.changeset/config.json`을 고치지 않는다. `ignore`에 넣지 않는다(얻는 것이 없고, 공개로 바꿀 때 지워야 할 것만 는다). `privatePackages`도 켜지 않는다. sheet만 바꾼 PR은 changeset 없이 올린다. react와 함께 바꾼 PR의 changeset에는 react·tokens만 적는다.

남는 changeset이 release 워크플로에서 어떻게 되는지는 재지 못했다. changeset 파일이 있으면 `changesets/action`은 publish가 아니라 version 쪽으로 간다 **[추정]** (액션 소스가 로컬에 없다).

## 6. 시각 회귀

- 고르는 규칙 **[코드]** (`apps/visual-regression/tests/stories.spec.ts` 62~87): `index.json`에서 `Mockups/`로 시작하는 title을 빼고, title마다 id에 `matrix` 또는 `combination`이 든 스토리를 모두 찍는다. 하나도 없으면 그 title의 첫 스토리를 찍는다. 스토리마다 light·dark 두 번.
- 지금 수 **[측정]**: `storybook-static/index.json`(12-23 빌드) 기준 title 49개, 대상 57개(매트릭스 54 + 폴백 3). 커밋된 기준은 PNG 125 + TXT 122 = 247개, 7.66MB(PNG 3장은 `date-picker-visual.spec.ts`의 것).
- 새 스토리가 늘리는 기준: 새 title의 첫 스토리 또는 `matrix` id 스토리 하나당 **PNG 2 + TXT 2**. 같은 title에 `matrix` 스토리가 있으면 나머지 스토리는 0장.
- TXT는 `dds-` 클래스가 붙은 요소의 색만 모은다 **[코드]** (27~60행). 표 패키지는 DDS 클래스가 없어 빈 줄 하나짜리 파일이 된다 **[추정]**. 색 회귀는 PNG로만 잡힌다.
- 기준이 없으면 실패가 아니라 스킵이다 **[코드]**. `visual-baseline` 워크플로를 돌릴 때 생긴다. 그 워크플로는 대상 전부를 다시 찍는다.

“기능 데모는 닫힌 상태로”를 표 화면에 옮기면:

1. 찍히는 스토리는 정적이어야 한다. 파일 올리기 없이 메모리에서 만든 고정 문서, 편집 칸 닫힘, 자동 포커스 없음, 오늘 날짜·시간대에 기대는 값 없음(CI는 UTC).
2. 크기를 px로 고정한다. 보이는 줄 수가 컨테이너 높이로 정해지고, 높이가 0이면 `toBeVisible()`에서 멈춘다.
3. 기능 데모(`FunctionalDemo` 등)는 id에 `matrix`·`combination`을 넣지 않고, 파일의 첫 스토리로 두지 않는다.

기준 부담 줄이기:

1. 스토리 파일 하나, title 하나(예: `Spreadsheet`), `StateMatrix` 하나 → 파일 4개.
2. 그 스토리를 작게 둔다(예: 8행 × 5열). 허용치가 화면 넓이의 0.5%라 큰 표에서는 셀 하나의 변화가 묻힌다 **[코드, `maxDiffPixelRatio: 0.005`]**. 기존 `table--state-matrix`는 58KB, `datatable--functional-demo`는 23KB다 **[측정]**.
3. sheet용 시각 스펙을 따로 만들지 않는다(`visual-baseline.yml` 69행 불변).
4. 동작은 스크린샷이 아니라 기능 스펙의 단언으로 본다.
5. 2~4단계에서 모양이 자주 바뀌어 VR이 붉어지는 것이 부담이면 `stories.spec.ts` 77행의 건너뛰는 접두사에 표 title을 잠시 더하는 방법이 있다(한 줄, 계획에서 결정).

## 7. 문서 관습 **[코드]**

- `docs/INDEX.md`: “계획”·“결정 기록”·“스펙” 표에 `문서 | 상태 | 다루는 것` 한 줄씩. 링크 글은 `YYYY-MM-DD 제목`. 스펙과 계획을 한 칸에 `·`로 잇는 선례가 있다(P4). **web-sheet 스펙은 아직 INDEX에 없다**(`grep -c web-sheet docs/INDEX.md` = 0 **[측정]**).
- 규칙: 완료된 스펙은 `specs/archive/`로, 완료된 계획은 상태 줄만 고치고 그대로. 문서가 10KB를 넘으면 분할 검토. web-sheet 스펙은 이미 19KB다. 계획 문서는 4.6~12.9KB 범위이고, 다섯 단계 계획은 폴더형(`plans/2026-08-28-priority-components/`) 선례를 쓸 수 있다.
- 계획 형식(`plans/2026-10-09-p4-new-kinds.md`): 제목 → `- 작성: 날짜 · 기준 커밋` → `- 상태` → `- 스펙: 링크` → `## 순서`(표: `# | 단계 | 파일 | 테스트 먼저`) → `## 검증` → `## 커밋·배포 (단계마다 승인)` → `## 위험과 대응`.
- 결정 형식(`decisions/2026-12-23-review-fixes.md`): 제목 → `> 상태: …` → 주제별 절, `항목 | 전 | 후 | 이유` 표나 굵은 머리의 목록. 파일 이름은 `YYYY-MM-DD-주제[-implementation].md`.
- 코드: 폴더는 kebab-case, 파일 300~500줄(`wc -l`), 주석은 “왜”만. 스토리 파일은 이미 390~513줄까지 간다. 버튼을 조립한 예제는 처음부터 보조 파일로 나눈다.
- lint·format 도구는 없다 **[측정]**: 설정 파일 없음, 루트 devDependencies는 `@changesets/cli`뿐, 스크립트에 lint·format 없음(react의 `publint`만). 모양은 기존 코드를 따른다(큰따옴표, 세미콜론, 2칸, 끝 쉼표, import는 node·외부·상대 순).
- `AGENTS.md`의 “구조와 명령” 첫 줄(워크스페이스 목록)과 CI 줄, 루트 `README.md`의 패키지 표(11~14, 53~54행)가 패키지 목록을 적고 있다.

## 8. 만들 파일과 고칠 파일

### 만들 파일

| 경로 | 이유 |
| --- | --- |
| `packages/sheet/package.json` | 1.3 |
| `packages/sheet/tsconfig.json` | typecheck |
| `packages/sheet/vitest.config.ts` | core=node, view=jsdom |
| `packages/sheet/src/index.ts` | React 화면 진입점 |
| `packages/sheet/src/core/index.ts` | React 없는 진입점(문서 모델·명령·xlsx) |
| `packages/sheet/src/core/boundary.test.ts` | 코어가 react·view를 import하지 않는지 지키는 시험 |
| `packages/sheet/src/css.d.ts` | TS2882 방지 |
| `packages/sheet/src/view/test-setup.ts` | `cleanup`, `ResizeObserver` 대역 |
| `packages/sheet/src/view/sheet.css` | 구조 CSS와 `--sheet-*` 기본값 |
| `apps/storybook/src/Spreadsheet.stories.tsx` | 정적 `StateMatrix` + 닫힌 `FunctionalDemo`. title은 `Sheet`가 아니어야 한다 |
| `apps/visual-regression/tests/spreadsheet-functional.spec.ts` | 2단계부터. `sheet-functional.spec.ts`는 이미 있다 |
| `docs/plans/2026-12-25-web-sheet.md` (또는 폴더) | 구현 계획 |
| `docs/decisions/…-web-sheet-implementation.md` | 구현 중 결정이 생기면 |
| (D안일 때만) `packages/sheet/vite.config.ts` | lib 빌드 |
| (node 모듈을 시험에 쓸 때만) `packages/sheet/tsconfig.test.json` | 2.4 |

### 고칠 파일

| 경로 | 무엇을 | 이유 |
| --- | --- | --- |
| `apps/storybook/package.json` | dependencies에 `"@dg-design/sheet": "workspace:*"` | 가져오기와 빌드 순서 |
| `pnpm-lock.yaml` | `pnpm install`이 고친다 | CI가 `--frozen-lockfile` |
| `.github/workflows/ci.yml` | Test 단계에 sheet 추가(4장) | 시험이 CI에서 돌게 |
| `docs/INDEX.md` | 스펙 표와 계획 표에 한 줄씩 | 지금 빠져 있다 |
| `AGENTS.md` | 워크스페이스 줄, CI 줄 | 패키지 목록이 적혀 있다. 지금 미커밋 변경(버전 줄)이 있다 |
| `README.md`(루트) | 패키지 표 — 비공개라 선택 | |

### 고치지 않는 파일

`pnpm-workspace.yaml`(`packages/*`가 자동 포함, catalog 추가 없음), `tsconfig.base.json`, `.gitignore`(`dist/` 이미 무시), `.changeset/config.json`, `release.yml`, `visual-baseline.yml`, `apps/visual-regression/playwright.config.ts`, `packages/react/**`, `packages/tokens/**`.

## 9. 첫 뼈대 작업 순서

1. 계획 문서와 `docs/INDEX.md` 두 줄. S안·D안, CI Test 줄, VR 포함 시점은 사용자에게 묻는다.
2. `packages/sheet` 뼈대: `package.json`·`tsconfig.json`·`vitest.config.ts`·`src/css.d.ts`·`src/index.ts`·`src/core/index.ts`와 환경별 시험 하나씩(코어: deflate-raw 왕복, 화면: `role="grid"` 렌더). `boundary.test.ts`.
3. `apps/storybook/package.json`에 의존성을 더하고 `pnpm install`. `git diff pnpm-lock.yaml`이 importer 블록만 바뀌었는지 본다.
4. `Spreadsheet.stories.tsx`에 정적 스토리 하나. `pnpm --filter @dg-design/storybook run build` 뒤 `storybook-static/index.json`에 `spreadsheet--state-matrix`가 있는지 본다.
5. `ci.yml` Test 단계.
6. 검증: `pnpm generate` → `pnpm build` → `pnpm --filter @dg-design/sheet run test` → `pnpm typecheck` → `pnpm vr`(로컬은 기준이 없어 스킵).
7. `AGENTS.md` 구조 줄. 변경 요약을 보이고 승인받아 커밋한다. changeset은 쓰지 않는다.

## 10. 함정

1. **이름 충돌** **[측정]**: 스토리 id `sheet--*` 7개, `apps/visual-regression/tests/sheet-functional.spec.ts`, `@dg-design/react/sheet` 하위 경로, `.dds-sheet` 클래스가 이미 있다. 문서에서도 “Sheet”가 두 가지를 가리키게 된다.
2. **sheet를 적은 changeset** **[측정]**: 혼합이면 `changeset version`이 exit 1, sheet만 적으면 파일이 남는다.
3. **`pnpm -r run test`** **[측정, 모의]**: Playwright까지 돈다.
4. **jsdom의 조용한 오답** **[측정]**: `new Response(blob)` 13바이트, `instanceof Uint8Array` false.
5. **`user.copy()`** **[측정]**: DOM 선택이 없으면 이벤트가 없다. 단축키로도 클립보드 이벤트가 나지 않는다.
6. **TypeScript 6의 바이트 타입** **[측정]**: `Uint8Array<ArrayBuffer>`로 통일.
7. **Node 22와 24의 차이** **[측정]**: `Promise.try`·`RegExp.escape`. 로컬에서 통과하고 CI에서 깨진다. 지원 브라우저(Chrome 103, Safari 16.4)는 더 낮고 typecheck는 이를 막지 못한다 **[추정]**.
8. **lib 빌드의 worker 주소** **[측정]**: 기본 base면 소비 앱에서 404.
9. **'use client' 배너 복사** **[코드]**: 코어까지 클라이언트 모듈이 된다.
10. **VR의 스토리 id 가드** **[코드]**: 스펙 파일에 적힌 스토리 id가 `index.json`에 없으면 `스펙이 가리키는 스토리가 모두 있다`가 실패한다. 스토리 이름을 바꾸면 같이 고친다.
11. **폴백 스토리가 바뀌면 옛 기준이 남는다** **[코드]**: 첫 스토리로 찍히던 title에 `matrix` 스토리를 더하면 옛 PNG·TXT는 저절로 지워지지 않는다.
12. **Vite가 설정을 읽으며 `node_modules/.vite-temp`에 임시 파일을 쓴다** **[측정]**: 12장 참조. `--configLoader runner`면 쓰지 않는다(vitest와 vite build에서 확인).

## 11. 재현 명령

```sh
W=/private/tmp/claude-501/dds-review/sheet/wiring   # /tmp 가 아니라 /private/tmp 로 준다(jsdom 환경에서 경로가 어긋난다)

# 2.1·2.2·2.3 환경 탐침
cd $W && node node_modules/vitest/vitest.mjs run --root $W --config vt/vitest.config.mts --configLoader runner --reporter=verbose
# Node 22로
~/.nvm/versions/node/v22.22.0/bin/node node_modules/vitest/vitest.mjs run --root $W --config vt/vitest.config.mts --configLoader runner --reporter=verbose vt/node/probe
# projects 분리
node node_modules/vitest/vitest.mjs run --root $W --config vt/vitest.projects.mts --configLoader runner

# 1.3 뼈대 패키지(S안)
node $W/set-exports.mjs src
cd $W/pkg && node $W/node_modules/typescript/bin/tsc --noEmit -p . && node $W/node_modules/vitest/vitest.mjs run --root $W/pkg --configLoader runner
cd $W/app && node $W/node_modules/typescript/bin/tsc --noEmit -p .

# 1.1·1.2 lib 빌드(D안)와 소비 앱
cd $W/pkg && BASE=/ node $W/node_modules/vite/bin/vite.js build --configLoader runner        # BASE=./ 로 바꿔 비교
node $W/set-exports.mjs dist && cd $W/app && OUT=out-dist node $W/node_modules/vite/bin/vite.js build --configLoader runner
node $W/run-app.mjs out-src out-dist out-rel                            # 브라우저를 띄운다(샌드박스 밖)

# 2.4 타입
cd $W/ts && node $W/node_modules/typescript/bin/tsc -p tsconfig.base.json

# 3 pnpm 순서
cd $W/order && pnpm -r run build && pnpm -r run test && pnpm --filter './packages/*' run test

# 5 changesets
zsh $W/cs-run.sh
```

## 12. 하지 않은 것과 알릴 것

- **레포 안에 임시 파일이 잠깐 생겼다.** 임시 폴더의 `node_modules`를 `packages/react/node_modules`로 심링크했는데, Vite·Vitest가 설정 파일을 읽으면서 그 안의 `.vite-temp`(gitignore 대상, 이미 있던 폴더)에 임시 파일을 만들었다 지웠다. 지금 폴더는 비어 있고 `git status`는 시작할 때와 같다(`M AGENTS.md`, `?? docs/specs/2026-12-24-web-sheet.md`). 알아챈 뒤로는 `--configLoader runner`로 돌렸다.
- **조사 도중 스펙이 바뀌었다**(00:09, 내가 고친 것이 아니다). “남은 위험” 첫 항목에 “시험 파일은 직접 만든다 … 손으로 쓴 XML과 다른 구현으로 만든 파일을 함께 쓴다”가 들어갔다. 2.4의 node 타입 항목에 반영했다.
- Storybook 빌드, `pnpm install`, 레포의 실제 CI는 돌리지 않았다. S안의 Storybook 동작과 lockfile 변화는 추정이다.
- `changeset publish`는 공개 패키지가 섞인 워크스페이스에서 돌리지 않았다(레지스트리에 닿는다). 공개 쪽은 소스로만 확인했다.
- `changesets/action`의 동작은 확인하지 못했다.
- 4KB를 넘는 worker 파일이 D안(`base: "./"`)에서 소비 앱에 어떻게 실리는지는 재지 않았다. 작은 worker는 data URL로 들어갔다.
- 내려받은 것은 없다.
