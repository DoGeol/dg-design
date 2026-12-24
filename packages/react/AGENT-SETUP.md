# dg-design 스킬 설정 가이드 (에이전트용)

이 문서는 코딩 에이전트(Claude Code, Codex 등)가 읽고 따라 하도록 쓴 것이다. 사용자가 "설치된 dg-design의 설정 가이드를 읽고 스킬을 구성해줘"라고 하면 아래 순서대로 진행한다. 사람이 직접 따라 해도 된다.

## 1. 스킬이 무엇이고 어디에 있나

`@dg-design/react` 패키지 안에 사용 가이드 스킬이 들어 있다.

```
<패키지 경로>/skill/dg-design/
  SKILL.md                 언제 쓰는지, 설치·로드 규칙, layout 최소 권장, 가이드·컴포넌트 목록
  references/*.md          컴포넌트별 목적·쓰지 말 때·핵심 API·접근성·예제(타입 검사를 통과한 코드)
  references/guides/*.md   할 일별 가이드(여러 컴포넌트를 엮는 흐름)
  references/tokens.md     토큰 이름표
```

패키지 경로는 프로젝트(모노레포면 dg-design을 의존성으로 가진 앱) 폴더에서 이렇게 찾는다.

```sh
node -p "require('path').dirname(require.resolve('@dg-design/react/package.json'))"
```

패키지를 설치해도 스킬은 자동으로 연결되지 않는다. 아래 2~3단계가 연결이다.

## 2. 에이전트별 연결 위치

| 에이전트 | 연결 위치(프로젝트 루트 기준) |
| --- | --- |
| Claude Code | `.claude/skills/dg-design/` |
| Codex | `.agents/skills/dg-design/` |
| 그 밖(Cursor, Copilot 등) | 폴더 연결 없이 아래 규칙 파일의 한 줄로 대신한다 |

여러 에이전트를 함께 쓰면 각 위치에 모두 연결한다.

스킬은 연결만으로 늘 읽히지는 않는다. **Claude Code와 Codex도** 규칙 파일(`CLAUDE.md`, `AGENTS.md`, `.cursor/rules/*` 등)에 한 줄을 넣는다. `CLAUDE.md`가 `AGENTS.md`를 불러오면 `AGENTS.md`에만 넣는다.

```md
- UI를 만들거나 고치기 전에 `dg-design.local.md`와 dg-design 스킬(`<패키지 경로>/skill/dg-design/SKILL.md`)을 읽고, 쓸 컴포넌트의 `references/<이름>.md`를 읽는다.
```

## 3. 연결 방법 — 기본은 심링크

심링크면 패키지를 올릴 때 스킬도 함께 올라간다. 프로젝트 루트에서 실행한다(경로는 1단계에서 찾은 패키지 경로를 프로젝트 루트 기준 상대 경로로 쓴다. 단일 앱이면 보통 `node_modules/@dg-design/react`).

```sh
# Claude Code
mkdir -p .claude/skills
ln -s ../../node_modules/@dg-design/react/skill/dg-design .claude/skills/dg-design

# Codex
mkdir -p .agents/skills
ln -s ../../node_modules/@dg-design/react/skill/dg-design .agents/skills/dg-design
```

- 링크 대상은 **상대 경로**로 둔다. 링크를 커밋하면 다른 사람도 의존성 설치 후 그대로 쓴다.
- 에이전트가 `.claude/`·`.agents/`를 보호 경로로 막을 수 있다(Claude Code 비대화 실행, Codex `workspace-write` 샌드박스에서 확인). 쓰기가 거부되면 우회하지 말고 사용자에게 위 명령을 직접 실행하거나 승인해 달라고 요청한다. 그것도 안 되면 2단계 "그 밖" 방식(규칙 파일에서 SKILL.md 경로 참조)으로 대신하고 그렇게 했다고 알린다.
- 모노레포에서 패키지가 앱 폴더(`apps/web/node_modules/...`)에 있으면 그 경로를 가리킨다.

심링크가 곤란하면(Windows 개발자 모드 꺼짐, 링크를 따라가지 않는 도구 등) **복사**하고 버전을 적는다.

```sh
mkdir -p .claude/skills
cp -R node_modules/@dg-design/react/skill/dg-design .claude/skills/dg-design
node -p "require('@dg-design/react/package.json').version" > .claude/skills/dg-design/VERSION
```

## 4. 프로젝트 layout 규칙 — 별도 로컬 파일에

패키지 스킬은 **고치지 않는다**(심링크면 `node_modules` 안을 고치게 되고, 복사본이어도 다음 업그레이드에서 덮인다). 프로젝트 고유 규칙은 프로젝트 루트의 `dg-design.local.md`에 적는다. SKILL.md는 이 파일이 있으면 먼저 읽으라고 지시한다.

사용자에게 아래를 묻고(이미 코드에서 알 수 있는 것은 확인만 한다) 답을 적는다.

1. 페이지 구조: 헤더·사이드바·콘텐츠 폭·그리드 같은 공통 틀이 있는가, 어느 컴포넌트·파일이 맡는가
2. 밀도: 모바일 밀도(`data-dds-density="mobile"`)를 쓰는가, 어떤 조건에서 루트에 붙이는가
   - 자동 전환이 없어 안 붙이면 휴대폰에서도 입력 높이 40px 같은 데스크톱 치수로 그려진다고 알린다(터치 기기에서 저절로 바뀌는 것은 입력 글자 16px과 일부 조작 영역 44px뿐이다). 모바일 화면이 있으면 `<html>`에 붙이는 코드를 넣자고 제안한다(예와 SSR 주의는 SKILL.md의 "테마와 밀도")
3. 테마: 다크 모드를 지원하는가, `data-dds-theme`를 어디서 바꾸는가
   - 기기 설정을 따르면 밀도와 한 스크립트로 `<head>`에 넣자고 제안한다(SKILL.md의 "테마와 밀도"). 앱 코드에서 붙이면 다크 기기에서 첫 화면이 하얗게 번쩍인다
4. 브랜드: 기본 tokens.css인가, `createTheme`으로 만든 CSS인가(파일 위치)
5. 스타일 도구: Tailwind 브릿지(`@dg-design/tokens/tailwind.css`)를 쓰는가, 아니면 CSS 파일·모듈인가
   - Tailwind를 쓰면 진입점 CSS 맨 위가 `@layer theme, base, dds, components, utilities;`인지, 그 CSS를 컴포넌트를 쓰는 파일보다 먼저 import하는지 확인한다
   - 레이어 밖 전역 리셋(`* { padding: 0 }`, `button { … }`)이 있으면 컴포넌트 모양이 깨진다고 알리고, SKILL.md "설치와 로드"대로 레이어 안으로 옮기자고 제안한다
6. Vite 8로 묶는가
   - 빌드 로그에 `"use client"` 경고가 100건 넘게 나와 다른 경고를 가린다고 알리고, SKILL.md "설치와 로드"의 거르는 설정을 제안한다
7. React 서버 컴포넌트를 쓰는가(쓰면 compound는 named export로 import)
8. 그 밖에 정한 규칙(금지 패턴, 자주 쓰는 조합, 문구 규칙)

형식 예:

```md
# dg-design 로컬 규칙

- 페이지 틀: `src/app/layout.tsx`의 `AppShell`이 헤더·사이드바를 그린다. 페이지는 내용만 그린다.
- 밀도: 모바일 앱 셸(`/m/*`)만 `<html data-dds-density="mobile">`.
- 테마: 다크 지원. `ThemeToggle`이 `<html data-dds-theme>`를 바꾼다.
- 브랜드: `src/styles/dds-tokens.css`(createTheme 생성)를 tokens.css 대신 로드.
- 스타일: Tailwind 브릿지 사용. 컴포넌트 외관은 className 유틸로만 조정.
- 서버 컴포넌트: 사용. compound는 `DialogContent`처럼 named export로.
```

### 금지 패턴 검사(선택)

기존 lint나 CI가 있으면 아래 검사를 붙이자고 제안한다. 소스 폴더(`src`)는 프로젝트에 맞게 바꾼다. 테스트 코드의 문자열이 걸리지 않게 클래스와 palette는 CSS 파일에서만 찾는다.

```sh
#!/bin/sh
[ -d src ] || { echo "src 폴더가 없다"; exit 2; }
fail=0
check() { # 패턴, 고치는 법, 파일
  pattern=$1 fix=$2; shift 2
  if grep -rnE "$@" -e "$pattern" src; then echo "-> $fix"; fail=1; fi
}
check '\.dds-[a-z]' '.dds-* 클래스는 내부 구현이다. 컴포넌트에 className을 준다' --include='*.css'
check '[(]--dds-color-palette-' 'palette는 내부 구현이다. references/tokens.md의 색 토큰을 쓴다' --include='*.css'
check "from ['\"]@dg-design/react['\"]" '@dg-design/react/button처럼 하위 경로에서 import한다' --include='*.ts' --include='*.tsx'
exit $fail
```

## 5. 연결 확인과 업그레이드

확인:

```sh
test -f .claude/skills/dg-design/SKILL.md && echo ok   # Claude Code
test -f .agents/skills/dg-design/SKILL.md && echo ok   # Codex
```

- 새 세션에서 에이전트에게 "dg-design 스킬이 보이는가"를 물어 스킬 목록에 `dg-design`이 있는지 본다.
- 결과를 사용자에게 한 줄로 알린다: 연결 위치, 심링크/복사, 규칙 파일에 넣은 줄, 로컬 규칙 파일 위치.

패키지를 올릴 때:

- 심링크: 따로 할 일 없다. 스킬도 새 버전이 된다.
- 복사: 3단계 복사를 다시 하고 `VERSION`을 갱신한다.
- 어느 쪽이든 `CHANGELOG.md`에서 바뀐 API를 보고, `dg-design.local.md`에 적은 규칙과 어긋나는 것이 있으면 사용자에게 알린다.
- `@dg-design/tokens`도 함께 올린다. react minor가 새 tokens minor를 요구할 때가 있다(짝은 저장소 `docs/customization.md`의 "버전 짝").
