/**
 * @title MultiSelect
 * @summary 목록에서 여러 값을 고르는 드롭다운. 검색·새 항목 만들기·모바일 Sheet 표시를 지원한다.
 *
 * ## 언제 쓰나
 *
 * - 태그, 담당자, 카테고리처럼 5개 이상 후보에서 여러 개 고를 때.
 * - 후보가 많으면 `search="trigger"`(칩 + 입력) 또는 `"content"`(패널 안 검색).
 * - 모바일 밀도 앱은 `presentation="auto"`로 하단 Sheet.
 *
 * ## 쓰지 말 때
 *
 * - 하나만 고르면 `Select`.
 * - 후보가 4개 이하이고 다 보여도 되면 `Checkbox` 여러 개.
 * - 행동 고르기는 `DropdownMenu`.
 *
 * ## 핵심 API
 *
 * | 부품 | 주요 prop | 메모 |
 * | --- | --- | --- |
 * | `MultiSelect.Root` | `value`·`defaultValue`·`onValueChange`(`string[]`)·`name`·`disabled`·`required`·`presentation` | `name`을 주면 선택 수만큼 hidden input이 제출에 실린다. `disabled`면 제출에서 빠지고, `required`(안 주면 `Field.Root`를 따른다)면 하나는 골라야 제출된다. 폼을 reset하면 `defaultValue`로 돌아간다 |
 * | `MultiSelect.Root` | `search`(`trigger`·`content`)·`filter`·`onCreate`·`createLabel` | 기본 필터는 조합 중인 한글("김ㅊ")도 맞춘다. `filter={null}`은 서버 검색. 초성으로 찾게 하려면 [Select](select.md)의 `ChoseongSearch`처럼 준다. `onCreate`는 앞뒤 공백을 뗀 이름을 받아 Promise로 새 옵션 `{ value, label }`을 돌려주고, 그 옵션이 선택된다. 만들기 문구 `createLabel`이 없으면 만들기가 나오지 않는다 |
 * | `MultiSelect.Root` | `createErrorLabel`(`(error, query) => 문구`) | `onCreate`가 실패하면 목록 아래에 보인다. 검색어는 남아 다시 만들 수 있다. 안 주면 실패가 보이지 않으니 서버에 저장하면 꼭 준다 |
 * | `MultiSelect.Root` | `searchValue`·`onSearchChange`·`searchProps` | 검색어는 목록을 닫으면(`trigger`는 고를 때도) 비워진다. `searchProps`의 핸들러는 내부 동작보다 먼저 불린다 |
 * | `MultiSelect.Trigger` | `placeholder`·`formatCount`·`children`·`size`(`xsmall`·`small`·`medium` 기본·`large`) | 2개 이상 고르면 이름이 아니라 `formatCount`의 문구(기본 "N개 선택됨")가 나온다. 이름을 보이려면 고른 값을 이름으로 바꿔 `children`으로 준다. 비었을 때 `undefined`를 주면 `placeholder`가 나온다. `search="trigger"`의 칩에는 쓰이지 않고 Sheet 표시에서만 쓰인다. `size`는 Select 필드와 같다. `search="trigger"` + `xsmall`이면 안의 칩이 `small`이 된다. `search="trigger"`면 `ref`·`id`·`aria-*`는 안쪽 입력에, `className`은 바깥 상자에 붙는다 |
 * | `MultiSelect.Content` | `title`·`emptyText` | Sheet 표시일 때 제목. 보일 옵션이 없을 때의 문구(검색을 쓰면 기본 "검색 결과가 없습니다.") |
 * | `MultiSelect.Option` | `value`·`disabled`·`label`·`textValue` | `Select.Option`과 같은 규칙 |
 * | `MultiSelect.Group` · `MultiSelect.Label` | — | 묶음 |
 *
 * ## 새 옵션 만들기
 *
 * - `onCreate`가 있으면 검색 칸의 Enter가 이름이 같은 옵션을 고른다. 이미 골랐으면 그대로 둔다. 같은 이름이 없으면 새로 만든다.
 * - 이름이 일부만 맞는 옵션은 Enter로 고르지 않는다. `search="trigger"`의 Enter는 다르다. 표시된 항목을 고르거나 푼다.
 * - Sheet 표시에서 보이는 옵션이 없으면 아래 "완료"가 `createLabel` 문구의 만들기 버튼이 된다. 만들어도 Sheet는 닫히지 않는다.
 * - 맞는 옵션이 하나라도 보이면 "완료"다. 친 글자로 만들지도 고르지도 않았으면 처음 누를 때 그 글자가 남았다고 알리고, 다시 누르면 만들지 않고 닫는다.
 * - 서버 검색이면 결과를 기다리는 동안 `createLabel`에 `undefined`를 준다. 이미 있는 이름을 또 만들지 않는다.
 *
 * ## 접근성
 *
 * - `Field.Root` 안에 두면 `Field.Label`이 트리거 이름이 된다. 밖이면 `aria-label`. 목록과 `search="content"`의 검색 입력도 같은 이름을 쓴다.
 * - `search="trigger"`에서 칩 제거 버튼 이름은 `formatRemoveLabel`로 앱 언어에 맞춘다.
 * - 키보드 동작은 컴포넌트가 처리한다. 한글 조합 중 Enter는 글자 확정에만 쓰이고, 다음 Enter가 항목을 고른다. 열림 상태는 닫힌 채로 시작한다.
 * - `search="content"`는 ↓로 목록에 들어가 고른다. `onCreate`가 없으면 검색 칸의 Enter는 아무 일도 하지 않는다.
 * - Tab은 목록을 닫고 다음 칸으로 간다. Sheet 표시에서는 아래 "완료" 버튼으로 가고, 그 버튼이나 Escape로 닫는다.
 */
import { Field } from "@dg-design/react/field";
import { MultiSelect } from "@dg-design/react/multi-select";
import * as React from "react";

/** Field 안의 기본 MultiSelect — controlled */
export function WithField() {
  const [tags, setTags] = React.useState<string[]>(["design"]);
  return (
    <Field.Root>
      <Field.Label>태그</Field.Label>
      <MultiSelect.Root value={tags} onValueChange={setTags} name="tags">
        <MultiSelect.Trigger placeholder="태그 선택" />
        <MultiSelect.Content>
          <MultiSelect.Option value="design">디자인</MultiSelect.Option>
          <MultiSelect.Option value="dev">개발</MultiSelect.Option>
          <MultiSelect.Option value="ops">운영</MultiSelect.Option>
          <MultiSelect.Option value="marketing">마케팅</MultiSelect.Option>
          <MultiSelect.Option value="hr">인사</MultiSelect.Option>
        </MultiSelect.Content>
      </MultiSelect.Root>
      {tags.length === 0 ? <Field.ErrorMessage>태그를 하나 이상 고르세요.</Field.ErrorMessage> : null}
    </Field.Root>
  );
}

/** 트리거 안 검색 + 새 항목 만들기 */
export function SearchAndCreate() {
  const [options, setOptions] = React.useState([
    { value: "alpha", label: "알파" },
    { value: "beta", label: "베타" },
  ]);
  return (
    <Field.Root>
      <Field.Label>라벨</Field.Label>
      <MultiSelect.Root
        search="trigger"
        searchProps={{ placeholder: "검색 또는 추가" }}
        onCreate={async (query) => {
          const created = { value: query, label: query };
          setOptions((prev) => [...prev, created]);
          return created;
        }}
        createLabel={(query) => `"${query}" 만들기`}
      >
        <MultiSelect.Trigger />
        <MultiSelect.Content emptyText="맞는 라벨이 없습니다.">
          {options.map((o) => (
            <MultiSelect.Option key={o.value} value={o.value}>
              {o.label}
            </MultiSelect.Option>
          ))}
        </MultiSelect.Content>
      </MultiSelect.Root>
    </Field.Root>
  );
}

/** 모바일 밀도 앱 — 목록이 하단 Sheet로 열린다. 트리거에 고른 이름을 모두 보인다. 이 예제는 값이 곧 이름이다 */
export function MobileSheet() {
  const [tags, setTags] = React.useState(["주말", "등산", "평일 저녁"]);
  const [value, setValue] = React.useState(["주말", "등산"]);
  return (
    <Field.Root>
      <Field.Label>모임 태그</Field.Label>
      <MultiSelect.Root
        presentation="auto"
        search="content"
        searchProps={{ "aria-label": "태그 검색", placeholder: "검색 또는 추가" }}
        value={value}
        onValueChange={setValue}
        onCreate={async (query) => {
          setTags((prev) => [...prev, query]);
          return { value: query, label: query };
        }}
        createLabel={(query) => `"${query}" 추가`}
        createErrorLabel={(_error, query) => `${query} 태그를 추가하지 못했습니다. 다시 시도하세요.`}
      >
        <MultiSelect.Trigger placeholder="태그 고르기">{value.join(", ") || undefined}</MultiSelect.Trigger>
        <MultiSelect.Content title="모임 태그">
          {tags.map((tag) => (
            <MultiSelect.Option key={tag} value={tag}>
              {tag}
            </MultiSelect.Option>
          ))}
        </MultiSelect.Content>
      </MultiSelect.Root>
    </Field.Root>
  );
}
