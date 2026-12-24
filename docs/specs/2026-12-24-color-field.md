# ColorField 스펙

## 메타

- 생성: 2026-12-24 · 상태: **구현 완료(2026-12-24)**
- 유형: 새 leaf 하나. 새 하위 경로 `@dg-design/react/color-field`. 새 의존성·토큰 없음. react minor
- 규모: 작음. TSX 114줄, 색 읽기 `hex.ts` 8줄, CSS 51줄. NumberField와 함께 쓸 훅 127줄을 새로 빼고 NumberField는 200줄에서 106줄로 준다. 시험 346줄. 예제·스토리 별도
- 판단: **지금 만든다(사용자 결정).** 검토의 추천은 ‘기다리기’였다. 쓰는 화면이 둘이고 색 코드를 치는 곳은 하나라는 한계를 알고 정했다
- 근거: [구성 규칙](../decisions/2026-09-05-component-composition-rules.md), [NumberField 스펙](2026-12-24-number-field.md), [ResizeHandle 확정 신호](2026-12-24-resize-handle-commit.md)
- 표시: "화면 확인"은 시제품을 Chromium과 WebKit(Playwright)에서 본 것이다. 고르기 창을 실제로 조작한 것은 Chromium뿐이다. "편집기 확인"은 dg-studio의 이력서 편집기 사본을 두 브라우저에 띄워 본 것이다. "소스 확인"은 브라우저 코드만 읽은 것이다. 실제 Safari·휴대폰·스크린리더·Firefox는 확인하지 않았다

## 문제

DDS에는 색을 받는 칸이 없다. 앱은 브라우저 기본 칸(`input type="color"`)을 저마다 꾸민다. 경로는 dg-studio `src/` 기준이다.

| 쓰는 곳 | 지금 | 빠진 것 |
| --- | --- | --- |
| `features/homeground-resume-editor/resume-widget-inspector.tsx:456-584` 이력서 강조색 | 네이티브 칸 + `TextField` + "기본색으로 복귀". 87줄 | `#2b7`까지만 쳐도 오류가 읽힌다. 3자리를 거절한다. 대문자로 가운데를 고치면 커서가 끝으로 튄다. 잘못 친 채 다른 위젯을 고르면 PDF 버튼이 이유 없이 꺼져 있다. **미지정에서 창을 열어 색을 움직이다 Escape로 취소하면 기본색이 직접 지정한 색으로 남는다**(편집기 확인) |
| `shared/ui/image-editor/editor.tsx:1642-1657` 사진 글자색 | 네이티브 칸 + 읽기만 되는 색 코드. 16줄 | 색 코드를 치거나 붙여 넣을 수 없다 |
| 아직 합치지 않은 브랜치 `codex/image-editor-export-and-authoring`의 이미지 편집기 | 네이티브 칸 4개(글자색 둘, 글자 배경, 그리기) + 최근 색 | 한 번 끌면 최근 색 네 칸이 지나간 중간색으로 찬다(코드와 이벤트 측정을 합친 결론) |

색을 받는 다른 화면은 없다. 블로그 본문의 색은 BlockNote가, 어드민 실험실의 달력 색은 정해진 의미 색이 맡는다.

`input type="color"`만으로 풀리지 않는 것:

| 일 | 네이티브 칸 | ColorField |
| --- | --- | --- |
| 비어 있음 | 없다. 검은색이 되고 폼에도 `#000000`이 실린다 | `null`. 사선이나 기본색으로 보이고 `""`가 실린다 |
| 빈 칸에서 고르다 취소함 | 연 때 보이던 색(기본색이나 검은색)이 값으로 남는다 | 빈 칸으로 돌아간다(Chromium 창에서 확인) |
| 고르기를 마친 때 | React `onChange`에는 오지 않는다. 네이티브 `change`를 직접 들어야 한다 | `onValueCommit` |
| 읽지 못하는 글자(`#2b7f`)를 `value`로 줌 | 검은색으로 튄다 | 마지막 색을 지키고 글자 칸에 오류를 보인다 |
| 키보드 | WebKit은 Tab이 건너뛴다(화면 확인. 버그 266285) | 글자 칸은 어디서나 닿는다 |
| 라벨을 누름 | 고르기 창이 열린다 | 글자 칸에 포커스가 간다(화면 확인) |

## 다른 안과 비교

"앱 정리"와 "ColorField"는 dg-studio 파일의 사본을 실제로 고쳐 만들었다. 사본은 dg-studio 설정으로 타입 검사를 통과하고, 이력서의 기존 vitest 10개도 고치지 않고 통과한다. 줄 수는 빈 줄을 뺀 파일 전체의 차이라 배선까지 들어 있다. "견본만"은 부품만 만들었고 앱 줄 수는 추정이다.

| | 앱 두 곳을 정리 | 견본만 있는 부품 | ColorField |
| --- | --- | --- | --- |
| DDS에 느는 코드 | 0줄 | 약 95줄(TSX 45 + CSS) | 약 200줄(훅을 빼며 준 것을 뺀 값) + 시험 346줄 |
| 이력서 | **4줄 준다**(인스펙터 -11, 편집기 +7). 위 다섯 문제를 모두 고친다 | 거의 그대로(추정). 글자 칸은 앱에 남는다 | **68줄 준다**(인스펙터 -74, 편집기 +6). CSS도 10줄 준다 |
| 이미지 편집기 | 그대로. 글자 입력을 넣으려면 이력서만큼 새로 쓴다 | 거의 그대로(추정). 글자 입력 없음 | **9줄 는다.** 칸은 16줄에서 13줄이 되지만, 치던 색을 확정하는 배선 11줄이 붙는다. 글자 입력이 생긴다 |
| 고르기를 마친 신호 | 쓰는 곳마다 네이티브 이벤트 6줄 안팎 | 있음 | 있음 |
| 사진 위 좁은 툴바 | 맞음 | 맞음 | **안 맞음.** 네이티브 칸을 그대로 둔다 |

- **지금 배포된 화면만 보면 앱 정리가 이긴다.** 두 곳이 겹치는 것은 네이티브 칸 하나고, 글자 입력은 이력서뿐이다. ColorField로 앱에서 주는 것은 두 곳을 합쳐 59줄(CSS를 넣으면 약 70줄)이고, DDS는 시험을 빼고 약 200줄 는다.
- **견본만 있는 안은 가장 약하다.** 네이티브 칸에 테두리를 입히는 정도이고, 빈 값·키보드·색 코드 입력을 풀지 못한다. 좁은 툴바에 필요한 것은 부품이 아니라 CSS 몇 줄이다.
- **ColorField는 색 코드를 치는 화면이 둘 이상일 때 이긴다.** 치는 중 오류, 커서, 되돌리기, 한글 조합, 누르는 도중 문구 미루기를 화면마다 다시 쓰지 않는다.

### 앱에서 먼저 고칠 것

부품이 없어도 되는 일이고, 2026-12-24에 앞의 둘을 고치기로 했다.

1. **이력서**: 확정을 blur·Enter로 미루고, 취소하면 미지정으로 되돌린다. Cmd/Ctrl+S는 blur를 먼저 부른다.
2. **이미지 편집기 브랜치**: 최근 색을 네이티브 `change`에서만 넣는다.
3. **이력서 되돌리기(급하지 않음)**: 아래 "되돌리기 기록"의 묶음 번호를 넣는다.

## 가장 작은 API

```tsx
import { ColorField } from "@dg-design/react/color-field";

<Field.Root>
  <Field.Label>강조색</Field.Label>
  <ColorField placeholder="#2b7fff" value={accent} onValueChange={setAccent} />
</Field.Root>

<Field.Root>
  <Field.Label>글자색</Field.Label>
  <ColorField required value={color} onValueChange={preview} onValueCommit={addRecent} />
</Field.Root>
```

| prop | 타입 | 기본 | 뜻 |
| --- | --- | --- | --- |
| `value` · `defaultValue` | `string \| null` | 비제어 · `null` | 소문자 `#rrggbb`. `null`은 빈 칸 |
| `onValueChange` | `(value: string \| null) => void` | 없음 | 값이 바뀔 때. 고르기 창에서는 **고르는 동안 계속**, 글자는 확정될 때 한 번 |
| `onValueCommit` | `(value: string \| null) => void` | 없음 | 고르기를 마쳤을 때. 창을 닫은 때와 글자를 확정한 때. **값을 저장하는 데 쓰지 않는다**(아래 "끄는 중과 확정") |
| `placeholder` | `string` | 없음 | 빈 칸에 보일 글자. 색이면 네모 칸도 그 색을 보인다. 비웠을 때 쓰이는 기본색을 준다 |
| 그 밖 | `TextField`의 prop | | `size`·`variant`·`suffix`·`disabled`·`readOnly`·`required`·`name`·`form`. `ref`는 글자 칸. `onChange`는 글자 칸의 input 이벤트이고 고르기 창에서는 불리지 않는다. `prefix`는 네모 칸이 쓰므로 받지 않는다 |

- **글자 칸이 주인이고 네모 칸은 앞 장식이다.** 라벨·설명·오류·`required`·`ref`가 모두 글자 칸에 걸린다. `TextField`의 `prefix` 자리에 네이티브 칸을 넣어 새 구조가 없다. 그래서 구성 규칙의 leaf다.
- **기본색용 prop을 따로 두지 않는다.** `placeholder`가 이미 "비우면 이 색"을 글자로 보인다. 색으로 읽히지 않는 `placeholder`면 네모 칸은 사선이다.
- **`onValueCommit`은 첫 판에 넣는다.** 네이티브 이벤트를 직접 들어야 해서 앱이 놓치기 쉽고, 브랜치의 최근 색이 바로 쓴다. 이름은 `ResizeHandle`과 같다. main의 두 곳은 아직 쓰지 않는다.
- **`null`과 `undefined`**: `null`은 제어 상태의 빈 칸, `undefined`는 비제어다. 저장값이 `undefined`인 앱은 `value={accent ?? null}`로 준다.

### NumberField와 같은 것과 다른 것

| | NumberField | ColorField |
| --- | --- | --- |
| 치는 글자 | 확정될 때만 알림. 초안 보관. Escape로 되돌림 | 같음 |
| 읽지 못하는 글자 | 남기고 오류 | 같음 |
| `onValueChange` | 확정될 때만 | **고르기 창에서는 고르는 동안에도 부른다.** 색은 문서나 사진에 입힌 모습을 보며 고른다. 초안으로 미루면 창을 닫아야 결과가 보인다. 두 화면 모두 지금 그렇게 쓴다 |
| `onValueCommit` | 없음(필요 없음) | 위 때문에 필요하다 |
| 고친 값 낭독 | "고친 값 50,000" | 없음. `abc`가 `#aabbcc`가 되는 것은 표기만 바뀐 같은 색이다 |
| ↑↓ | 값을 바꿈 | 없음. 색에는 다음 값이 없다 |

## 동작 계약

### 글자 칸의 확정

칸을 떠나거나(blur) Enter를 누르면 글자를 읽는다.

| 글자 | 결과 |
| --- | --- |
| `#2b7fff` · `2B7FFF` · 앞뒤 공백 | `#2b7fff`로 확정 |
| `#abc` · `ABC` | `#aabbcc`로 확정 |
| 빈 칸 | `null`. `required`면 오류 "값을 입력하세요." |
| `#2b7f`(4자리) · `#2b7fff80`(8자리) · `red` · `#` · 한글 | 글자를 남기고 오류 "#2b7fff처럼 입력하세요." |

- **투명도가 붙은 4·8자리는 자르지 않고 오류로 알린다.** 네이티브 칸은 말없이 버린다.
- 확정하면 `onValueChange`, `onValueCommit` 순서로 한 번씩 부른다. 같은 색을 다르게 쳤으면 글자만 고치고 부르지 않는다.
- 치는 동안에는 글자를 고치지 않고 오류도 내지 않는다. 커서가 그대로다.
- **글자 길이를 막지 않는다.** `maxLength={7}`이면 공백이 섞인 붙여 넣기가 잘린다.
- 누르는 도중 문구 미루기, 다른 창으로 갈 때 확정하지 않기, 값이 밖에서 바뀌면 초안 버리기는 NumberField와 같은 코드다.

### 네모 칸과 글자 칸 맞추기

- 고르는 동안 글자 칸이 같이 바뀐다. 잘못 친 글자와 오류는 첫 색이 올 때 사라진다. 앱이 그 색을 거절해도 사라지고 앱의 값이 보인다.
- 치는 동안 네모 칸은 **확정된 색**을 지킨다. `#2b7fff`를 치는 중간의 `#2b7`이 다른 색으로 번쩍이지 않는다.
- 앱이 준 값이 대문자나 3자리면 `#rrggbb`로 보인다. 색 이름처럼 읽지 못하는 값은 글자를 그대로 보이고 네모 칸은 사선이다. 앱의 값은 고치지 않는다.
- **창을 연 때의 색으로 돌아오면 연 때의 값으로 되돌린다.** Chromium은 Escape를 누르면 연 때의 색을 새로 고른 색처럼 보낸다. 그대로 받으면 빈 칸에서 고르다 취소했을 때 기본색이, 기본색이 없으면 **검은색이 저장된다**. 네모 칸을 누를 때의 색과 값을 기억했다가 같은 색이 오면 그 값을 쓴다. 앱이 `#ABC`를 줬다면 `#ABC`로 돌아간다.
- **비었을 때 창에서 지금 보이는 색을 그대로 고르면 빈 칸이다.** 브라우저는 색이 달라져야 알리고, 다른 색을 거쳐 돌아온 것은 취소와 구별되지 않는다. 기본색을 직접 지정하려면 글자로 친다. 사선일 때는 `#000000`이 그렇다.

### 끄는 중과 확정

| 하는 일 | `onValueChange` | `onValueCommit` |
| --- | --- | --- |
| 창에서 색을 끈다 | 바뀔 때마다 | 부르지 않음 |
| 창을 닫는다(Enter·바깥 누름) | 부르지 않음 | 한 번 |
| 창에서 Escape(Chromium) | 연 때의 값으로 한 번. 비어 있었으면 `null` | 부르지 않음 |
| 글자를 확정한다 | 한 번 | 한 번 |
| 앱이 값을 바꾼다 | 부르지 않음 | 부르지 않음 |

- Chromium의 실제 고르기 창에서 키보드로 확인했다. 창 안에서 누른 화살표와 Escape는 페이지로 오지 않아 **Dialog가 닫히지 않는다.**
- **값은 `onValueChange`로 저장한다. `onValueCommit`은 늦거나 오지 않을 수 있다.** 창을 연 채 저장 버튼을 누르면 버튼의 클릭이 먼저고 `onValueCommit`이 나중이다. 확정 신호로만 저장하면 방금 고른 색이 빠진다. 그 클릭이 칸을 화면에서 없애면 `onValueCommit`은 오지 않는다. 최근 색이나 되돌리기 묶음처럼 놓쳐도 되는 일에만 쓴다(Chromium에서 확인. Playwright가 보낸 클릭이라 실제 마우스는 다를 수 있다).
- **Dialog 배경을 눌러 고르기 창을 닫으면 Dialog도 함께 닫혔다**(같은 조건). 네이티브 칸을 그냥 넣어도 배경 클릭이 페이지로 오는 것은 같다. 고른 색은 이미 `onValueChange`로 전달됐다.
- **Safari는 고를 때마다 확정 신호를 낸다(소스 확인, 실기기 미확인).** `onValueCommit`이 여러 번 불리고 마지막 호출이 마지막 색이다. 두 번 불려도 괜찮은 일에만 쓴다. Safari에서는 최근 색에 중간색이 섞일 수 있다. 이것을 막을 네이티브 수단은 찾지 못했다.

#### 되돌리기 기록

기록을 묶는 일은 앱이 한다. `onValueChange`마다 기록을 하나씩 쌓으면 한 번 끌어도 수십 단계가 된다.

- **이미지 편집기는 그대로 맞다.** 끄는 동안은 미리보기만 바꾸고 글자 편집이 끝날 때 한 번 기록한다.
- **이력서는 멈추며 고르면 쌓인다.** 지금 규칙은 "1초 안의 변경 묶기"다. 실제 `draft-history.ts`에 넣어 센 결과는 다음과 같다.

| 고르는 모양 | 지금 | 창마다 묶기 |
| --- | --- | --- |
| 쉬지 않고 끈다(60번) | 1단계 | 1단계 |
| 1.2초씩 멈추며 5번 | 5단계 | 1단계 |
| 1.2초씩 멈추며 220번 | 200단계. **처음 색으로 돌아갈 수 없다** | 1단계 |
| 두 번 고르고 Escape | 3단계. 값은 처음과 같은데 되돌리기가 켜진다 | 1단계 |

고치려면 `reduceDraftHistory`의 `update`에 묶음 번호를 더해 번호가 같으면 시간과 상관없이 합치고, `onValueCommit`에서 번호를 올린다. 약 8줄이다. Safari에서 확정이 여러 번 와도 지금의 1초 규칙으로 돌아갈 뿐 더 나빠지지 않는다. 마지막 한 단계는 Escape 뒤에도 남는다.

### 키보드와 조합 입력

| 자리 | 키 | 동작 |
| --- | --- | --- |
| 글자 칸 | Enter | 확정. 폼 안이면 이어서 제출. 오류면 `noValidate` 폼도 제출하지 않는다 |
| 글자 칸 | Escape | 초안이나 오류가 있으면 되돌리고 `preventDefault`. 없으면 건드리지 않는다 |
| 네모 칸 | Enter·Space | 고르기 창. 폼을 제출하지 않는다 |

- Tab은 네모 칸, 글자 칸 순서다. WebKit은 글자 칸으로 바로 간다(화면 확인).
- 조합 중(`isComposing`, `keyCode 229`)의 Enter·Escape는 무시한다. 한글 자판으로 친 글자는 남고 확정할 때 오류가 된다.

### 포커스·낭독

- 글자 칸의 포커스는 필드 테두리로, 네모 칸의 포커스는 그 칸의 2px 링으로 보인다. 어느 쪽인지 구분된다.
- 네모 칸의 이름은 라벨에 "색 고르기"를 붙인 "강조색 색 고르기"다. 비었으면 "강조색 색 고르기, 비어 있음"이다. 네이티브 칸은 비어 있어도 `#000000`이나 기본색을 읽어 주기 때문이다. Chromium 접근성 트리에서 이름, 값 `#2b7fff`, 글자 칸의 설명을 확인했다. 색 이름("파랑")은 읽지 않는다.
- 오류는 `role="alert"`이고 글자 칸의 `aria-describedby`로 이어진다.
- 묶음에 `role="group"`을 두지 않는다. 두 칸의 이름이 모두 라벨로 시작한다.

### 폼·제어/비제어

- `name`은 숨은 input이 확정된 값을 칸에 보이는 글자 그대로 싣는다. 앱이 `#ABC`를 줬으면 `#aabbcc`가 간다. 비었으면 `""`, `disabled`면 싣지 않는다. 네모 칸에는 `name`이 없다.
- 읽지 못한 글자는 `setCustomValidity`로 제출을 막는다. 폼이 아닌 저장 버튼은 `input.validity.customError`를 확인하고, 저장 단축키는 먼저 blur를 부른다. 방법과 이유는 NumberField 스펙의 "폼"·"확정 전에 단축키를 누르거나 대상을 바꿀 때"와 같다.
- `reset`은 초안과 오류를 버리고, 비제어면 `defaultValue`로 돌아간다.
- `readOnly`면 글자 칸은 읽기 전용, 네모 칸은 비활성이다. 네이티브 색 칸에는 `readonly`가 먹지 않는다.

### 모양과 환경

- **크기**: 네모는 데스크톱 20px, 모바일 밀도 28px이다. 누르는 자리는 24px과 44px(`--dds-size-touch-target`)이다. 필드 높이는 TextField 그대로다(화면 확인).
- **경계**: 색과 상관없이 `stroke-neutral` 1px이다. `stroke-neutral-weak`는 배경과 라이트 1.23:1, 다크 1.74:1이라 흰색·검은색 칸이 묻힌다.
- **빈 칸**: `placeholder`에 색이 있으면 그 색과 흐린 글자, 없으면 사선이다. 네모만 보면 지정한 색과 기본색이 구분되지 않는다. 글자의 진하기로 구분한다.
- **고대비**: 색, 경계, 사선이 남는다(Chromium 화면 확인).
- **RTL**: 글자 칸은 `dir="ltr"`이다. 그러지 않으면 `#`이 뒤로 간다. 네모는 오른쪽, 글자는 왼쪽 끝에 놓인다(화면 확인).
- **SSR**: 서버와 브라우저의 첫 화면이 같고 라벨이 직접 준 `id`를 가리킨다.
- **휴대폰**: 고르기 창은 운영체제의 것이다. Android Firefox는 정해진 색만 고를 수 있어 글자 칸이 유일한 길이다(호환 자료). 화면 키보드는 일반 자판이다.
- **좁은 자리**: 네모와 글자를 떼어 쓸 수 없다. `medium`은 약 120px(모바일 밀도는 약 140px), `large`는 약 150px이 필요하다. 그보다 좁으면 `#000000`의 끝이 잘린다. 이미지 편집기의 두 칸짜리 줄은 패널이 300px이면 칸이 112px이라 빠듯하다. 사진 위 툴바에는 쓰지 않는다.

## 재사용할 기존 코드와 새 코드

경로는 `packages/react/src/` 기준이다.

| 기존 코드 | 쓰임 |
| --- | --- |
| `text-field/TextField.tsx:117` `prefix` 자리 | 네모 칸을 넣는다. 크기·상태·Field 연결을 그대로 쓴다. 고치지 않는다 |
| `number-field/NumberField.tsx:63-140`, `:148-196` | 초안·확정·키·오류. 훅으로 옮겼다(줄 번호는 옮기기 전 기준) |
| `field/field-context.ts` `FieldContext`·`markFieldControl` | 네모 칸의 이름에 쓸 라벨 id, `id`와 라벨 연결 |
| `internal/use-controllable-state.ts:10` · `internal/use-latest-ref.ts:6` · `internal/select-form.tsx:48` `useFormReset` | 제어/비제어, 최신 콜백, reset |
| `resize-handle/use-resize-handle.ts:19` | `onValueCommit`의 이름과 "취소하면 부르지 않음" |

쓰지 않는 것: `Popover`·`ToggleGroup`·`RadioGroup`. 고르기 창은 브라우저의 것이고 견본 목록은 넣지 않는다.

| 새로 쓰는 것 | 내용 |
| --- | --- |
| `color-field/ColorField.tsx` | 값, 네모 칸, 취소하면 연 때의 값으로, 네이티브 `change` 듣기, 숨은 input |
| `color-field/hex.ts` | `parseHex` 순수 함수 |
| `color-field/color-field.css` | 네모 칸 |
| `internal/use-commit-draft.tsx` | NumberField에서 옮긴 초안 배선 |
| `package.json` exports, `src/index.ts`(감독), 스토리, `skill-src/color-field.tsx`, changeset(minor), `docs/INDEX.md` | |

### 초안 로직은 복사하지 않고 공유한다

두 방식을 모두 만들어 같은 시험 65개를 통과시키고 비교했다.

| | 공유 | 복사 |
| --- | --- | --- |
| 훅 | 127줄 | 없음 |
| NumberField.tsx | 106줄 | 200줄(그대로) |
| ColorField.tsx | 114줄 | 186줄 |
| 합계 | **347줄** | 386줄 |
| 주석과 빈 줄 제외 | **281줄** | 322줄 |

- 줄 수 차이는 10%로 작다. 정한 이유는 겹치는 내용이다. "누르는 도중 문구 미루기", "blur가 두 번 와도 한 번만 확정", "조합 중 키 무시"는 브라우저 버그를 피하는 코드라 한쪽만 고치면 다른 쪽에 버그가 남는다.
- 대가는 배포된 NumberField를 건드리는 것이다. NumberField의 vitest를 고치지 않고 통과했고, Playwright 기능 시험 8개도 Chromium·WebKit에서 모두 통과했다. 시각 기준은 확인하지 않았다. NumberField만 쓰는 앱도 0.4KB(gzip 0.1KB) 는다.
- `useInputDraft`(DatePicker)는 합치지 않는다. 두 칸을 함께 읽고 시간대를 다뤄 겹치는 코드가 거의 없다.
- 압축 크기: TextField 위에 5.6KB(gzip 1.9KB), NumberField를 이미 쓰면 3.7KB(gzip 1.0KB)가 는다.

## dg-studio에서 바꾼 모습

부품으로 바꾸는 일은 npm 발행 뒤에 따로 정한다. 아래는 사본에서 확인한 교체 예다. 이력서는 편집기 전체를 띄워 저장 요청까지 봤고, 이미지 편집기는 타입 검사와 앱 CSS를 입힌 칸만 봤다. e2e는 돌리지 않았다.

**이력서 강조색.** `resume-widget-inspector.tsx:456-513`의 상태와 처리기, `:547-584`의 줄이 아래로 바뀐다. 배선까지 넣으면 두 파일에서 68줄이 준다. 제목 `h3`, 안내 문단, 보정 견본 세 장은 앱에 남는다.

```tsx
<div className="resume-accent-color-row">
  <Field.Root className="resume-accent-input-container">
    <ColorField
      aria-label="강조색"
      placeholder={STUDIO_PRIMARY_HEX}
      value={accentColor ?? null}
      onValueChange={(color) => onChange?.(color ?? undefined)}
      disabled={disabled}
    />
  </Field.Root>
  <Button
    type="button"
    variant="ghost"
    intent="neutral"
    size="small"
    disabled={disabled || !accentColor}
    onClick={() => onChange?.(undefined)}
  >
    기본색으로 복귀
  </Button>
</div>
```

함께 바꿀 것:

- **오류 전달을 없앤다.** `resume-editor.tsx:132`의 `documentAccentError`와 `:560`의 PDF 조건, 인스펙터의 `error`·`onErrorChange` prop을 지운다. 폼이 사라지면 잘못 친 글자도 사라지므로 PDF 버튼이 이유 없이 꺼지는 일이 없다.
- **저장이 칸을 확인한다.** `resume-editor.tsx:311`은 `#resume-inspector-panel` 안에 `validity.customError`인 input이 있는지 보고, 있으면 그 `validationMessage`로 지금의 저장 오류를 보인다. 빠뜨리면 잘못 친 글자를 두고 마지막 색이 저장된다.
- **Cmd/Ctrl+S**(`resume-editor.tsx:417`)는 먼저 blur를 부르고 최신 값을 읽는다. 지금은 치는 즉시 반영돼 필요 없었다. 빠뜨리면 방금 친 색이 빠진 채 저장된다. 앱만 정리하는 안도 같다. 고치면 치고 바로 단축키를 누르거나 저장을 눌러도 새 색이 간다(편집기 확인, 두 브라우저).
- `resume-editor.css`의 `.resume-accent-native-input`(10줄)을 지운다. `document-style.test.tsx`와 `resume-editor.test.tsx`는 고치지 않아도 통과한다.
- e2e `tests/e2e/primary-theme.spec.ts:76`은 `fill` 직후 미리보기와 오류를 확인하므로 `press("Enter")`를 두 번 더한다.
- 달라지는 것: 색 코드를 치면 Enter를 누르거나 칸을 떠나야 미리보기에 보인다. 글자를 지우면 오류가 아니라 기본색이 된다. 네모 칸이 44px에서 20px(누르는 자리 24px)로 준다. 좁은 인스펙터에서 "기본색으로 복귀"가 같은 줄로 올라온다.

**이미지 편집기 글자색.** `editor.tsx:1642-1657`이 아래로 바뀐다. 색 코드를 칠 수 있게 되는 대신 파일은 9줄 는다.

```tsx
<Field.Root>
  <Field.Label>글자색</Field.Label>
  <ColorField
    key={`${selectedObject.id}-${fieldResetCount}`}
    ref={registerColorField}
    required
    value={selectedObject.color}
    onValueChange={(color) => color && changeText({ color }, { focusCanvas: false })}
  />
</Field.Root>
```

- **치던 색을 먼저 확정하는 배선이 있어야 한다.** 캔버스 누름과 내보내기는 blur 없이 진행된다. 빠뜨리면 치던 색이 버려진다. 숫자 칸이 아직 앱의 것이어도 아래처럼 붙일 수 있어(타입 검사함) 순서를 기다릴 필요는 없다. 숫자 칸을 DDS `NumberField`로 바꾸며 `flushPendingFields`가 blur 방식이 되면 이 11줄은 지운다.

```tsx
const registerColorField = useCallback(
  (input: HTMLInputElement | null) =>
    input
      ? registerFlush(() => {
          input.blur();
          return !input.validity.customError;
        })
      : undefined,
  [registerFlush],
);
```

- **앱 CSS를 고치지 않으면 네모 칸이 사라진다.** `ui/editor.css:103-111`이 색 칸의 폭을 100%, 높이를 44px로 정해 DDS를 이긴다. 폭이 4px로 줄어 세로줄만 남았다(화면 확인). `.image-editor-options input[type="color"]` 규칙(4줄)을 지우고 높이 규칙에서 `[type="color"]`를 빼면 24px로 돌아온다. 브랜치의 다른 네이티브 칸은 이 규칙을 쓰므로 그때는 지우지 말고 ColorField 안만 뺀다.
- 이 편집기는 누르는 자리를 44px로 정해 두었는데 네모 칸은 데스크톱에서 24px이 된다. 유지하려면 그 구역에 모바일 밀도를 준다.
- 지금은 색 칸에서 Escape를 누르면 글자 편집 전체가 취소된다. 바꾼 뒤에는 글자 칸에 친 것이 있으면 그것만 되돌린다. 네모 칸은 지금과 같다.
- 브랜치가 합쳐지면 그리기 색도 같은 모양으로 바꾸고, 최근 색은 `onValueCommit`에서 넣는다. 빠른 글자색(툴바)은 네이티브 칸으로 남긴다.

## 하지 않는 것

- 직접 만든 색 영역·색조 막대·팝오버. 브라우저의 창이 있고 키보드와 낭독을 새로 떠안을 이유가 없다
- 투명도, `rgb()`·`hsl()`·`oklch()`, 색 이름 읽기. 쓰는 곳이 없고 네이티브 투명도는 Safari만 된다
- 견본 목록·최근 색. 쓰는 곳이 하나이고 목록과 수명이 앱마다 다르다. 앱이 `ToggleGroup`이나 `RadioGroup`으로 조합한다
- 스포이드 버튼. 데스크톱 Chromium만 되고 그 창에 이미 있다
- 대비 검사와 보정, "기본색으로 복귀" 버튼, 되돌리기 기록 묶기. 앱의 일이다
- 네모 칸만 쓰는 모양. 필요해지면 따로 더한다
- 오류 문구 바꾸기, `onError`, 대문자로 보이기. 더해도 깨지지 않는다

## 합격 조건

[x]는 확인한 것이다. vitest와 `color-field.spec.ts`는 레포의 코드로 다시 돌렸다. 시험 망가뜨리기 21가지, 고대비·RTL 화면, dg-studio 사본은 시제품에서 확인했고 코드가 같아 다시 하지 않았다.

vitest(user-event. 고르기 창·조합 이벤트만 `fireEvent`):

- [x] 치는 동안 콜백과 오류가 없고 blur·Enter에서 두 콜백이 한 번씩 불린다. 같은 색을 다르게 치면 글자만 고친다.
- [x] `#` 생략·대문자·공백·3자리를 읽고, 4·8자리·색 이름·`#`·한글은 글자를 남기고 오류로 알린다. 그동안 네모 칸은 확정된 색이다.
- [x] 커서를 가운데 두고 대문자를 쳐도 커서가 튀지 않는다.
- [x] 비우면 `null`, `required`면 오류다.
- [x] 고르는 동안 `onValueChange`만, 닫을 때 `onValueCommit`이 한 번 불린다.
- [x] 빈 칸에서 창을 열어 고르다 연 때의 색으로 돌아오면 `null`이다. 기본색이 없을 때(검은색), 앱이 준 `#ABC`·읽지 못하는 값도 처음 값으로 돌아간다.
- [x] 고르면 잘못 친 글자와 오류가 사라진다. 앱이 거절해도 같다.
- [x] 빈 칸은 `placeholder`의 색을, 그것도 없으면 사선을 보인다.
- [x] 조합 중 Enter·Escape를 무시한다. Dialog 안에서 첫 Escape는 되돌리고 다음이 닫는다.
- [x] 폼에 값이 하나만 실리고, 오류면 제출하지 않고, reset하면 처음 값이다. SSR·hydration 경고가 없다.
- [x] `readOnly`·`disabled`면 고를 수 없다. 라벨은 글자 칸을 가리킨다.
- [x] NumberField의 기존 시험이 한 줄도 바뀌지 않고 통과한다.
- [x] 구현을 21가지로 망가뜨리면 시험이 모두 잡는다.

Playwright(`color-field.spec.ts`. macOS의 Chromium에서 8번씩 되풀이해 모두 통과했다. WebKit은 고르기 창을 키보드로 다룰 수 없어 그 시험 6개를 건너뛴다. CI의 Linux에서는 아직 돌리지 않았다):

- [x] Chromium의 실제 고르기 창에서 화살표, Enter, Escape가 위 표대로 부른다. Dialog가 열린 채다.
- [x] 빈 칸에서 고르다 Escape를 누르면 빈 칸이다(기본색 있음·없음). 글자를 치다 네모를 누르면 그 글자가 먼저 확정되고, Escape는 그 색으로 돌아간다.
- [x] 창을 연 채 저장 버튼을 누르면 `onValueChange`로 받은 새 색이 저장된다. `onValueCommit`은 그 뒤에 온다. 순서는 창이 닫히는 때에 달려 있어 레포의 시험은 둘 다 새 색으로 오는지만 본다.
- [x] 잘못 친 채 아래 버튼을 한 번 눌러도 클릭이 되고, 저장은 막히며 포커스가 칸으로 온다.
- [x] 누르는 자리가 24px·44px이고 320px 폭에서 넘치지 않는다. 라벨을 눌러도 창이 열리지 않는다.
- [x] 라이트·다크·모바일 밀도·고대비·RTL 화면을 눈으로 봤다. 처음에는 Chromium 데스크톱에서 포커스 링이 1px로 잘려 고쳤다.
- [x] dg-studio 이력서 편집기 사본: 치고 바로 Cmd+S, 치고 저장 누름, 잘못 치고 저장, 미지정에서 고르다 취소. 두 브라우저에서 맞다.
- [x] StateMatrix 스토리(크기 3종 × 상태 8종 × 밀도 2종)를 라이트·다크로 봤고 `#000000`이 잘리지 않는다. 사용 가이드 예제 세 개가 경고 없이 그려진다.
- [ ] StateMatrix 스토리의 시각 기준. NumberField 시각 기준이 바뀌지 않음. `build:skill`·`check:skill`·`check:subpaths` 통과.
- [ ] 실기기: Safari에서 `onValueCommit`이 몇 번 오는지, iPhone·Android의 고르기 창, 두 칸의 이름과 오류 낭독.

## 결정

1. **지금 만든다.** 2026-12-24에 사용자가 정했다.
2. dg-studio를 이 부품으로 바꿀 때 정할 것이 둘 남았다. 사진 편집기의 오른쪽 속성 칸에서 색 코드를 직접 치게 할지(추천: 넣는다), 이력서에서 색 코드를 다 지우면 기본색으로 돌아갈지(추천: 돌아간다).

## 확인하지 않은 것

- 실제 Safari와 휴대폰의 고르기 창, Firefox, 스크린리더 청취
- 마우스로 고르기 창 안을 끄는 것. 창 안은 키보드로만 움직였고, 바깥 누름은 Playwright가 보낸 클릭이다
- WebKit의 고르기 창. 열리는 것만 봤고 고르는 이벤트는 흉내 냈다
- 실제 한글 입력기의 조합. 이벤트를 흉내 낸 것만 확인했다
- dg-studio의 e2e, 실제 서버와 Tailwind를 켠 화면, 이미지 편집기 전체 화면. 브랜치의 코드는 읽기만 했다
