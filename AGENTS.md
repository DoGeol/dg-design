# AGENTS.md

코딩 에이전트 공용 지침. 프로젝트 스킬 원본은 `.claude/skills/`(`.agents/skills`는 심링크).

# dg-design

Dogeol Design System. daangn/seed-design 참고.
배포된 버전은 각 `package.json`과 npm을 본다. npm org `dg-design`, 리모트 `github.com/DoGeol/dg-design`.

## 절대 규칙

**커밋·푸시(태그 푸시 포함)는 실행 전에 반드시 사용자에게 묻고 승인을 받는다.** 변경 요약을 보여주고 승인받은 뒤에 실행한다. 서브에이전트는 커밋 자체를 하지 않으며, 감독 세션이 승인을 받아 대신 커밋한다. 사용자가 커밋을 명시적으로 요청했을 때(`/git-commit` 포함)는 그 요청이 승인이다.

**사용자에게 결정을 물을 때는 `AskUserQuestion`을 쓴다.** 채팅 평문으로 선택지를 나열하지 않는다 — 사용자가 일부만 답하거나 흘린다. 승인 게이트, 갈래 선택, 우선순위 결정이 전부 해당한다. 예외는 아직 선택지를 댈 수 없는 열린 탐색뿐이다.

## 구조와 명령

- pnpm workspace: `packages/tokens`, `packages/react`, `packages/sheet`, `packages/chart`, `packages/toolkit`, `apps/storybook`, `apps/visual-regression`(뒤 둘은 private)
- `packages/sheet`(간소화 스프레드시트)는 런타임 의존성이 `react`뿐이다. DDS 부품·토큰을 쓰지 않고, 표와 명령 함수만 낸다(툴바·메뉴는 앱 몫). `/core` 진입점은 React를 불러오지 않는다
- `packages/chart`(차트)도 런타임 의존성이 `react`뿐이다. DDS 토큰은 `var(--dds-…, 정해 둔 값)`으로만 쓴다. 색 순서는 계산해 정했으니 바꾸기 전에 [결정 기록](docs/decisions/2026-12-28-chart-package.md)을 본다
- `packages/toolkit`(한글 처리 함수)은 런타임 의존성이 없다. React도 DOM도 쓰지 않고, 루트 진입점 없이 `@dg-design/toolkit/hangul`로만 낸다. 시험 이름에 표준 발음법·로마자 표기법의 조항 번호를 적는다. 까닭은 [결정 기록](docs/decisions/2027-01-01-toolkit.md)
- 공유 의존성 버전은 `pnpm-workspace.yaml`의 `catalog:`가 단일 소스. TypeScript는 6.x (7은 vite-plugin-dts 미지원)
- `minimumReleaseAge` 3일 — range 하한이 3일 미만이면 설치 실패
- 새 버전은 Dependabot이 매주 PR로 올린다. 라이브러리는 최소로 두고, 새로 넣기 전에 직접 만들 수 있는지부터 본다. Actions는 커밋 SHA로 고정한다. PR 처리법은 [버전 점검 결정](docs/decisions/2026-12-29-dependency-updates.md)
- `pnpm generate` — CSS/타입 생성 + WCAG 대비·gamut 검사(미달 시 실패). 의존성 0
- `pnpm typecheck` — tokens·react·sheet·chart·toolkit·storybook `tsc --noEmit`; 빌드가 놓치는 타입 에러 검출
- React test는 vitest. 인터랙션은 fireEvent 금지, user-event 사용(jsdom disabled 차단 미구현)
- `pnpm vr` — Playwright 시각 회귀(png + 색 텍스트 스냅샷 txt) + 기능 테스트. **기준은 CI에서만 생성·갱신**(visual-baseline 워크플로 수동 트리거, 로컬 `-u`는 가드가 막음). VR은 `*--state-matrix`를 우선 집으니 **기능 데모 스토리는 닫힌 상태로**
- `pnpm phone` — 빌드하고 같은 Wi-Fi의 휴대폰에서 열 주소를 띄운다. 주소 뒤에 `/phone`을 붙이면 확인 목록(`apps/storybook/public/phone.html`)이 나온다
- 사용 가이드 스킬: 예제 원본 `packages/react/skill-src/<컴포넌트>.tsx` → `pnpm --filter @dg-design/react run build:skill`이 `skill/dg-design/references`·SKILL.md 표를 만든다(생성물 커밋, CI `check:skill`). 여러 컴포넌트를 엮는 흐름은 `skill-src/guides/`에 할 일 이름으로 둔다. 토큰 이름표도 여기서 나오니 **공개 토큰을 더하면 `packages/tokens/src/usage.ts`에 쓰임을 적고** `build:skill`을 돌린다. **컴포넌트 API를 바꾸면 그 예제도 같이 고친다** — 예제는 typecheck(하위 경로 import, dist 타입)와 vitest 스모크를 탄다
- `pnpm build` — 전체 빌드(Vite lib + preserveModules). react·sheet·chart·toolkit이 `vite-lib.ts`를 함께 쓴다. publint는 `pnpm --filter @dg-design/react exec publint`(sheet·chart·toolkit도 같다)
- CI(모두 나란히): `dependency-review`(PR에서만, 취약한 패키지를 더하면 실패), `checks`(build → check:subpaths·check:skill → sheet·chart·toolkit test → typecheck → publint), `test-react`(두 조각, 빌드 없음), `visual-regression`(네 조각, build → vr, Playwright workers 100%), `safari`(고른 동작 시험을 WebKit으로, 목록은 `playwright.webkit.config.ts`). 준비(설치·generate)는 `.github/actions/setup`이 함께 맡는다. main push에서는 `release.yml`이 `ci.yml`을 불러 돌리고, 통과해야 publish한다. Version PR은 검사를 기다리지 않고 바로 열린다. 같은 PR의 새 push는 이전 실행을 취소한다. tokens dist가 gitignore라 generate 선행, storybook typecheck가 react dist 참조라 build 뒤
- 배포: changesets + `release.yml`(npm trusted publishing). **changeset frontmatter의 `@` 키는 따옴표 인용.** changeset 커밋이 main에 오르면 봇이 Version PR을 만들고 **그 PR 머지가 배포 승인**. 로컬 `changeset version/publish`·수동 태그 금지. Version PR의 CI는 봇 실행이라 승인 대기로 남다가 머지 때 job 0개 failure로 닫힌다 — 정상이니 무시한다(원래 커밋 CI를 본다). publish만 실패하면 워크플로 re-run이 복구. 상세는 [배포 자동화 결정](docs/decisions/2026-09-06-release-automation.md)

## 핵심 관습 (변경 시 결정 기록 먼저 확인)

- 토큰: `--dds-color-{role}-{intent}-{emphasis}[-{state}]`, role마다 축이 다름. palette는 내부 구현, semantic만 공개 API. intent 6종 — hover/pressed는 brand·neutral·critical만(나머지는 base). warning solid는 밝은 황 + 어두운 fg
- 다크모드: `[data-dds-theme="dark"]`·`[data-dds-theme="light"]`(중첩 스코프) 재정의. palette는 모드 무관, semantic만 분기
- **tokens.css는 소비 앱이 수동 로드.** react 컴포넌트는 토큰 CSS를 import하지 않는다
- 컴포넌트 CSS: 수기+CVA, `@layer dds`, `.dds-x--variant_y`(비공개), `:focus-visible`(입력류는 링 없이 테두리 1px+안쪽 그림자 1px로 2px, 비입력은 2px 링, 열릴 때 포커스를 받는 패널 자체(Dialog·Sheet·Popover content)는 링 없음), disabled 3중 매칭, 테두리 1px. **높이 4단계**(새 디자인): 파임 `shadow-inset` < 평평 `bg-layer-default`+`shadow-card` < 솟음 `bg-raised`+`shadow-raised` < 뜸 `bg-layer-floating`+`shadow-overlay`. 그림자는 회색만, 경계는 테두리가 맡는다. 표 줄·칸에는 그림자를 쓰지 않는다. 조작 부품 높이는 이름이 같으면 같다(28·32·40·48). 열림은 `spring`, 닫힘은 `fast`+`easing-out`, reduce는 옅어지기만. 닫기·제거 X는 hover를 원으로 칠하고 누르는 영역과 분리(Chip은 `background-clip: content-box`). 부유 패널(Dialog·Popover·HoverCard·Menu·Select 목록)은 `stroke-neutral-weak` 테두리 1px + `shadow-overlay`, Sheet는 화면 안쪽 변에만 — 그림자만으로는 다크에서 경계가 안 보인다. **`hidden`으로 숨기는 요소는 자기 `display` 규칙 옆에 `[hidden] { display: none }`**(author display가 UA `[hidden]`을 이긴다)
- **나타났다 사라지는 것은 옆을 밀지 않는다**(기본 원칙). 기다림 표시·건수·아이콘은 자리를 미리 잡거나 `position: absolute`로 얹는다. 아래에 내용이 있으면 바탕색으로 흐리고 그 위에 그린다. 펼침·새 글·오류 문구처럼 내용이 늘어나는 것만 예외다
- compound는 객체 export + `{Compound}{Sub}` named export 둘 다(서버 컴포넌트는 객체 속성 접근이 안 된다)
- react 빌드에서 CSS는 external + raw copy 플러그인 (vite.config.ts 참조). barrel(src/index.ts)은 병렬 작업 시 에이전트 수정 금지 — 감독이 직결
- 공통은 `internal/`: use-overlay(오버레이 배선, 모달의 배경 inert·Tab 가두기는 dialog-stack), select-core(옵션 목록), overlay-motion.css(공용 keyframes), sr-only.css(`.dds-sr-only`), merge-messages(문구 덮어쓰기), is-composing(한글 조합). **클릭 토글·트리거 기준 배치가 아니면**(hover·우클릭) use-overlay 대신 primitive를 직접 조립한다
- live region: critical intent만 `role="alert"`, 나머지는 `role="status"`. `aria-live`는 얹지 않는다(role이 암묵적 politeness를 갖는다)
- Tailwind 브릿지: `@theme inline` 재바인딩(유틸이 `var(--dds-*)`를 직접 참조해야 중첩 스코프를 따른다), 유틸명은 `bg-bg-brand-solid` 형태

## 코드 컨벤션

- 폴더 이름은 kebab-case. 파일은 **300~500줄** 상한(`wc -l` 기준) — 넘으면 분리 검토하되 분리가 목적은 아니다
- 주석은 코드로 알 수 없는 "왜"에만

## 문서

**[docs/INDEX.md](docs/INDEX.md)에서 필요한 것만 골라 읽는다.** 남은 일과 착수 조건은 [docs/follow-ups.md](docs/follow-ups.md). 재고 트리거: headless 분리(같은 로직에 다른 스타일 2회), TypeScript 7(vite-plugin-dts 지원 시). 영구 불채택: 레시피 코드젠·CJS·YAML 정의

## 참고 저장소

로컬 클론 `/Users/pdg/WebstormProjects/seed-design` — read-only 패턴 참고(토큰 rootage, 레시피 qvism-preset, 컴포넌트 react·react-headless, 브릿지 tailwind4-theme).
