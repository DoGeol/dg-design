# NumberField 스펙

## 메타

- 생성: 2026-12-24 · 상태: **구현 완료(2026-12-24)**
- 유형: 새 leaf 하나. 새 하위 경로 `@dg-design/react/number-field`. 새 의존성·토큰 없음. react minor
- 규모: 작음. TSX 200줄, 숫자 읽기·고치기·쓰기 `number.ts` 49줄, CSS 14줄(화면에 안 보이는 낭독용). 테스트·예제·스토리 별도
- 근거: [구성 규칙](../decisions/2026-09-05-component-composition-rules.md), [TextField 구현 결정](../decisions/2026-08-15-textfield-implementation.md), DatePicker의 초안 규칙(`date-picker/field/use-input-draft.ts`)
- 확인: "화면 확인"은 Chromium과 WebKit(Playwright)에서 본 것이다. 스크린리더와 실기기는 확인하지 않았다

## 문제

DDS에는 숫자 칸이 없다. 앱마다 `TextField`에 문자열을 넣고 숫자로 바꾸는 코드를 따로 만든다. 경로는 dg-studio `src/` 기준이다.

| 쓰는 곳 | 지금 | 빠진 것 |
| --- | --- | --- |
| `shared/ui/image-editor/editor.tsx:143-267` (사용 11곳) | 초안 보관, blur·Enter 확정, Escape 되돌리기, 범위 오류, 조합 보호, 강제 확정, 대상 전환 | 앱에 125줄. 정수 칸에 12.5를 넣으면 12.5가 저장되고 화면에는 13이 보인다 |
| `features/homeground-resume-editor/resume-widget-inspector.tsx:353-387` (2곳) | 치는 즉시 반영. 범위는 상위가 가까운 값으로 고친다(`resume-editor.tsx:278`) | "12"를 치는 사이 너비가 1이 된다. 칸을 비울 수 없다(글자가 바로 돌아온다) |
| `features/experiments/lab-admin/screens/orders/list.tsx:46-78` (2곳) | 숫자 아닌 글자를 전부 지우고 blur·Enter에 확정 | "12.5"가 125, "-5"가 5로 조용히 바뀐다 |
| 같은 폴더 `detail.tsx:392-440` (1곳) | 문자열 상태를 버튼에서 숫자로 바꿔 검사 | 쉼표가 없어 큰 금액을 읽기 어렵다 |

`type="number"`로는 풀리지 않는다. 붙여넣은 글자를 경고 없이 다른 수로 바꾼다(화면 확인).

| 붙여넣기 | `type="number"` Chromium | WebKit | NumberField |
| --- | --- | --- | --- |
| `3만` | **3** | **3** | 오류, 글자 유지 |
| `−5`(표·문서의 유니코드 빼기표) | **5** | -5 | -5 |
| `1e3` | 1e3 그대로 받음 | 같음 | 오류 |
| `-` | `value`는 `""`, `validity.badInput`만 켜짐 | 같음 | 오류 |
| `1,234`·`１２` | 1234 · 12 | 같음 | 같음 |
| 포커스한 채 휠 | 값이 바뀜 | 안 바뀜 | 안 바뀜 |

쉼표를 보일 수도 없다. 그래서 `type="text"`에 `inputMode`를 쓴다.

### TextField에 더하지 않는 이유

- `TextField`의 값은 문자열이고 `onChange`는 치는 대로 불린다. 숫자 칸은 값이 `number | null`이고 확정될 때만 알린다. 한 부품에 두 계약을 넣으면 prop 조합마다 타입이 갈린다.
- 구성 규칙 6번(variant 하나)에는 안 걸리고, 5번(네이티브 요소 하나를 감싼다)과 4번(값 하나와 콜백 하나)에 걸려 **leaf**다. 라벨과 설명은 `Field`와 조합한다.
- 모양은 `TextField`를 그대로 렌더해 얻는다. `TextField type="number"`는 그대로 남기고 예제만 옮긴다.

## 가장 작은 API

```tsx
import { NumberField } from "@dg-design/react/number-field";

<Field.Root>
  <Field.Label>회전 각도</Field.Label>
  <NumberField min={-180} max={180} step={0.1} suffix="°" value={angle} onValueChange={setAngle} />
</Field.Root>

<Field.Root required>
  <Field.Label>할인 금액</Field.Label>
  <NumberField name="amount" min={0} max={price} suffix="원" value={amount} onValueChange={setAmount} />
</Field.Root>
```

| prop | 타입 | 기본 | 뜻 |
| --- | --- | --- | --- |
| `value` · `defaultValue` | `number \| null` | 비제어 · `null` | `null`은 빈 칸 |
| `onValueChange` | `(value: number \| null) => void` | 없음 | **확정될 때만**, 값이 달라졌을 때만 부른다 |
| `min` · `max` | `number` | 없음(안전한 정수 범위) | 벗어난 수는 확정할 때 가까운 쪽으로 고친다. `min`이 0 이상이면 휴대폰에서 숫자판이 뜬다 |
| `step` | `number` | `1` | 화살표로 바뀌는 크기이자 소수 자릿수. `0.1`이면 한 자리로, `1`이면 정수로 반올림한다 |
| `grouping` | `boolean` | `true` | 확정된 값을 `1,234,567`로 보인다. 연도·픽셀·번호 칸은 `grouping={false}`로 끈다 |
| 그 밖 | `TextField`의 prop | | `size`(`xsmall`·`medium`·`large`)·`variant`·`prefix`·`suffix`·`placeholder`·`disabled`·`readOnly`·`required`·`name`·`form`·`inputMode`. `ref`는 보이는 input. `onChange`는 치는 대로 불리는 input 이벤트 그대로 |

- **콜백은 `onValueChange` 하나다.** 치는 도중의 글자는 `onChange`로 볼 수 있다(서버 오류 문구를 지울 때). 화살표로 바꾼 초안은 input 이벤트가 아니라 `onChange`가 불리지 않는다.
- **`null`과 `undefined`**: `null`은 제어 상태의 빈 칸, `undefined`는 비제어다. `NaN`과 빈 문자열은 받지 않는다.
- **오류 문구는 부품이 갖고 스스로 그린다.** "숫자로 입력하세요."와 "값을 입력하세요." 둘뿐이다. 읽지 못한 글자는 앱이 모르는 상태라, 앱에 맡기면 사용처마다 상태와 `Field.ErrorMessage`가 하나씩 늘고 빼먹은 곳은 이유 없이 값이 반영되지 않는다. DatePicker와 같은 방식이다.

## 동작 계약

### 확정

칸을 떠나거나(blur) Enter를 누르면 글자를 읽는다.

| 글자 | 결과 |
| --- | --- |
| 읽을 수 있고 범위 안 | 초안을 버리고 `onValueChange(수)` |
| 범위 밖 | 가까운 `min`이나 `max`로 고쳐 `onValueChange(고친 수)` |
| 소수 자릿수 초과 | `step`의 자릿수로 반올림해 `onValueChange(고친 수)` |
| 빈 칸 | `onValueChange(null)`. `required`면 오류 "값을 입력하세요." |
| 숫자가 아님 | 오류 "숫자로 입력하세요." |

- **고친 뒤에는 화면과 값이 같다.** 이미 50,000인데 500,000을 쳐도 글자가 `50,000`으로 돌아간다. 값이 그대로이므로 `onValueChange`는 부르지 않는다. 화면에 쓸 글자를 되읽어 값으로 삼으므로 둘이 어긋나지 않는다.
- **`min`·`max`가 `step`보다 잘면** 안쪽의 가까운 값으로 고친다. `step={1} max={10.7}`에 500을 치면 10이다. 11로 반올림해 `max`를 넘기지 않는다. `min`이 `max`보다 크면 `max`를 넘지 않는 쪽을 따른다.
- **반올림은 친 대로 한다.** 소수 둘째 자리 칸에 1.005를 치면 1.01이다(`toFixed`는 1.00). 음수는 0에서 먼 쪽이다(-12.5는 -13).
- **안전한 정수(약 9천조)를 넘는 수**는 그 끝값으로 고친다. 더 큰 `max`를 줘도 같다. 소수 칸은 유효 숫자 15자리까지다. 그보다 크면 이웃한 수를 구별하지 못해 친 수와 다른 수가 저장된다.
- **손대지 않은 값은 고치지 않는다.** `max`가 100에서 12로 줄어도 값 99는 그대로 보이고, 칸에 들어갔다 나와도 그대로다. 치는 사이 범위가 바뀌면 확정할 때의 범위로 고친다.
- **되돌릴 수 없는 행동은 앱이 지킨다.** 500,000을 치고 바로 "환불"을 누르면 blur가 먼저라 50,000이 제출된다. 화면에는 숫자만 바뀌어 보이고 안내 문구가 없다. 확정된 금액을 다시 보여 주는 확인 창을 두거나, 고치면 안 되는 한계는 `max`로 주지 말고 앱이 검사해 `Field.ErrorMessage`로 알린다.
- **읽을 수 없는 글자는 고치지 않는다.** 글자를 그대로 두고 `onValueChange`를 부르지 않는다. 앱의 값은 마지막으로 확정한 값이다.
- **읽는 글자**: 전각 숫자와 부호, 쉼표, 공백, 유니코드 빼기표를 받는다. `e`, `0x`, "만"·"원", 위첨자(`10²`)·원문자(`①`)는 받지 않는다. NFKC로 읽으면 `10²`가 102로 저장돼 전각 글자만 반각으로 옮긴다. 쉼표는 늘 천 단위 구분이라 "3,5"는 35다. 소수점은 점 하나다.
- **오류는 고치기 시작하면 사라진다.** 그래서 고친 뒤 저장 버튼을 누를 때는 화면이 밀리지 않는다.
- **누르는 도중에는 문구를 미룬다.** 바로 끼워 넣으면 버튼이 24px 밀려 Dialog의 "닫기" 클릭이 사라졌다(화면 확인). 폼을 막는 표시(`setCustomValidity`)는 바로 건다. 손을 뗀 때는 `pointerup`과 `mouseup` 중 먼저 오는 것으로 안다. `pointerdown`을 막는 화면(이미지 편집기 `ui/preview.tsx:739`)에는 `mouseup`이 오지 않아 `mouseup`만 기다리면 오류가 끝내 안 보인다(화면 확인). 터치는 반대로 `pointerup` 뒤에 blur가 온다. 카드나 이미지를 끌기 시작하면 둘 다 오지 않아 `dragend`도 기다린다(화면 확인).
- **다른 창으로 갔을 때**는 떠난 것이 아니다. 확정하지 않는다.
- **정밀한 값**: `step={1}`인데 값이 12.56이면 13으로 보인다. 손대지 않거나 13을 다시 쳐도 12.56은 그대로다. 다른 수를 치면 그 수를 반올림한 값이 된다. -0.04는 `-0`이 아니라 `0`으로 보인다.
- **앱이 값을 늦게 바꾸면**(transition, 서버 응답 뒤 반영) 확정한 뒤 바뀔 때까지 옛 값이 보인다. 앱이 값을 거절해도 같다. 제어 값을 그대로 따른다.
- **쉼표는 확정한 뒤에만 넣는다.** 치는 도중이나 포커스할 때는 글자를 바꾸지 않아 커서가 튀지 않는다. `1,234`의 끝에 567을 치면 `1,234567`이고 떠나면 `1,234,567`이다. 네 자리 수에도 쉼표가 붙어 2026은 `2,026`이 된다. 연도 칸은 `grouping={false}`다.
- **부품이 화면에서 사라지면 초안도 사라진다.** blur가 오지 않는다. 단축키로 칸을 없애는 화면은 먼저 blur를 부른다.

### 키보드와 조합 입력

| 키 | 동작 |
| --- | --- |
| ↑ · ↓ | 초안을 `step`만큼 바꾸고 `min`·`max`에서 멈춘다. 확정은 blur·Enter에 한 번. 빈 칸은 0에서 시작한다. 읽을 수 없는 글자면 아무 일도 없다. 올렸다 내려 확정된 값으로 돌아오면 초안이 아니다 |
| Enter | 확정. 폼 안이면 확정한 뒤 제출된다. 오류면 `noValidate` 폼도 제출하지 않는다 |
| Escape | 초안이나 오류가 있으면 확정된 값으로 되돌리고 `preventDefault`한다. 없으면 건드리지 않는다 |
| Shift·PageUp·Home 등 | 넣지 않는다. Shift+화살표와 Home은 글자 선택과 이동이다 |

- **화살표가 바로 확정하지 않는 이유**: 누르고 있으면 이미지 다시 그리기, 되돌리기 기록, 목록 조회가 매번 일어난다. 지금 이미지 편집기도 초안만 바꾼다. 소수 오차는 `step` 자릿수로 맞춘다(0.1에서 두 번 올리면 0.3).
- **Escape와 Dialog**: `internal/dialog-stack.ts:149`가 `defaultPrevented`인 Escape를 무시한다. 첫 Escape는 되돌리고 다음 Escape가 창을 닫는다. 전파는 막지 않는다. 앱의 창 전역 단축키도 `defaultPrevented`를 보면 된다(이미지 편집기는 이미 본다).
- **조합 중**(`isComposing`, `keyCode 229`)에는 Enter·Escape·화살표를 무시한다. 한글 자판으로 친 글자는 화면에 남고 확정할 때 오류로 알린다. 치는 도중에 글자를 막으면 조합이 깨진다.

### 낭독

- **`role="spinbutton"`을 쓰지 않는다.** React Aria도 "we can't focus a spin button with VO"라는 주석과 함께 role을 지우고 글자 입력으로 둔다(`useNumberField`). 범위는 읽히지 않으므로 필요하면 `Field.Description`에 적는다.
- 화살표로 바뀐 값과 고친 값은 화면에 안 보이는 `role="status"`로 알린다. 고친 값은 칸을 떠난 뒤에 읽히므로 "고친 값 50,000"처럼 적는다. 앱이 고친 값을 거절하면 알리지 않고, 늦게 받아들이면 그때 알린다.
- 오류는 `role="alert"`이고 `aria-invalid`·`aria-describedby`로 이어진다. `Field.Description`과 함께 읽힌다. Field 밖이나 `Field.Set` 안에서도 같다.
- `suffix`는 이름에 들어가지 않는다. 단위가 중요하면 라벨에도 적는다(TextField와 같음).

### 폼

- **저장은 폼 제출로 한다.** 오류인 칸은 `setCustomValidity`로 제출을 막고, 브라우저가 그 칸으로 포커스를 옮긴다(화면 확인). `noValidate` 폼이나 폼이 아닌 버튼은 앱이 `input.validity.customError`를 확인해야 한다. 그러지 않으면 **마지막으로 확정한 값이 저장된다**(화면 확인).
- **blur 없이 제출하면 옛 값이 간다.** 코드로 `requestSubmit()`을 부르거나 `mousedown`을 막는 버튼이 그렇다. 먼저 blur를 부른다. 칸 안의 Enter(Cmd·Ctrl 포함)는 확정이 먼저다.
- `required`인데 처음부터 빈 칸은 `TextField`처럼 브라우저가 막고 브라우저의 문구를 보인다. `noValidate` 폼이면 앱이 확인한다. 이 칸은 `customError`가 아니라 `valueMissing`이라 `validity.valid`나 값이 `null`인지로 찾는다.
- 저장 버튼을 누르면 blur가 먼저라 클릭 처리기는 새 값을 본다. 확정 전이라 꺼져 있던 저장 버튼도 첫 클릭에 눌린다(둘 다 Chromium·WebKit 확인).
- `name`은 숨은 input이 확정된 수를 쉼표 없이 싣는다. 비었으면 `""`이고 `disabled`면 싣지 않는다.
- `reset`은 초안과 오류를 버리고, 비제어면 `defaultValue`로 돌아간다. 제어 값은 앱 몫이다. 칸이 폼 밖에 있고 `form`으로만 이었으면 `reset`을 따르지 않는다(DDS의 다른 폼 부품과 같다).
- `required`는 `Field.Root required`도 따른다.

### 확정 전에 단축키를 누르거나 대상을 바꿀 때

`registerFlush` 같은 등록 prop은 두지 않는다. 포커스를 한 번 빼면 확정된다.

```tsx
const saveLatest = useEffectEvent(() => save());

const el = document.activeElement;
if (el instanceof HTMLInputElement) {
  flushSync(() => el.blur());       // onValueChange가 여기서 불리고 화면까지 갱신된다
  el.focus({ preventScroll: true });
}
const unread = [...root.querySelectorAll("input")].find((input) => input.validity.customError);
if (unread) unread.focus();
else saveLatest();
```

- **`save()`를 바로 부르면 안 된다.** 지금 도는 처리기가 붙잡은 `save`는 blur 전의 값을 본다. 처리기 자체가 `useEffectEvent`여도 같다(시험으로 확인: 42를 쳤는데 5가 저장됨). 위처럼 따로 둔 effect event나 ref로 최신 값을 읽는다.
- **`checkValidity()`가 아니라 `validity.customError`를 본다.** `checkValidity()`는 옆에 있는 `type="url"`·`required` 칸까지 새로 막는다.

- **값이 밖에서 바뀌면** 초안과 오류를 버리고 새 값을 보인다(DatePicker와 같음).
- **같은 칸을 다른 대상에 다시 쓰면** `key={대상 id}`를 준다. 두 대상의 값이 같으면 부품은 대상이 바뀐 것을 모른다. `key`가 바뀌면 input이 새로 생겨 **포커스를 잃는다.** 칸에 포커스가 있는 채로 바꾸면 앱이 포커스를 옮긴다. 형제끼리 같은 `key`를 주면 안 된다.
- **대상을 `pointerdown`에서 바꾸는 화면**은 바꾸기 전에 위처럼 blur를 부른다. `pointerdown`은 blur보다 먼저라 A에 친 값이 B에 들어간다(화면 확인). `click`에서 바꾸면 문제가 없다.

### 모양과 환경

- 크기·모바일 밀도·고대비·포커스 테두리는 TextField 그대로다. 숫자는 시작 쪽 정렬이다.
- **화면 키보드**: `min`이 0 이상이면 정수는 `numeric`, 소수는 `decimal`. 음수가 될 수 있으면 지정하지 않아 일반 자판이 뜬다. iPhone 숫자판에는 빼기 키가 없다. `type="number"`에서 뜨던 숫자 자판이 이 칸에서는 한글 자판으로 바뀔 수 있다(실기기 미확인). `inputMode`로 덮어쓸 수 있다.
- **SSR**: 쉼표 표기를 `en-US`로 고정해 서버와 브라우저가 같다. 한국어와 영어의 표기는 같다. 쉼표를 소수점으로 쓰는 언어는 지원하지 않는다.
- **RTL**: 새 규칙이 없다. 음수의 빼기표가 숫자 뒤쪽에 보일 수 있다(추정). RTL 화면이 생기면 본다.
- **스크롤 영역**: 낭독용 요소는 `position: fixed`다. `absolute`면 스크롤 영역 안의 칸이 페이지 높이를 늘린다(화면 확인).
- **놓는 자리**: 오류 문구는 입력의 바로 다음 형제다. 가로로 늘어놓은 줄에서는 `Field.Root`로 감싸야 문구가 입력 아래에 온다.

## React Aria를 쓰지 않는 이유

`react-aria/useNumberField`와 `react-stately/useNumberFieldState`가 이미 의존성에 있다. 크기는 이렇게 쟀다(esbuild 압축, react 제외, 이 두 훅만 묶었을 때).

| | React Aria | 자체 구현 |
| --- | --- | --- |
| 크기 | 56KB(gzip 19KB) | TextField 위에 4.0KB(gzip 1.7KB) |
| 읽을 수 없는 글자 | 확정할 때 이전 값으로 조용히 되돌린다 | 오류로 남긴다 |
| 범위 밖 | 가까운 값으로 고친다(기본) | 가까운 값으로 고치고 낭독한다 |
| Escape 되돌리기 | 없다 | 있다 |
| 휠 | 포커스한 채면 값이 바뀐다(`isWheelDisabled`로 끔) | 안 바뀐다 |

달력을 이미 쓰는 앱에서는 겹치는 코드만큼 차이가 준다. 그래도 읽을 수 없는 글자를 오류로 남기려면 상태 훅을 덮어써야 한다. 언어별 숫자 체계가 필요해지면 다시 본다.

## 재사용할 기존 코드와 새 코드

경로는 `packages/react/src/` 기준이다.

| 기존 코드 | 쓰임 |
| --- | --- |
| `text-field/TextField.tsx:55-143` | 입력, 크기, 장식, Field 연결. 고치지 않는다 |
| `field/field-context.ts:37` `markFieldControl` | 직접 준 `id`를 서버 렌더부터 라벨이 가리킨다 |
| `field/field.css`의 `.dds-field__error-message` | 오류 문구 모양 |
| `internal/use-controllable-state.ts:11` · `internal/merge-refs.ts` | 제어/비제어, ref |
| `internal/select-form.tsx:48` `useFormReset` | reset |
| `date-picker/picker/use-picker-state.ts` | 다른 창 이동 구분과 "손을 뗀 뒤" 처리의 본보기. 코드는 달력 창에 묶여 있어 공유하지 않는다 |

| 새로 쓰는 것 | 내용 |
| --- | --- |
| `number-field/NumberField.tsx` | 초안·오류 상태, 확정, 키 처리, 숨은 input |
| `number-field/number.ts` | `parseNumber`·`fitNumber`·`formatNumber` 순수 함수 |
| `number-field/number-field.css` | 낭독용 숨김 클래스(`code-block/code-block.css`와 같은 관례) |
| `package.json` exports, `src/index.ts`(감독), 스토리, `skill-src/number-field.tsx`, changeset(minor), `docs/INDEX.md` | |
| `skill-src/text-field.tsx:64` | `type="number"` 예제를 NumberField 안내로 바꾼다. 타입에서는 빼지 않는다 |

## dg-studio에서 바꾼 모습

이 작업에서는 dg-studio를 고치지 않는다. 아래는 바꿀 때의 본보기다. `NumberInput`과 환불 칸은 타입 검사를 통과했고, 화면과 e2e는 확인하지 않았다. 이미지 편집기는 125줄이 10줄 안팎으로 줄고 주문 목록의 `AmountField` 33줄이 없어진다.

**이미지 편집기.** `editor.tsx:143-267`이 아래로 준다. 사용처 11곳은 `registerFlush`·`registerComposingCheck` 두 줄만 지우고 **`resetKey`는 그대로 둔다.** 사용처에서 `resetKey=`를 `key=`로 바꾸면 안 된다. 자르기 네 칸이 모두 `crop-0`이라 형제끼리 `key`가 겹치고, 크기 칸은 이미 `key={axis}`를 쓴다.

```tsx
function NumberInput({ label, resetKey, onChange, ...props }: NumberInputProps) {
  return (
    <Field.Root>
      <Field.Label>{label}</Field.Label>
      <NumberField key={resetKey} required grouping={false} min={0} {...props} onValueChange={(n) => n !== null && onChange(n)} />
    </Field.Root>
  );
}

const flushPendingFields = useCallback((): boolean => {
  const el = document.activeElement;
  if (el instanceof HTMLInputElement && el.type === "text") {
    el.blur();
    el.focus({ preventScroll: true });
  }
  const inputs = activeScopeRef.current?.querySelectorAll("input") ?? [];
  return ![...inputs].some((input) => input.validity.customError);
}, []);
```

- 여기서는 `getLatestState()`가 ref를 읽으므로 `flushSync`가 필요 없다. `type === "text"`는 슬라이더의 `onBlur`(적용)를 건드리지 않으려는 것이다.
- **포커스**: 크기 칸에서 Escape로 취소하면 `cancel()`이 `fieldResetCount`를 올려 칸이 새로 생기고 포커스가 사라진다. 지금은 남는다. 그 Escape 가지(`editor.tsx:686-692`)에서 이미 있는 `focusWorkspaceViewport()`를 부른다.
- 지우는 것: 초안 관리, `parseNumberDraft`(`lib/image-editor/session-logic.ts:64-76`)와 그 시험, 등록 목록. `createCompositionGuard`는 글 입력이 쓰므로 남는다. 확정 시점을 정하는 `flushPendingFields()` 호출들도 남는다.
- 픽셀 칸이므로 쉼표를 끈다.
- 달라지는 것: 범위를 넘기면 오류 문구 대신 가까운 값이 들어간다. 소수 자릿수 반올림은 지금과 같고, 정수 칸에 12.5를 치면 이제 13이 저장된다. 브라우저의 작은 위아래 화살표와 휠 변경이 없어진다. 문구 말투가 "입력하세요"가 된다.

**주문 목록.** `AmountField`(33줄)를 지운다. 주소의 문자열과 숫자를 바꾸는 일은 앱에 남는다.

```tsx
<Field.Root className="la-amount">
  <NumberField size="xsmall" min={0} suffix="원" aria-label="최소 금액" placeholder="최소 금액"
    value={min ? Number(min) : null}
    onValueChange={(n) => setFilter({ min: n === null ? null : String(n) })} />
</Field.Root>
```

- `12,000원`을 통째로 붙여 넣으면 지금은 되지만 앞으로는 오류다("원"은 숫자가 아니다).
- "필터 초기화"를 눌러도 금액이 원래 비어 있었다면 값이 `null` 그대로라 잘못 친 글자와 오류가 남는다. 초기화할 때 바뀌는 `key`를 금액 묶음(`fieldset`)에 준다.
- 주소를 거쳐 값이 돌아오는 동안 옛 값이 잠깐 보일 수 있다(추정. Next가 주소 변경을 늦게 반영하는 경우).

**환불 창.** 금액 칸만 폼으로 묶고 "환불"을 `form`으로 잇는다. **`max`를 주지 않고 범위 검사(`detail.tsx:404-405`)를 앱에 남긴다.** `max={left}`를 주면 잘못 친 큰 금액이 전액 환불로 바뀐 채 바로 제출된다. `min={0}`은 숫자판을 띄우고 음수를 0으로 만들며, 0원은 앱의 검사가 막는다. 화살표는 `onChange`를 부르지 않으므로 `clearError`는 `setAmount`와 함께도 부른다.

```tsx
<form ref={formRef} id={formId} className="la-refund" onSubmit={(e) => { e.preventDefault(); confirm(); }}>
  … <NumberField required min={0} suffix="원" value={amount} onChange={clearError}
    onValueChange={(n) => { setAmount(n); clearError(); }} />
  {fields.amount ? <Field.ErrorMessage>{fields.amount}</Field.ErrorMessage> : null} …
</form>
<MutationAlert error={error} onRetry={() => formRef.current?.requestSubmit()} />
<Button type="submit" form={formId} intent="critical" loading={pending}>환불</Button>
```

- **내용 전체를 `<form>`으로 감싸지 않는다.** `type`이 없는 버튼은 폼 안에서 제출 버튼이다. "닫기"(`DialogClose asChild`)와 "다시 시도"가 환불을 보내게 된다.
- **"다시 시도"도 폼으로 제출한다.** `confirm`을 바로 부르면 잘못 친 금액을 두고 앞서 확정한 금액으로 환불한다.
- 처리 중(`loading`)이면 칸에서 Enter를 눌러도 다시 보내지 않는다(Chromium·WebKit 확인).
- 금액 범위 검사, 사유 검사, 서버가 준 오류, `환불 가능 금액` 안내는 앱에 남는다.

**이력서 편집기**는 바꾸지 않는다(결정 3). ↑↓를 누르며 미리보기를 바로 보는 지금 방식이 남는다. 나중에 바꾼다면 아래를 함께 해야 한다.

- `resume-widget-inspector.tsx`: `TextField type="number"`를 `NumberField required grouping={false}`로 바꾸고, 두 칸을 감싼 `div`에 ``key={`${widget.id}-${profile}`}``를 준다.
- `resume-editor.tsx:415-419` Cmd/Ctrl+S: 위의 blur 묶음과 `saveLatest`. 빠뜨리면 **방금 친 숫자가 빠진 채 저장된다.**
- `save` 첫머리: 속성 패널에 `customError`인 칸이 있으면 그 칸으로 포커스를 옮기고 멈춘다. 빠뜨리면 저장 버튼이 옛 값을 저장한다.
- e2e 두 곳(`tests/e2e/homeground-resume-editor.spec.ts:1559`, `:1591`)은 `fill` 직후 미리보기를 확인하므로 깨진다. `press("Enter")`를 더한다.
- ↑↓를 누르며 미리보기가 바로 바뀌던 것은 없어진다.

## 하지 않는 것

- **증감 버튼.** 네 화면 모두 직접 치는 칸이고, 28px 칸에 넣으면 누르는 자리가 작다. 나중에 더해도 깨지지 않는다.
- 치는 도중 알리는 숫자 콜백, `onError`, 오류 문구 바꾸기(필요하면 DatePicker와 같은 이름 `errorMessages`로 더한다)
- `step` 배수 강제(5 단위 칸에 12를 치는 것은 받는다), Shift·PageUp으로 크게 바꾸기, 휠
- `formatOptions`·`locale`, 통화 기호, 퍼센트 변환, 만·억 읽기, `suffix`와 같은 글자 떼기
- 고쳤다는 안내를 화면에 보이기. 낭독으로만 알린다(결정 1). 필요해지면 문구 자리를 정하고 더한다
- 안전한 정수(약 9천조)를 넘는 수
- 송장 번호·전화번호·우편번호. 앞자리 0이 있는 글자라 `TextField inputMode="numeric"`이 맞다

## 합격 조건

vitest(user-event, 조합과 창 전환 이벤트만 `fireEvent`):

- [x] 치는 동안 `onValueChange`가 불리지 않고 blur·Enter에 한 번 불린다. Enter 뒤 blur가 다시 부르지 않는다. 한 처리기 안에서 blur가 여러 번 와도 한 번이고, 그 사이 앱이 넣은 값을 덮지 않는다. 비우면 `null`이다.
- [x] 범위 밖과 소수 자릿수 초과는 가까운 값으로 고쳐 알리고 `role=status`에 "고친 값 …"이 있다. 고친 값이 이전 값과 같으면 글자만 돌아가고 `onValueChange`는 불리지 않는다.
- [x] `min`·`max`가 `step`보다 잘거나 한쪽만 있어도 고친 값이 범위 안이고 화면과 같다. 안전한 정수를 넘으면 끝값이다.
- [x] 범위가 바뀌어도 손대지 않은 값은 그대로다. 앱이 고친 값을 거절하면 앱의 값을 보이고 알리지 않는다.
- [x] 치는 도중과 포커스할 때 글자가 바뀌지 않고 확정하면 쉼표가 붙는다. `grouping={false}`면 붙지 않는다.
- [x] `1e1`·`3만`·`-`·`10²`는 글자를 남기고 알리지 않는다. 오류가 설명과 함께 `aria-describedby`에 있고, 글자를 고치면 사라진다.
- [x] `1,234,567`, 전각 숫자, 유니코드 빼기표를 읽고 `-0`은 0이다.
- [x] ↑↓는 초안만 바꾸고 `min`·`max`에서 멈추며 0.1 단위에서 오차가 없다. 확정된 값으로 돌아오면 초안이 아니라 Escape 한 번에 Dialog가 닫힌다. `role=status`에 값이 있다. `readOnly`와 수식키는 제외한다.
- [x] 12.4가 12로 보일 때 12를 다시 쳐도 알리지 않는다. -0.04는 `0`으로 보인다.
- [x] 잘못된 글자를 두고 누른 버튼이 값을 비우면, 손을 뗀 뒤 브라우저의 `required` 문구가 오류로 뜨지 않는다.
- [x] 조합 중 Enter·Escape·화살표는 아무것도 바꾸지 않는다.
- [x] Dialog 안에서 초안이 있으면 첫 Escape는 되돌리고 다음 Escape가 닫는다.
- [x] 폼: Enter와 저장 버튼 모두 고친 값을 쉼표 없이 싣는다. 오류면 `noValidate` 폼도 Enter로 제출하지 않는다. reset이 초안·오류를 버리고 `disabled`면 싣지 않는다.
- [x] 단축키 처리기에서 blur한 직후 `validity.customError`가 맞고 최신 값을 읽는다. 포커스가 돌아온다. Dialog 안에서도 같다.
- [x] 폼 밖에서 `form`으로 이은 제출 버튼과 `requestSubmit()`이 오류인 칸에서 막힌다.
- [x] 값이 밖에서 바뀌거나 `key`가 바뀌면 초안을 버린다. SSR·hydration 경고가 없다.

Playwright(`number-field.spec.ts`)·문서:

- [x] 치는 도중 쉼표가 끼지 않고 커서가 그대로다. 친 뒤 바로 저장을 누르면 고친 값이 제출된다.
- [x] 잘못된 글자를 둔 채 바로 아래 버튼을 한 번 눌러도 클릭이 되고, 그 뒤 문구가 보인다. 폼 제출은 막히고 포커스가 칸으로 온다.
- [x] `pointerdown`을 막는 영역을 눌러 blur를 부른 화면에서도 손을 뗀 뒤 오류 문구가 보인다(마우스, 터치). 끌기를 시작하며 떠나면 놓은 뒤 보인다.
- [x] 스크롤 영역 안에 두어도 페이지 높이가 늘지 않는다.
- [ ] StateMatrix 스토리(크기 3종, 오류, 비활성, 읽기 전용, 장식)의 시각 기준. `build:skill`·`check:skill`·`check:subpaths` 통과.
- [ ] `docs/follow-ups.md` 실기기 QA: iPhone·Android 숫자판의 점·빼기 키, 화살표 값·고친 값 낭독(겹쳐 읽는지 포함), 오류 낭독. **iPhone에서 칸을 고친 채 저장 버튼을 바로 눌렀을 때 blur가 먼저 오는지**(안 오면 옛 값이 저장된다).

## 결정

2026-12-24에 사용자가 정했다.

1. **허용 범위를 벗어난 숫자는 가까운 값으로 바꿔 넣는다.** 최대 50,000원인데 500,000을 치면 50,000이 된다. 소수 자릿수를 넘긴 수도 같은 원칙으로 반올림한다. 오류로 남는 것은 숫자로 읽을 수 없는 글자와 비어 있는 필수 칸뿐이다. 추천은 오류를 보이고 값을 그대로 두는 것이었다. 바뀐 것을 모르고 지나칠 수 있어, 되돌릴 수 없는 행동에서 할 일을 "확정" 절과 사용 가이드에 적었다.
2. **쉼표는 기본으로 보인다.** `grouping={false}`로 끈다. 추천은 칸마다 켜는 것이었다.
3. **이력서 편집기의 너비·높이 칸은 바꾸지 않는다.** dg-studio는 이 작업에서 고치지 않는다.

## 확인하지 않은 것

- 스크린리더 낭독과 실제 휴대폰 자판. 화살표 값이 두 번 읽히면 `role=status`를 뺀다.
- 실제 한글 입력기의 조합. Chromium에서 조합을 흉내 낸 것만 확인했다.
- Firefox.
- dg-studio 교체 코드의 실제 화면과 e2e.
