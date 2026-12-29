/**
 * @title Field
 * @summary 입력 컨트롤에 라벨·설명·오류 메시지를 묶어 id와 aria 연결을 자동으로 해 주는 래퍼.
 *
 * ## 언제 쓰나
 *
 * - TextField, TextArea, Select, MultiSelect, Checkbox, Switch, Slider, RadioGroup, FileInput 등 폼 컨트롤 하나당 하나.
 * - 라벨과 도움말, 검증 오류를 함께 보여야 할 때.
 * - 체크박스·스위치 여러 개나 주소처럼 여러 입력을 이름 하나로 묶을 때는 `Field.Set` + `Field.Legend`.
 *
 * ## 쓰지 말 때
 *
 * - `DatePicker`는 자체 `label`·`description`을 가지므로 Field로 감싸지 않는다.
 * - 라벨이 필요 없는 툴바 컨트롤(칩 필터 등)은 `aria-label`만 준다.
 * - 오류를 화면 전체에 알릴 때는 `Alert`.
 * - 라디오 묶음은 `Field.Root` + `Field.Label` + `RadioGroup.Root`. 더 큰 묶음의 한 항목이면 이 조합을 `Field.Set` 안에 넣는다.
 * - 설정 행 묶음(모바일 표면)은 `PropertyField.Group`.
 *
 * ## 핵심 API
 *
 * | 부품 | 메모 |
 * | --- | --- |
 * | `Field.Root` | 컨트롤 id·라벨 id·describedby를 context로 전파. `invalid` prop은 없다. `required`를 주면 라벨 옆에 `*`가 붙고 컨트롤이 필수가 된다(컨트롤에 직접 준 `required`가 우선) |
 * | `Field.Label` | 안의 컨트롤에 연결되는 `<label>`. 컨트롤에 `id`를 직접 줘도 그 id를 따라간다 |
 * | `Field.Description` | 도움말. 렌더되면 컨트롤의 `aria-describedby`에 들어간다 |
 * | `Field.ErrorMessage` | **렌더하는 순간** 컨트롤이 `aria-invalid`가 되고 오류 스타일이 켜진다. 내용이 비면(`undefined`·`""`·`false`) 렌더되지 않고 오류로 치지 않는다. 여러 개를 함께 둘 수 있다. `NumberField`·`ColorField`·`TimeField`가 자기 오류를 보이는 동안에는 숨는다 |
 * | `Field.Set` | 컨트롤 여러 개의 묶음(`<fieldset>`). `disabled`면 안쪽 컨트롤이 모두 꺼지고 폼 값에서도 빠진다. `Field.Root`로 감싸지 않은 Description·ErrorMessage는 묶음의 설명이 된다 |
 * | `Field.Legend` | 묶음의 이름(`<legend>`). `Field.Set`의 직계 자식으로 맨 앞에 둔다 |
 *
 * ## 접근성
 *
 * - 한 Field.Root에는 컨트롤 하나. 같은 id를 공유하므로 둘 이상 넣지 않는다.
 * - Checkbox 여러 개는 `Field.Set`으로 묶는다. `required`가 없으므로 "하나 이상 고르세요" 같은 조건은 Description에 적고 앱이 검사한다.
 * - 묶음의 ErrorMessage는 글자와 낭독만 한다. 안쪽 컨트롤도 오류로 보여야 하면 그 컨트롤에 `aria-invalid`를 직접 준다.
 * - Legend 안의 컨트롤과 `<a>`(`Button asChild` 링크)는 `Field.Set disabled`로 꺼지지 않는다. "전체 선택"은 Legend 다음에 둔다.
 * - 저장 중 잠금에는 `Field.Set disabled`를 쓰지 않는다. 입력하던 칸이 포커스를 잃는다. 제출 버튼의 `loading`을 쓴다.
 * - `*`는 보조 기술에서 숨긴다. 라벨 글자에 `*`나 "(필수)"를 직접 붙이지 말고 `required`를 쓴다.
 * - 실제로 렌더된 Description·ErrorMessage만 `aria-describedby`에 포함된다.
 * - 오류 문구는 "무엇이 잘못됐고 어떻게 고치는지"를 적는다. 색만으로 오류를 알리지 않는다.
 */
import { Checkbox } from "@dg-design/react/checkbox";
import { Field } from "@dg-design/react/field";
import { Switch } from "@dg-design/react/switch";
import { TextField } from "@dg-design/react/text-field";
import * as React from "react";

/** 라벨 + 설명 */
export function LabelAndDescription() {
  return (
    <Field.Root>
      <Field.Label>프로젝트 이름</Field.Label>
      <TextField name="project" />
      <Field.Description>팀원에게 보이는 이름입니다.</Field.Description>
    </Field.Root>
  );
}

/** 검증 후 오류 켜기 — ErrorMessage를 조건부로 렌더 */
export function WithValidation() {
  const [name, setName] = React.useState("");
  const [touched, setTouched] = React.useState(false);
  const error = touched && name.trim() === "" ? "이름을 입력해 주세요." : null;
  return (
    <Field.Root>
      <Field.Label>이름</Field.Label>
      <TextField value={name} onChange={(e) => setName(e.target.value)} onBlur={() => setTouched(true)} />
      {error ? <Field.ErrorMessage>{error}</Field.ErrorMessage> : null}
    </Field.Root>
  );
}

/** 필수 입력 — 표시와 컨트롤의 required를 한 번에 */
export function Required() {
  return (
    <Field.Root required>
      <Field.Label>이메일</Field.Label>
      <TextField type="email" name="email" />
    </Field.Root>
  );
}

/** 체크박스 여러 개를 이름 하나로 묶기 — 오류는 묶음에 한 번만 */
export function CheckboxSet({ error }: { error?: string }) {
  return (
    <Field.Set>
      <Field.Legend>이메일 알림</Field.Legend>
      <Field.Description>받을 알림을 고르세요.</Field.Description>
      <Checkbox name="alerts" value="comment">새 댓글</Checkbox>
      <Checkbox name="alerts" value="release">배포 완료</Checkbox>
      <Field.ErrorMessage>{error}</Field.ErrorMessage>
    </Field.Set>
  );
}

/** 항목마다 설명이 있으면 항목을 Field.Root로 감싼다. disabled는 묶음 전체를 끈다 */
export function SettingsSet({ canEdit = true }: { canEdit?: boolean }) {
  return (
    <Field.Set disabled={!canEdit}>
      <Field.Legend>공개 설정</Field.Legend>
      <Field.Root>
        <Switch name="search">검색 허용</Switch>
        <Field.Description>검색 엔진에 글이 나옵니다.</Field.Description>
      </Field.Root>
      <Field.Root>
        <Switch name="comments">댓글 허용</Switch>
        <Field.Description>로그인한 사람만 댓글을 답니다.</Field.Description>
      </Field.Root>
    </Field.Set>
  );
}

/** 여러 Field를 세로로 쌓기 — 간격은 토큰으로 */
export function FormLayout() {
  return (
    <form style={{ display: "flex", flexDirection: "column", gap: "var(--dds-space-field-gap)" }}>
      <Field.Root>
        <Field.Label>이름</Field.Label>
        <TextField name="name" />
      </Field.Root>
      <Field.Root>
        <Field.Label>이메일</Field.Label>
        <TextField type="email" name="email" />
      </Field.Root>
    </form>
  );
}
