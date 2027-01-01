/**
 * @title Select
 * @summary 목록에서 값 하나를 고르는 드롭다운(listbox). 여러 개는 MultiSelect.
 *
 * ## 언제 쓰나
 *
 * - 선택지가 5개부터이고 하나만 고를 때. 15개쯤까지는 그대로, 그보다 많으면(담당자·시간대) `search="content"`로 패널 안 검색을 켠다.
 * - 후보를 서버에서 받으면 `search="content"` + `filter={null}` + `onSearchChange`.
 * - 툴바 필터처럼 칩 모양 트리거가 필요하면 `Select.Trigger variant="chip"`. 필터 칩과 속성 행(`PropertyField`)은 4개 이하여도 Select를 쓴다.
 * - 비워도 되는 값이면 `value=""`인 옵션을 맨 앞에 하나 둔다. 문구는 "지우기"가 아니라 "담당자 없음"처럼 상태로 쓰고, 비어 있을 때 `undefined`가 아니라 `""`를 준다.
 * - 모바일 밀도 앱은 `presentation="auto"`로 목록을 하단 Sheet로 연다.
 *
 * ## 쓰지 말 때
 *
 * - 2~4개 중 하나이고 모두 보여도 되면 `RadioGroup`.
 * - 여러 개 고르기는 `MultiSelect`.
 * - 행동(명령) 고르기는 `DropdownMenu` — Select는 값을 고른다.
 * - 목록이나 표의 행 안에서 역할이나 상태처럼 값 하나를 바꾸는 자리는 `DropdownMenu.RadioGroup`.
 * - 날짜는 `DatePicker`.
 *
 * ## 핵심 API
 *
 * | 부품 | 주요 prop | 메모 |
 * | --- | --- | --- |
 * | `Select.Root` | `value`·`defaultValue`·`onValueChange`·`name`·`disabled`·`required`·`presentation` | `disabled`는 트리거를 끄고 값도 폼 제출에서 뺀다. `required`는 값 없이 폼이 제출되지 않게 한다(안 주면 `Field.Root`의 `required`를 따른다). `presentation`: `popover`(기본)·`sheet`·`auto`(루트 `data-dds-density="mobile"`이면 Sheet) |
 * | `Select.Root` | `search`(`content`)·`filter`·`onSearchChange`·`searchProps` | 목록 위에 검색 입력을 둔다. 기본 필터는 `textValue`(없으면 표시 글자)에 검색어가 들어 있는지 본다. `filter={null}`이면 거르지 않는다(서버 검색). 초성으로 찾게 하려면 `filter`에 `@dg-design/toolkit/hangul`의 `matches`를 잇는다(아래 `ChoseongSearch` 예제). 닫으면 검색어를 비우며 `onSearchChange("")`를 부른다. `searchProps`는 `placeholder`·`aria-label`·핸들러 |
 * | `Select.Trigger` | `placeholder`·`variant`(`field` 기본·`chip`)·`size`·`active` | 선택 값의 표시 이름을 보여 준다. `size`는 variant마다 다르다 — `field`: `xsmall`(28)·`small`(32)·`medium` 기본·`large`(모바일 밀도에서 앞의 둘은 `medium`), `chip`: `small`(20, 모바일은 `medium`)·`medium` 기본 |
 * | `Select.Content` | `title`·`emptyText` | `title`은 Sheet 표시일 때 보이는 제목, `emptyText`는 옵션이 하나도 없을 때(불러오는 중 등) 보일 문구. 검색을 켜면 보일 옵션이 없을 때의 문구이고 기본은 "검색 결과가 없습니다."(`null`이면 없음). 검색 팝오버에서 `className`·`style`은 패널에, `ref`와 나머지는 목록에 붙는다 |
 * | `Select.Option` | `value`·`disabled`·`label`·`textValue` | `label`: 트리거에 보일 이름(children이 풍부할 때), `textValue`: 타이핑 검색용. `value=""`는 비어 있음을 고르는 옵션이다 — `required`는 채우지 못한다 |
 * | `Select.Group` · `Select.Label` | — | 옵션 묶음과 묶음 제목 |
 *
 * ## 접근성
 *
 * - `Field.Root` 안에 두면 `Field.Label`이 트리거 이름이 된다. Field 밖에서 쓰면 `Select.Trigger`에 `aria-label`을 준다.
 * - 옵션 children에 아이콘·설명이 섞이면 `label`(표시)과 `textValue`(타이핑 검색)를 준다.
 * - 키보드(화살표·Home·End·타이핑 검색·Escape)는 컴포넌트가 처리한다. 덮어쓰지 않는다.
 * - 검색을 켜면 포커스는 검색 입력에 남고 화살표가 활성 옵션을 옮긴다. Enter는 활성 옵션(검색어를 치면 첫 결과)을 고르고 닫는다. 한글 조합 중 Enter는 글자 확정에만 쓰인다. 닫힌 트리거의 글자 키는 열기만 한다.
 * - 목록과 검색 입력의 이름은 트리거의 이름과 같다. 검색 입력만 바꾸려면 `searchProps`의 `aria-label`.
 * - 서버 검색은 `onSearchChange`에서 바로 옵션을 비우고 로딩 문구로 바꾼다. 옛 옵션을 남기면 Enter가 그것을 고른다. 지연·재요청·응답 순서는 앱이 맡는다.
 * - `value=""` 옵션도 글자로 찾고, 다른 이름을 치면 숨는다. `filter`에서 늘 보이게 하지 않는다 — 첫 결과가 되어 Enter가 값을 지운다. 서버 검색이면 검색어가 비었을 때만 넣는다.
 * - 서버 검색의 초깃값은 아직 본 적 없는 옵션이라 값 문자열로 보인다. 이름을 `Select.Trigger` children으로 준다.
 */
import { Field } from "@dg-design/react/field";
import { Select } from "@dg-design/react/select";
import { matches } from "@dg-design/toolkit/hangul";
import * as React from "react";

/** Field 안의 기본 Select — 라벨·오류가 자동 연결된다 */
export function WithField() {
  const [value, setValue] = React.useState<string>();
  return (
    <Field.Root>
      <Field.Label>문의 유형</Field.Label>
      <Select.Root value={value} onValueChange={setValue} name="topic">
        <Select.Trigger placeholder="선택하세요" />
        <Select.Content>
          <Select.Option value="order">주문·결제</Select.Option>
          <Select.Option value="delivery">배송</Select.Option>
          <Select.Option value="refund">교환·환불</Select.Option>
          <Select.Option value="account">계정</Select.Option>
          <Select.Option value="etc">기타</Select.Option>
        </Select.Content>
      </Select.Root>
      {value === undefined ? null : <Field.Description>유형에 맞는 담당자가 답변합니다.</Field.Description>}
    </Field.Root>
  );
}

/** 묶음과 비활성 옵션 */
export function Grouped() {
  return (
    <Select.Root defaultValue="kr">
      <Select.Trigger aria-label="지역" />
      <Select.Content>
        <Select.Group>
          <Select.Label>아시아</Select.Label>
          <Select.Option value="kr">대한민국</Select.Option>
          <Select.Option value="jp">일본</Select.Option>
          <Select.Option value="sg">싱가포르</Select.Option>
        </Select.Group>
        <Select.Group>
          <Select.Label>유럽</Select.Label>
          <Select.Option value="de">독일</Select.Option>
          <Select.Option value="fr" disabled>
            프랑스(준비 중)
          </Select.Option>
        </Select.Group>
      </Select.Content>
    </Select.Root>
  );
}

/** 툴바 필터 — 칩 트리거, 값이 걸리면 active */
export function ChipFilter() {
  const [status, setStatus] = React.useState("all");
  return (
    <Select.Root value={status} onValueChange={setStatus}>
      <Select.Trigger variant="chip" active={status !== "all"} aria-label="상태" />
      <Select.Content>
        <Select.Option value="all">전체 상태</Select.Option>
        <Select.Option value="open">진행 중</Select.Option>
        <Select.Option value="done">완료</Select.Option>
      </Select.Content>
    </Select.Root>
  );
}

/** 초성으로도 찾기 — "ㄱㅎㄴ"을 치면 "김하나"가 남는다. MultiSelect와 Command도 같은 `filter`를 받는다. `pnpm add @dg-design/toolkit` */
export function ChoseongSearch() {
  return (
    <Select.Root search="content" filter={(option, query) => matches(option.text, query)} searchProps={{ placeholder: "이름이나 초성" }}>
      <Select.Trigger aria-label="담당자" placeholder="선택하세요" />
      <Select.Content>
        <Select.Option value="u1">김하나</Select.Option>
        <Select.Option value="u2">이두리</Select.Option>
        <Select.Option value="u3">박세찬</Select.Option>
      </Select.Content>
    </Select.Root>
  );
}

/** 모바일 밀도 앱 — 목록이 하단 Sheet로 열린다 */
export function MobileSheet() {
  return (
    <Field.Root>
      <Field.Label>정렬</Field.Label>
      <Select.Root defaultValue="recent" presentation="auto">
        <Select.Trigger />
        <Select.Content title="정렬">
          <Select.Option value="recent">최근 수정</Select.Option>
          <Select.Option value="created">최근 생성</Select.Option>
          <Select.Option value="name">이름</Select.Option>
          <Select.Option value="size">크기</Select.Option>
          <Select.Option value="owner">만든 사람</Select.Option>
        </Select.Content>
      </Select.Root>
    </Field.Root>
  );
}

/** 열 때 옵션을 불러오는 필수 Select — 도착할 때까지 emptyText가 보인다 */
export function LoadOnOpen({ load }: { load: () => Promise<{ id: string; name: string }[]> }) {
  const [cities, setCities] = React.useState<{ id: string; name: string }[]>([]);
  return (
    <Field.Root required>
      <Field.Label>도시</Field.Label>
      <Select.Root
        name="city"
        onOpenChange={(open) => {
          if (open && cities.length === 0) void load().then(setCities);
        }}
      >
        <Select.Trigger placeholder="선택하세요" />
        <Select.Content emptyText="불러오는 중…">
          {cities.map((city) => (
            <Select.Option key={city.id} value={city.id}>
              {city.name}
            </Select.Option>
          ))}
        </Select.Content>
      </Select.Root>
    </Field.Root>
  );
}

const people = [
  { id: "kim", name: "김철수", email: "cs.kim@example.com" },
  { id: "lee", name: "이영희", email: "yh.lee@example.com" },
];

/** 비울 수 있는 값 — `value=""` 옵션을 맨 앞에 둔다. 앱 상태의 null은 `""`로 바꿔 준다 */
export function Clearable() {
  const [assigneeId, setAssigneeId] = React.useState<string | null>("kim");
  return (
    <Field.Root>
      <Field.Label>담당자</Field.Label>
      <Select.Root name="assignee" value={assigneeId ?? ""} onValueChange={(next) => setAssigneeId(next || null)}>
        <Select.Trigger />
        <Select.Content>
          <Select.Option value="">담당자 없음</Select.Option>
          {people.map((person) => (
            <Select.Option key={person.id} value={person.id}>
              {person.name}
            </Select.Option>
          ))}
        </Select.Content>
      </Select.Root>
    </Field.Root>
  );
}

/** 후보가 많을 때 — 패널 안 검색. 이름뿐 아니라 이메일로도 찾는다 */
export function Searchable() {
  return (
    <Field.Root>
      <Field.Label>담당자</Field.Label>
      <Select.Root name="assignee" search="content" searchProps={{ placeholder: "이름·이메일 검색" }}>
        <Select.Trigger placeholder="선택하세요" />
        <Select.Content>
          {people.map((person) => (
            <Select.Option key={person.id} value={person.id} textValue={`${person.name} ${person.email}`}>
              {person.name}
            </Select.Option>
          ))}
        </Select.Content>
      </Select.Root>
    </Field.Root>
  );
}

/** 서버 검색 — 검색어가 바뀌면 옵션을 바로 비우고, 늦게 온 옛 응답은 버린다 */
export function ServerSearch({ search }: { search: (query: string) => Promise<{ id: string; name: string }[]> }) {
  const [assignee, setAssignee] = React.useState({ id: "kim", name: "김철수" });
  const [found, setFound] = React.useState<{ id: string; name: string }[]>();
  const [failed, setFailed] = React.useState(false);
  const latest = React.useRef(0);

  const load = (query: string) => {
    const request = ++latest.current;
    setFound(undefined);
    setFailed(false);
    search(query).then(
      (people) => {
        if (request === latest.current) setFound(people);
      },
      () => {
        if (request === latest.current) setFailed(true);
      },
    );
  };

  return (
    <Field.Root>
      <Field.Label>검토자</Field.Label>
      <Select.Root
        search="content"
        filter={null}
        value={assignee.id}
        onValueChange={(id) => setAssignee(found?.find((person) => person.id === id) ?? assignee)}
        onOpenChange={(open) => {
          if (open) load("");
        }}
        onSearchChange={load}
      >
        <Select.Trigger>{assignee.name}</Select.Trigger>
        <Select.Content emptyText={failed ? "불러오지 못했습니다." : found ? undefined : "불러오는 중…"}>
          {found?.map((person) => (
            <Select.Option key={person.id} value={person.id}>
              {person.name}
            </Select.Option>
          ))}
        </Select.Content>
      </Select.Root>
    </Field.Root>
  );
}
