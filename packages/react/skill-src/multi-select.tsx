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
 * | `MultiSelect.Root` | `search`(`trigger`·`content`)·`filter`·`onCreate`·`createLabel` | 기본 필터는 조합 중인 한글("김ㅊ")도 맞춘다. `filter={null}`은 서버 검색. `onCreate`는 앞뒤 공백을 뗀 이름을 받아 Promise로 새 옵션 `{ value, label }`을 돌려준다. 만들기 문구는 소비자가 쓴다 |
 * | `MultiSelect.Root` | `searchValue`·`onSearchChange`·`searchProps` | 검색어는 목록을 닫으면(`trigger`는 고를 때도) 비워진다. `searchProps`의 핸들러는 내부 동작보다 먼저 불린다 |
 * | `MultiSelect.Trigger` | `placeholder`·`formatCount`·`size`(`xsmall`·`medium` 기본·`large`) | 2개 이상 선택 요약 문구. `size`는 Select 필드와 같다. `search="trigger"` + `xsmall`이면 안의 칩이 `small`이 된다. `search="trigger"`면 `ref`·`id`·`aria-*`는 안쪽 입력에, `className`은 바깥 상자에 붙는다 |
 * | `MultiSelect.Content` | `title`·`emptyText` | Sheet 표시일 때 제목. 보일 옵션이 없을 때의 문구(검색을 쓰면 기본 "검색 결과가 없습니다.") |
 * | `MultiSelect.Option` | `value`·`disabled`·`label`·`textValue` | `Select.Option`과 같은 규칙 |
 * | `MultiSelect.Group` · `MultiSelect.Label` | — | 묶음 |
 *
 * ## 접근성
 *
 * - `Field.Root` 안에 두면 `Field.Label`이 트리거 이름이 된다. 밖이면 `aria-label`.
 * - `search="trigger"`에서 칩 제거 버튼 이름은 `formatRemoveLabel`로 앱 언어에 맞춘다.
 * - 키보드 동작은 컴포넌트가 처리한다. 한글 조합 중 Enter는 글자 확정에만 쓰이고, 다음 Enter가 항목을 고른다. 열림 상태는 닫힌 채로 시작한다.
 * - `search="content"`는 ↓로 목록에 들어가 고른다. 검색어를 치고 Enter로 바로 고르는 `Select`의 검색과 다르다.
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

/** 모바일 밀도 앱 — 목록이 하단 Sheet로 열린다 */
export function MobileSheet() {
  return (
    <Field.Root>
      <Field.Label>공유 대상</Field.Label>
      <MultiSelect.Root presentation="auto" defaultValue={["team"]}>
        <MultiSelect.Trigger placeholder="선택하세요" />
        <MultiSelect.Content title="공유 대상">
          <MultiSelect.Option value="team">팀</MultiSelect.Option>
          <MultiSelect.Option value="dev">개발실</MultiSelect.Option>
          <MultiSelect.Option value="sales">영업실</MultiSelect.Option>
          <MultiSelect.Option value="partner">협력사</MultiSelect.Option>
          <MultiSelect.Option value="org">조직 전체</MultiSelect.Option>
        </MultiSelect.Content>
      </MultiSelect.Root>
    </Field.Root>
  );
}
