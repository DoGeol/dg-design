/**
 * @title RadioGroup
 * @summary 서로 배타적인 소수의 선택지 중 하나를 고른다. 기본 점 모양과 segmented(탭 모양) 두 가지.
 *
 * ## 언제 쓰나
 *
 * - 2~4개 선택지 중 하나이고 모두 화면에 보여도 될 때.
 * - 보기 방식 전환처럼 짧은 선택지는 `variant="segmented"`.
 * - 폼 제출 값은 `name`으로 실린다.
 *
 * ## 쓰지 말 때
 *
 * - 선택지가 5개부터는 `Select`.
 * - 여러 개 선택은 `Checkbox` 또는 `MultiSelect`.
 * - 켜기/끄기 하나는 `Switch`.
 * - 목록이나 표의 행 안에서 역할이나 상태처럼 값 하나를 바꾸는 자리는 `DropdownMenu.RadioGroup`.
 *
 * ## 핵심 API
 *
 * | 부품 | 주요 prop | 메모 |
 * | --- | --- | --- |
 * | `RadioGroup.Root` | `value`·`defaultValue`·`onValueChange`·`name`·`disabled` | `value`가 있으면 controlled |
 * | `RadioGroup.Root` | `orientation`(`vertical` 기본·`horizontal`)·`variant`(`default`·`segmented`)·`size`(`xsmall` 28·`small` 32·`medium` 40·`large` 48)·`motion`(`auto`·`none`) | `size`는 segmented에만 적용. Button·TextField와 이름이 같으면 높이도 같다. segmented는 항상 horizontal |
 * | `RadioGroup.Item` | `value`(필수)·`disabled`·`children` | children이 라벨. `className`·`style`·`hidden`은 라벨까지 감싼 바깥 요소에 붙는다 |
 *
 * 가로 기본형은 좁으면 다음 줄로 넘어간다. `TextField`처럼 폭을 다 차지하는 입력과 flex 한 줄에 두면 자리가 있어도 눌려 접히므로 Root에 `style={{ flexShrink: 0 }}`을 준다. segmented는 넘치면 안에서 가로로 스크롤되고 선택한 항목이 보이게 따라간다 — 앱에서 스크롤 래퍼를 따로 만들지 않는다.
 *
 * ## 접근성
 *
 * - Root가 `role="radiogroup"`이다. `Field.Root` 안에 두면 `Field.Label`이 그룹 이름이 된다. 밖이면 `aria-label`을 준다. `Field.Root`의 `required`는 그룹과 각 항목에 걸린다.
 * - 방향키로 항목 사이를 이동한다(네이티브 radio 동작). "기타" 옆에 둔 입력 칸의 방향키는 막지 않는다.
 * - 항목마다 보이는 라벨(`children`)을 둔다.
 */
import { Field } from "@dg-design/react/field";
import { RadioGroup } from "@dg-design/react/radio-group";
import * as React from "react";

/** Field 안의 기본 RadioGroup — uncontrolled */
export function WithField() {
  return (
    <Field.Root>
      <Field.Label>알림 주기</Field.Label>
      <RadioGroup.Root name="digest" defaultValue="daily">
        <RadioGroup.Item value="realtime">실시간</RadioGroup.Item>
        <RadioGroup.Item value="daily">하루 한 번</RadioGroup.Item>
        <RadioGroup.Item value="off" disabled>
          받지 않음
        </RadioGroup.Item>
      </RadioGroup.Root>
      <Field.Description>언제든 설정에서 바꿀 수 있습니다.</Field.Description>
    </Field.Root>
  );
}

/** segmented — 보기 방식 전환 (controlled) */
export function Segmented() {
  const [view, setView] = React.useState("list");
  return (
    <RadioGroup.Root
      aria-label="보기 방식"
      variant="segmented"
      orientation="horizontal"
      value={view}
      onValueChange={setView}
    >
      <RadioGroup.Item value="list">목록</RadioGroup.Item>
      <RadioGroup.Item value="grid">격자</RadioGroup.Item>
      <RadioGroup.Item value="board">보드</RadioGroup.Item>
    </RadioGroup.Root>
  );
}

/** 오류 상태 — ErrorMessage를 그리면 켜진다 */
export function WithError({ missing = true }: { missing?: boolean }) {
  return (
    <Field.Root>
      <Field.Label>결제 방식</Field.Label>
      <RadioGroup.Root name="payment">
        <RadioGroup.Item value="card">카드</RadioGroup.Item>
        <RadioGroup.Item value="transfer">계좌이체</RadioGroup.Item>
      </RadioGroup.Root>
      {missing ? <Field.ErrorMessage>결제 방식을 선택해 주세요.</Field.ErrorMessage> : null}
    </Field.Root>
  );
}
