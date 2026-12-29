/**
 * @title TextField
 * @summary 한 줄 텍스트 입력. 이메일·비밀번호·검색 등 type과 앞뒤 장식(prefix·suffix)을 지원한다.
 *
 * ## 언제 쓰나
 *
 * - 이름, 이메일, 검색어 같은 한 줄 입력.
 * - 전화번호·우편번호·송장 번호처럼 앞자리 0이 있는 번호는 `inputMode="numeric"`을 준다.
 * - 단위·아이콘이 붙는 입력은 `prefix`·`suffix`.
 * - 모바일 밀도 앱은 `variant="box"|"line"`으로 모양을 바꾼다.
 *
 * ## 쓰지 말 때
 *
 * - 여러 줄 입력은 `TextArea`.
 * - 시각은 `TimeField`, 날짜는 `DatePicker`.
 * - 금액·수량·크기처럼 값이 숫자면 `NumberField`. `type="number"`는 붙여넣은 "3만"을 경고 없이 3으로 바꾸고 쉼표를 보일 수 없다.
 * - `#2b7fff` 같은 색 코드는 `ColorField`.
 * - 정해진 목록에서 고르기는 `Select`, 날짜는 `DatePicker`.
 * - 파일은 `FileInput`.
 *
 * ## 핵심 API
 *
 * | prop | 값 | 메모 |
 * | --- | --- | --- |
 * | `type` | `text`(기본) · `email` · `password` · `tel` · `url` · `search` · `number` | 숫자는 `number` 대신 `NumberField`를 쓴다 |
 * | `size` | `xsmall`(28) · `small`(32) · `medium`(40, 기본) · `large`(48) | Button과 이름이 같으면 높이도 같다. `xsmall`·`small`은 데스크톱 표 툴바·필터 줄에 쓴다. 모바일 밀도에서는 둘 다 `medium`(56)으로 그린다(16px 미만 입력은 iOS가 확대). `large`는 모바일 밀도에서 52라 `medium`보다 낮다. 모바일 화면은 `medium`을 쓴다 |
 * | `variant` | `outline`(기본) · `box` · `line` | `box`·`line`은 `[data-dds-density="mobile"]` 안에서만 적용된다 |
 * | `prefix`·`suffix` | ReactNode | 둘 중 하나라도 넘기면(값이 `null`·`undefined`여도) wrapper가 생긴다. `className`·`style`은 wrapper에, `ref`와 나머지 prop은 input에 붙는다. 글자만 있는 장식은 전체 폭의 60%를 넘으면 말줄임되니 긴 안내는 `Field.Description`에 둔다. 입력 도중 나타나는 장식은 `suffix={value ? <지우기 버튼> : null}`처럼 prop을 늘 넘긴다. prop 자체를 넣고 빼면 input이 다시 마운트돼 포커스와 값을 잃는다 |
 * | `value`·`defaultValue`·`onChange`·`name`·`placeholder`·`disabled`·`readOnly` | input 표준 | |
 *
 * ## 접근성
 *
 * - `Field.Root` 안에 두면 `Field.Label`·설명·오류가 자동 연결된다. Field 밖에서는 `aria-label`을 준다.
 * - 필수 입력은 `Field.Root required`로 표시한다. 라벨에 `*`가 붙고 input에 `required`가 전달된다.
 * - 오류는 `Field.ErrorMessage`를 렌더하면 켜진다(`aria-invalid` 자동). placeholder는 라벨을 대신하지 못한다.
 * - `prefix`·`suffix`가 아이콘이면 `aria-hidden`, 단위 텍스트면 라벨이나 설명에도 단위를 적는다.
 */
import { Field } from "@dg-design/react/field";
import { TextField } from "@dg-design/react/text-field";
import * as React from "react";

/** Field 안의 기본 입력 — controlled, 오류 표시 */
export function WithFieldError() {
  const [email, setEmail] = React.useState("");
  const invalid = email.length > 0 && !email.includes("@");
  return (
    <Field.Root>
      <Field.Label>이메일</Field.Label>
      <TextField
        type="email"
        name="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="name@example.com"
      />
      <Field.Description>알림을 받을 주소입니다.</Field.Description>
      {invalid ? <Field.ErrorMessage>올바른 이메일 형식이 아닙니다.</Field.ErrorMessage> : null}
    </Field.Root>
  );
}

/** 앞뒤 장식 — 고정된 글자와 검색 아이콘. 단위가 붙는 숫자는 `NumberField`에 같은 `suffix`를 준다 */
export function PrefixSuffix() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--dds-space-field-gap)" }}>
      <Field.Root>
        <Field.Label>회사 이메일</Field.Label>
        <TextField defaultValue="dogeol" suffix="@example.com" />
      </Field.Root>
      <TextField
        type="search"
        aria-label="문서 검색"
        placeholder="문서 검색"
        prefix={
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        }
      />
    </div>
  );
}

/**
 * 모바일 밀도 — box·line은 mobile 스코프 안에서만 적용.
 * 여기서는 한 화면에 보이려고 div에 붙였다. 앱에서는 `<html>`에만 붙인다(오버레이는 body에 그려져 하위 밀도를 못 받는다).
 */
export function MobileVariants() {
  return (
    <div
      data-dds-density="mobile"
      style={{ display: "flex", flexDirection: "column", gap: "var(--dds-space-field-gap)" }}
    >
      <Field.Root>
        <Field.Label>프로젝트 이름</Field.Label>
        <TextField variant="box" defaultValue="새 프로젝트" />
      </Field.Root>
      <Field.Root>
        <Field.Label>설명</Field.Label>
        <TextField variant="line" placeholder="한 줄 설명" />
      </Field.Root>
    </div>
  );
}
