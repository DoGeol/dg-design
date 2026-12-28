/**
 * @title NumberField
 * @summary 금액·수량·각도처럼 값이 숫자인 한 줄 입력. 칸을 떠나거나 Enter 또는 버튼을 누르면 값이 정해진다.
 *
 * ## 언제 쓰나
 *
 * - 금액, 수량, 너비, 각도처럼 계산하거나 비교할 숫자를 직접 칠 때.
 * - 범위(`min`·`max`)나 소수 자릿수(`step`)가 정해진 값.
 *
 * ## 쓰지 말 때
 *
 * - 전화번호·우편번호·송장 번호 — `TextField inputMode="numeric"`. 앞자리 0이 있는 글자다.
 * - 대략의 크기를 끌어서 고르기 — `Slider`.
 * - 날짜와 시각 — `DatePicker`.
 *
 * ## 핵심 API
 *
 * | prop | 값 | 메모 |
 * | --- | --- | --- |
 * | `value`·`defaultValue` | `number \| null` | `null`이 빈 칸이다. `undefined`는 비제어라 빈 칸을 뜻하지 않는다. `NaN`은 주지 않는다 |
 * | `onValueChange` | `(value: number \| null) => void` | 값이 확정될 때만 부른다. 치는 도중과 화살표를 누르는 동안에는 부르지 않는다 |
 * | `min`·`max` | number | 확정할 때 벗어난 수를 가까운 쪽으로 고친다. 손대지 않은 값은 고치지 않는다. `min`이 0 이상이면 휴대폰에서 숫자판이 뜬다 |
 * | `step` | number, 기본 `1` | ↑↓로 바뀌는 크기이자 소수 자릿수. `0.1`이면 한 자리로 반올림하고 `1`이면 정수로 만든다. `step`의 배수로 맞추지는 않는다 |
 * | `grouping` | boolean, 기본 `true` | 확정된 값을 `1,234,567`로 보인다. **연도·픽셀·번호처럼 끊어 읽지 않는 수는 `grouping={false}`로 끈다** |
 * | `messages` | `{ invalid, required, corrected }` | 부품이 스스로 보이는 문구를 일부만 바꾼다. 앱이 합쇼체이거나 다른 언어일 때 준다. `corrected`는 고친 값을 받아 스크린리더용 안내를 돌려주는 함수다 |
 * | 나머지 | `TextField`와 같다 | `size`·`variant`·`prefix`·`suffix`·`placeholder`·`disabled`·`readOnly`·`required`·`name`. `ref`는 보이는 input이고 `onChange`는 치는 대로 불리는 input 이벤트다 |
 *
 * - 쉼표, 공백, 전각 숫자, 표에서 복사한 빼기표(−)를 읽는다. 쉼표는 늘 천 단위 구분이라 "3,5"는 35다. "3만"·"12,000원"·"1e3"·"10²"은 읽지 못한다.
 * - 읽지 못한 글자와 값을 지운 필수 칸은 부품이 스스로 오류 문구를 그린다. 그동안 같은 `Field.Root`의 `Field.ErrorMessage`는 보이지 않는다. 글자는 남고 `onValueChange`는 불리지 않는다. 처음부터 빈 필수 칸은 `TextField`처럼 브라우저가 제출을 막고 브라우저의 문구를 보인다. 오류 문구는 입력 바로 다음 형제이므로 가로로 늘어놓을 때는 칸마다 `Field.Root`로 감싼다.
 * - ↑↓는 글자만 바꾸고 칸을 떠나거나 Enter를 누를 때 확정한다. Escape는 치던 글자를 되돌린다. Dialog 안에서는 다음 Escape가 창을 닫는다.
 * - 값이 밖에서 바뀌면 치던 글자를 버린다. 같은 칸을 다른 대상에 다시 쓰면 `key={대상 id}`를 준다. 초기화할 값이 지금 값과 같으면(`null` 포함) 치던 글자가 남으니, 초기화할 때 `key`도 바꾼다.
 *
 * ## 저장
 *
 * - **고친 값이 그대로 저장된다.** 최대 50,000원인데 500,000을 치고 바로 저장을 누르면 50,000이 제출된다. 안내 문구는 없다. 그래서 환불·송금의 한도처럼 고치면 안 되는 한계는 `max`로 주지 않고, 앱이 검사해 `Field.ErrorMessage`로 알린다(아래 `RefundAmount`).
 * - 버튼을 누르면 포커스가 칸에 남아 있어도 `onClick`과 제출보다 먼저 값이 정해진다.
 * - 저장은 폼 제출로 한다. 읽지 못한 글자가 있으면 브라우저가 제출을 막고 그 칸으로 포커스를 옮긴다. `name`을 주면 쉼표 없는 숫자가 실린다. 폼이 아닌 버튼이나 `noValidate` 폼은 먼저 `input.validity.valid`를 확인한다. 읽지 못한 글자가 있으면 옛 값이 저장되기 때문이다. `validity.customError`는 읽지 못한 글자와 값을 지운 필수 칸만 찾고, 처음부터 빈 필수 칸은 찾지 못한다.
 * - "변경됨" 표시는 "치는 중이거나 값이 저장한 값과 다르다"로 계산한다. 치는 중은 `onChange`에서 켜고, `onValueChange`, 초기화, 저장, `onBlur`, `onKeyDown`의 Escape(한글 조합 중은 제외)에서 끈다. 버튼을 눌러 정해져도 값이 그대로면 `onValueChange`가 오지 않는다. 저장과 `onBlur`에서 `validity.customError`면 켜 둔다. `onBlur`는 다른 창으로 갈 때도 온다. `document.activeElement`가 아직 그 칸이면 켜 둔다.
 * - 저장 단축키는 클릭이 아니므로 저장하기 전에 칸에서 포커스를 뺐다가 되돌린다. 빼지 않으면 방금 친 숫자가 빠지고, 되돌리지 않으면 키보드 위치를 잃는다(아래 `SaveShortcut`). 폼 전체는 [폼 저장하기](guides/save-form.md)를 따른다.
 *
 * ## 접근성
 *
 * - `Field.Label`이나 `aria-label`이 필요하다. `suffix`의 단위는 이름에 들어가지 않으니 중요하면 라벨에도 적는다.
 * - 범위는 낭독되지 않는다. 한계는 `Field.Description`에 "1원부터 50,000원까지"처럼 적는다.
 * - 고친 값과 ↑↓로 바뀐 값은 부품이 화면에 안 보이는 `role="status"`로 알린다.
 */
import { Button } from "@dg-design/react/button";
import { Dialog } from "@dg-design/react/dialog";
import { Field } from "@dg-design/react/field";
import { NumberField } from "@dg-design/react/number-field";
import * as React from "react";

/** 금액 — 한도를 max로 주지 않고 오류로 알린다. 되돌릴 수 없으니 확인 창에서 금액을 다시 보여 준다 */
export function RefundAmount({ left = 50_000, onRefund }: { left?: number; onRefund?: (amount: number) => void }) {
  const [amount, setAmount] = React.useState<number | null>(left);
  const [confirming, setConfirming] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const limit = `1원부터 ${left.toLocaleString("ko-KR")}원까지 환불할 수 있습니다.`;
  const wrong = amount !== null && (amount < 1 || amount > left);
  return (
    <form
      style={{ display: "grid", gap: "var(--dds-space-field-gap)" }}
      onSubmit={(event) => {
        event.preventDefault();
        if (wrong) inputRef.current?.focus();
        else setConfirming(true);
      }}
    >
      <Field.Root required>
        <Field.Label>환불 금액</Field.Label>
        <NumberField ref={inputRef} name="amount" min={0} suffix="원" value={amount} onValueChange={setAmount} />
        {/* 설명 자리에 오류를 보여야 누르던 버튼이 밀리지 않는다. */}
        {wrong ? <Field.ErrorMessage>{limit}</Field.ErrorMessage> : <Field.Description>{limit}</Field.Description>}
      </Field.Root>
      <Button type="submit">환불하기</Button>
      <Dialog.Root open={confirming} onOpenChange={setConfirming}>
        <Dialog.Overlay />
        <Dialog.Content role="alertdialog">
          <Dialog.Title>{amount?.toLocaleString("ko-KR")}원을 환불할까요?</Dialog.Title>
          <Dialog.Description>환불하면 되돌릴 수 없습니다.</Dialog.Description>
          <Dialog.Actions>
            <Dialog.Close asChild>
              <Button type="button" autoFocus intent="neutral" variant="weak">
                취소
              </Button>
            </Dialog.Close>
            <Dialog.Close asChild>
              <Button type="button" intent="critical" onClick={() => amount !== null && onRefund?.(amount)}>
                환불
              </Button>
            </Dialog.Close>
          </Dialog.Actions>
        </Dialog.Content>
      </Dialog.Root>
    </form>
  );
}

/** 끊어 읽지 않는 수는 쉼표를 끄고, 소수는 step으로 자릿수를 정한다 */
export function YearAndAngle() {
  return (
    <div style={{ display: "flex", gap: "var(--dds-space-field-gap)" }}>
      <Field.Root>
        <Field.Label>제작 연도</Field.Label>
        <NumberField grouping={false} min={1900} max={2100} defaultValue={2026} suffix="년" />
      </Field.Root>
      <Field.Root>
        <Field.Label>너비</Field.Label>
        <NumberField grouping={false} min={1} defaultValue={1920} suffix="px" />
      </Field.Root>
      <Field.Root>
        <Field.Label>회전 각도</Field.Label>
        <NumberField min={-180} max={180} step={0.1} defaultValue={12.5} suffix="°" />
      </Field.Root>
    </div>
  );
}

/** 저장 단축키 — 포커스를 한 번 빼서 치던 숫자를 확정하고, 최신 값을 ref로 읽는다 */
export function SaveShortcut({ onSave }: { onSave?: (width: number | null) => void }) {
  const [width, setWidth] = React.useState<number | null>(320);
  const latest = React.useRef(width);
  return (
    <div
      onKeyDown={(event) => {
        if (event.key !== "s" || !(event.metaKey || event.ctrlKey)) return;
        event.preventDefault();
        const input = event.target as HTMLInputElement;
        input.blur();
        input.focus({ preventScroll: true });
        // 처리기가 붙잡은 width는 blur 전의 값이라 ref로 읽는다.
        if (!input.validity.customError) onSave?.(latest.current);
      }}
    >
      <Field.Root>
        <Field.Label>카드 너비</Field.Label>
        <NumberField
          grouping={false}
          min={1}
          max={1200}
          suffix="px"
          value={width}
          onValueChange={(next) => {
            latest.current = next;
            setWidth(next);
          }}
        />
        <Field.Description>Ctrl+S로 저장합니다.</Field.Description>
      </Field.Root>
    </div>
  );
}
