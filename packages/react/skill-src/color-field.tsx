/**
 * @title ColorField
 * @summary `#2b7fff` 같은 색 하나를 받는 입력. 색 코드를 치거나 앞의 네모 칸을 눌러 브라우저의 색 고르기 창에서 고른다.
 *
 * ## 언제 쓰나
 *
 * - 강조색, 글자색, 배경색처럼 사용자가 아무 색이나 정할 수 있을 때.
 * - 비워 두면 기본색을 쓰는 설정.
 *
 * ## 쓰지 말 때
 *
 * - 정해진 색 몇 개 중에서 고르기 — `RadioGroup`이나 `ToggleGroup`.
 * - 투명도가 필요한 색. `#rrggbb`만 다룬다.
 * - 사진 위 툴바처럼 좁은 자리. `medium`은 약 120px(모바일 밀도는 약 140px), `large`는 약 150px이 필요하고 그보다 좁으면 색 코드의 끝이 잘린다. 네모 칸만 떼어 쓸 수 없으니 `<input type="color">`를 쓴다.
 *
 * ## 핵심 API
 *
 * | prop | 값 | 메모 |
 * | --- | --- | --- |
 * | `value`·`defaultValue` | `string \| null` | 소문자 `#rrggbb`. `null`이 빈 칸이다. `undefined`는 비제어라 빈 칸을 뜻하지 않으니 저장값이 없으면 `value={color ?? null}`로 준다 |
 * | `onValueChange` | `(value: string \| null) => void` | 값이 바뀔 때. **고르기 창에서는 고르는 동안 계속**, 친 글자는 칸을 떠나거나 Enter 또는 버튼을 누를 때 한 번 부른다. **값은 여기서 저장한다** |
 * | `onValueCommit` | `(value: string \| null) => void` | 고르기를 마쳤을 때. 최근 색 목록처럼 놓치거나 여러 번 불려도 괜찮은 일에만 쓴다. 저장 버튼의 클릭보다 늦거나 오지 않을 수 있고, Safari는 창을 닫기 전에도 여러 번 부를 수 있다 |
 * | `placeholder` | string | 비웠을 때 쓰이는 기본색(`#2b7fff`)을 준다. 네모 칸도 그 색을 보인다. 색이 아니면 네모 칸은 사선이다 |
 * | `messages` | `{ invalid, required, pick, pickEmpty }` | 부품이 스스로 보이는 문구를 일부만 바꾼다. 앱이 합쇼체이거나 다른 언어일 때 준다. `pick`·`pickEmpty`는 색 고르기 버튼의 이름이다 |
 * | 나머지 | `TextField`와 같다 | `size`·`variant`·`suffix`·`disabled`·`readOnly`·`required`·`name`. `prefix`는 받지 않는다. `ref`는 글자 칸이고 `onChange`는 글자를 칠 때만 불린다 |
 *
 * - `#` 생략, 대문자, 앞뒤 공백, 3자리(`#abc`)를 읽어 `#aabbcc`로 고친다. 투명도가 붙은 4·8자리와 `red` 같은 이름은 읽지 못한다.
 * - 비우면 `null`이다. `required`면 오류다.
 * - 읽지 못한 글자와 값을 지운 필수 칸은 부품이 스스로 오류 문구를 그린다. 그동안 같은 `Field.Root`의 `Field.ErrorMessage`는 보이지 않는다. 글자는 남고 `onValueChange`는 불리지 않는다. 오류 문구는 입력 바로 다음 형제이므로 가로로 늘어놓을 때는 칸마다 `Field.Root`로 감싼다.
 * - 고르기 창에서 취소하면 창을 열기 전 값으로 돌아간다. 비어 있었으면 다시 빈 칸이다. 그래서 빈 칸에서는 창에 처음 보이는 색을 고를 수 없다. 그 색을 직접 지정하려면 글자로 친다.
 * - 값이 밖에서 바뀌면 치던 글자를 버린다. 같은 칸을 다른 대상에 다시 쓰면 `key={대상 id}`를 준다. 초기화할 값이 지금 값과 같으면(`null` 포함) 치던 글자가 남으니, 초기화할 때 `key`도 바꾼다.
 *
 * ## 저장
 *
 * - 버튼을 누르면 포커스가 칸에 남아 있어도 `onClick`과 제출보다 먼저 친 색이 정해진다.
 * - 폼 제출로 저장하면 읽지 못한 글자가 있을 때 브라우저가 막고 그 칸으로 포커스를 옮긴다. `name`을 주면 `#rrggbb`가, 비었으면 빈 문자열이 실린다. 폼이 아닌 버튼이나 `noValidate` 폼은 먼저 `ref`의 `validity.valid`를 확인한다.
 * - "변경됨" 표시는 "치는 중이거나 값이 저장한 값과 다르다"로 계산한다. 치는 중은 `onChange`에서 켜고, `onValueChange`, 초기화, 저장, `onBlur`, `onKeyDown`의 Escape(한글 조합 중은 제외)에서 끈다. 버튼을 눌러 정해져도 값이 그대로면 `onValueChange`가 오지 않는다. 저장과 `onBlur`에서 `validity.customError`면 켜 둔다. `onBlur`는 다른 창으로 갈 때도 온다. `document.activeElement`가 아직 그 칸이면 켜 둔다.
 * - 저장 단축키는 [NumberField](number-field.md)의 `SaveShortcut`처럼 만든다. 포커스가 네모 칸에 있을 수 있으니 오류는 글자 칸의 `ref`로 확인한다.
 * - 고르는 동안 `onValueChange`가 수십 번 불린다. 서버 저장은 앱이 늦춰서 모아 보내고, 되돌리기 기록도 앱이 묶는다.
 *
 * ## 접근성
 *
 * - `Field.Label`이나 `aria-label`이 필요하다. 라벨은 글자 칸을 가리키고, 네모 칸의 이름은 "강조색 색 고르기"가 된다.
 * - 비웠을 때 무엇이 되는지는 `Field.Description`에 적는다. 네모 칸만 봐서는 지정한 색과 기본색이 구분되지 않는다.
 */
import { Button } from "@dg-design/react/button";
import { ColorField } from "@dg-design/react/color-field";
import { Field } from "@dg-design/react/field";
import * as React from "react";

/** 비우면 기본색 — placeholder로 기본색을 보이고, 저장값에는 null을 둔다 */
export function AccentColor() {
  const [accent, setAccent] = React.useState<string | null>(null);
  return (
    <Field.Root>
      <Field.Label>강조색</Field.Label>
      <ColorField name="accent" placeholder="#2b7fff" value={accent} onValueChange={setAccent} />
      <Field.Description>비워 두면 기본색 #2b7fff를 씁니다.</Field.Description>
    </Field.Root>
  );
}

/** 최근 색 — 값은 onValueChange로, 목록만 onValueCommit으로 바꾼다. 여러 번 불려도 같은 색은 하나만 남는다 */
export function RecentColors() {
  const [color, setColor] = React.useState<string | null>("#112233");
  const [recent, setRecent] = React.useState<string[]>(["#112233"]);
  return (
    <div style={{ display: "grid", gap: "var(--dds-space-field-gap)" }}>
      <Field.Root required>
        <Field.Label>글자색</Field.Label>
        <ColorField
          value={color}
          onValueChange={setColor}
          onValueCommit={(next) => {
            if (next) setRecent((prev) => [next, ...prev.filter((other) => other !== next)].slice(0, 4));
          }}
        />
      </Field.Root>
      <div role="group" aria-label="최근 글자색" style={{ display: "flex", gap: "var(--dds-dimension-x1)" }}>
        {recent.map((item) => (
          <Button key={item} type="button" intent="neutral" variant="outline" size="xsmall" onClick={() => setColor(item)}>
            {item}
          </Button>
        ))}
      </div>
    </div>
  );
}
