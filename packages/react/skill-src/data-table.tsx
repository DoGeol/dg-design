/**
 * @title DataTable
 * @summary 데이터 배열과 열 정의로 그리는 표. 정렬·필터·행 선택·행 열기·머리글과 열 고정·가상 스크롤을 내장한다.
 *
 * ## 언제 쓰나
 *
 * - 이미 불러온 행 데이터를 정렬하고 걸러서 보여 줄 때(관리 화면의 목록).
 * - 체크박스로 여러 행을 골라 일괄 작업을 할 때(`selectable`). 막대·확인·실패는 [여러 건 처리하기](guides/bulk-actions.md)를 따른다.
 * - 행이 많아 스크롤 가상화가 필요할 때(`virtual`).
 * - 서버가 정렬·필터·쪽 나누기를 하는 목록(`manual`). 쪽 번호는 `Pagination`으로 표 밖에 둔다.
 *
 * ## 쓰지 말 때
 *
 * - 정적인 표나 셀을 자유롭게 짜야 하면 `Table`.
 * - 제목 + 메타 + 행 동작의 객체 목록은 `List`.
 *
 * ## 필터를 어디에 둘까
 *
 * - **머리글 필터**(열의 `filter`): 행을 훑어보다가 한두 열로 좁히는 관리 화면. 코드가 필요 없고 자리를 차지하지 않는다. 깔때기 버튼을 누르면 창이 열린다.
 * - **표 위 막대**(`FilterToolbox`, 아래 `FilterBarAbove` 예제): 찾는 일이 화면의 주된 목적이거나, 여러 열을 한 번에 검색하거나, 걸린 조건이 늘 보여야 할 때. 거르는 코드는 앱이 갖고 `data`에 걸러 낸 행을 넘긴다. 열에는 `filter`를 주지 않는다 — 같은 조건이 두 곳에 생긴다. 기간이나 금액처럼 라벨 있는 칸이 여럿이면 [여러 조건으로 거르기](guides/filter-list.md)를 따른다.
 * - 가로로 스크롤되는 표에서는 화면 밖 열에 걸린 머리글 필터를 놓치기 쉽다. 표 위 막대를 쓰거나, `filters`를 직접 들고 표 위에 "필터 모두 지우기" 버튼을 둔다(`setFilters({})`, 아래 `ClearAllFilters` 예제).
 *
 * ## 머리글을 붙이는 세 가지
 *
 * | 화면 | prop |
 * | --- | --- |
 * | 가로로 넘치는 넓은 표, 화면을 나눠 쓰는 틀 안의 표 | `maxHeight`. 표 안에서 스크롤하고, 행이 적으면 그만큼 낮아진다 |
 * | 쪽을 나눈 목록처럼 페이지와 함께 내려가는 표 | `stickyHeader`. 가로로 넘치는 동안에는 붙지 않고 가로로 스크롤한다 |
 * | 행이 수천 개 | `virtual` |
 *
 * - 셋 중 하나만 준다. 둘을 주면 타입 오류다.
 * - `stickyHeader` 위에 앱의 고정 막대가 있으면 앱 틀에 `--dds-data-table-sticky-top: 56px`처럼 그 높이를 적는다. 표를 감싼 요소에 `overflow: hidden`이 있으면 붙지 않는다.
 *
 * ## 행 열기
 *
 * - **상세에 주소가 있으면** 링크를 둔 열에 `rowAction`을 준다. 행의 아무 곳이나 누르면 그 링크를 누르고, ⌘·Ctrl·가운데 버튼은 새 탭으로 연다. 라우터의 `Link`를 그대로 쓴다.
 * - **창이나 패널을 열면** `onRowOpen`을 준다. 행 끝에 화살표 버튼이 생기고 키보드와 스크린리더는 그 버튼을 쓴다. 닫으면 포커스가 그 버튼으로 돌아온다. [목록에서 상세 열기](guides/open-detail.md)를 따른다.
 * - 행 안의 체크박스·버튼·다른 링크를 누르거나 글자를 끌어 고르면 행은 열리지 않는다. 직접 만든 `div` 버튼은 막지 못하니 `button`으로 만든다.
 * - `tr`에 `onClick`이나 `role`을 직접 붙이지 않는다. 둘은 함께 쓰지 않고 `rowAction` 열은 하나만 둔다.
 *
 * ## 서버 데이터
 *
 * - `manual`을 켜고 서버가 정렬·필터한 현재 페이지를 `data`로 준다(아래 `ServerData` 예제). 표는 받은 순서 그대로 그리고, 정렬·필터 버튼은 상태와 콜백만 바꾼다. 켜지 않으면 받은 행을 표가 다시 정렬하고 걸러 행이 사라질 수 있다.
 * - 요청·늦추기·취소, 정렬이나 필터를 바꿀 때 첫 페이지로 돌리기, 오류 화면은 앱이 한다. 서버가 정렬을 지원하지 않는 열은 `sortable`을 뺀다.
 * - `filters`는 바로 갱신하고 **요청만** 늦춘다. `filters`를 늦추면 입력칸이 글자를 되돌려 한글 조합이 끊긴다.
 * - `loading`은 조건이 바뀐 그 렌더부터 켠다. effect에서 켜면 한 번 늦어, 새 필터에 이전 건수를 붙여 알린다.
 * - `manual`에서 `sortable` 비교 함수·`filterValue`·`locale`은 쓰이지 않는다. 계산 열은 타입 때문에 자리만 채운다(`sortable: () => 0`).
 * - 선택은 키 목록이라 쪽을 넘겨도 남고, 머리글 체크박스는 현재 페이지의 행만 켜고 끈다.
 *
 * ## 불러오는 중의 두 모양
 *
 * | `loading` | 행이 있을 때 | 행이 없을 때 |
 * | --- | --- | --- |
 * | `true` | 이전 행을 두고 표 위쪽에 얇은 진행 막대 | Skeleton |
 * | `"skeleton"` | Skeleton | Skeleton |
 *
 * - **기본은 `true`다.** 정렬·필터·쪽 이동처럼 같은 목록을 다시 불러올 때 쓴다. 표 높이가 그대로고 읽던 자리와 행의 포커스가 남는다. 응답이 올 때까지 이전 행이 보인다.
 * - **`"skeleton"`은 이전 행을 보이면 안 될 때 쓴다.** 다른 팀·다른 탭처럼 목록의 대상이 바뀌어 이전 행을 새 결과로 오해하거나 잘못 누를 수 있는 경우다. Skeleton은 5줄(가상 스크롤은 높이만큼)이라 표 높이가 바뀔 수 있고, 행 안의 포커스가 사라지고, 가상 스크롤은 맨 위로 간다.
 * - 처음 불러오는 표는 열에 `width`를 준다. 하나도 없으면 열이 내용을 따라 넓어져, 행이 도착할 때 머리글이 옆으로 움직인다.
 *
 * ## 핵심 API
 *
 * | prop | 값 | 메모 |
 * | --- | --- | --- |
 * | `data` | `readonly T[]` | 행 데이터 |
 * | `rowKey` | 필드 이름 또는 `(row) => key` | 문자열·유한 숫자만 허용(아니면 에러) |
 * | `caption` | string | 필수. 표 이름 |
 * | `hideCaption` | boolean | 바로 위에 같은 제목이 있을 때 이름을 화면에서만 감춘다. 스크린리더에는 그대로 읽힌다 |
 * | `flush` | boolean | 첫 칸과 마지막 칸의 바깥 여백을 없애 글자를 화면 제목과 맞춘다. 바탕이 표의 면(`bg-layer-default`)과 같은 곳에서 쓴다. 회색 바탕에서는 글자가 면 끝에 붙어 보인다 |
 * | `columns` | `DataColumn<T>[]` | 또는 `children` render prop의 `Column` (둘 중 하나만) |
 * | `maxHeight` · `stickyHeader` | `number \| string` · boolean | 위 "머리글을 붙이는 세 가지" |
 * | `onRowOpen` | `(row) => void` | 행을 누르면 부른다. 위 "행 열기" |
 * | `rowLabel` | `(row) => string` | 체크박스와 열기 버튼의 이름에 쓰는 행 이름. 생략하면 `rowKey`다. 키가 내부 id면 꼭 준다 |
 * | `selectable` | boolean | 체크박스 열. `selectedKeys`·`defaultSelectedKeys`·`onSelectedKeysChange` |
 * | `sort` · `defaultSort` · `onSortChange` | `{ id, direction: "asc" \| "desc" } \| null` | |
 * | `filters` · `defaultFilters` · `onFiltersChange` | `Record<열 id, 검색어>` | 걸린 열만 담긴다. 모두 지우려면 `{}` |
 * | `manual` | boolean | `data`가 이미 정렬·필터된 현재 페이지다. 표가 다시 정렬·필터하지 않는다 |
 * | `totalCount` | number | `manual`일 때 현재 필터에 맞는 전체 건수. 생략하면 건수를 보이지도 알리지도 않는다 |
 * | `loading` | `boolean` \| `"skeleton"` | 표에 `aria-busy`를 단다. 위 "불러오는 중의 두 모양" |
 * | `emptyText` | ReactNode | 필터에 맞는 행이 없을 때의 문구. 자료가 처음부터 없으면 표 대신 `StatePanel`을 쓴다 |
 * | `locale` | string | 정렬·필터 비교 언어(`"ko"`). 생략하면 실행 환경의 언어다 |
 * | `labels` | `Partial<DataTableLabels>` | 고정 문구 교체: `sort`·`filter`·`filterAll`·`filterResult`·`filterClear`·`filterDone`·`selectAll`·`selectRow`·`openRow`·`scroll` |
 * | `virtual` | `{ height, rowHeight, overscan? }` | 가상 스크롤. 고정 높이 |
 *
 * `DataColumn`: `header`(필수) · `field`(데이터 키) 또는 `id` + `cell`(계산 열) · `cell?` · `sortable`(true 또는 비교 함수) · `filter`(`"text"` 또는 `{ options }`) · `align`(`start`·`center`·`end`, 숫자 열은 `end`) · `width` · `pin`(`left`·`right`, `width` 필수) · `rowAction`(이 칸의 링크를 행 전체에서 누른다).
 * 보일 열을 고르게 하려면 `columns`를 걸러 넘긴다(아래 `VisibleColumns` 예제).
 * 좁은 화면에서는 꼭 볼 열 두세 개를 앞에 둔다. 나머지는 상세로 보내거나 `List`로 바꾼다.
 * `filter`를 준 열은 머리글에 깔때기 버튼이 생긴다. `"text"`는 입력칸, `{ options }`는 `전체`를 포함한 라디오이고 고르거나 입력하는 즉시 반영된다. 데스크톱은 Popover, 모바일 밀도(`data-dds-density="mobile"`)는 하단 Sheet다.
 * `sortable`과 `filter`를 함께 준 열은 `width`를 130px 이상으로 둔다. 터치 화면에서 세 글자 머리글까지 보이는 폭이고, 더 길면 한 글자에 12px씩 더한다. 모자라면 머리글이 말줄임되고(터치로는 전체를 볼 수 없다), 120px보다 좁으면 필터 버튼이 라벨 아래 줄로 내려가 머리글이 높아진다.
 * 열에 `width`를 하나도 안 주면 열이 내용만큼 넓어진다(가상 스크롤 제외). 하나라도 주면 표 폭이 고정돼 넘치는 글은 말줄임하고, `width`가 없는 열은 남는 폭을 똑같이 나눠 갖는다(최소 120px) — 글이 긴 열에는 `width`를 준다. 모든 열에 `width`가 있고 표가 합계보다 넓으면 비율대로 늘어난다.
 * 말줄임된 칸은 마우스를 올리면 전체 글이 툴팁으로 뜬다. 키보드·터치로는 볼 수 없으니 꼭 읽어야 하는 글이면 `width`를 넉넉히 준다.
 * 고정 열(`pin`) 옆에 열 하나(120px)도 보이지 않을 만큼 좁아지면 고정이 모두 풀려 함께 가로 스크롤된다. 넓어지면 다시 고정된다.
 * 계산 열에 `filter`를 주려면 `filterValue`도 준다. 열 id는 유일해야 하고 열이 하나도 없으면 에러다.
 * 빈 값(`null`·`undefined`·`NaN`)은 정렬 방향과 무관하게 맨 뒤에 온다. 비교 함수를 직접 주면 그 결과에 방향만 곱한다.
 * `sort`·`filters`·`selectedKeys`에 `undefined`를 넘기면 안 준 것과 같아 표가 스스로 상태를 든다. 값을 넘기다가 `undefined`로 바꾸면 비워진다. "없음"을 부모가 들려면 `null`·`{}`·`[]`를 준다.
 * 서버에서 그리면서 정렬하면(`sort`·`defaultSort`) `locale`을 준다 — 안 주면 서버와 브라우저의 언어가 다를 때 행 순서가 달라져 hydration이 어긋난다.
 * 행이 많으면 `columns`를 컴포넌트 밖이나 `useMemo`에 둔다. 정렬 비교 함수·`filterValue`를 렌더마다 새로 만들면 그때마다 모든 행을 다시 정렬·필터한다.
 * 가상 스크롤은 행 순서(`rowKey`)·정렬·필터가 바뀌거나 Skeleton이 나타나고 사라질 때 맨 위로 간다. 행 내용만 바뀌거나 이전 행을 둔 `loading`이면 위치를 지킨다.
 *
 * ## 접근성
 *
 * - `caption`이 표 이름이 된다. 스크롤 영역은(`virtual`이거나 내용이 넘칠 때) `"{caption} 스크롤"` region으로 키보드 포커스를 받는다.
 * - 정렬 가능한 머리글은 `"{header} 정렬"` 버튼이며 `aria-sort`가 반영된다. 필터 버튼은 `"{header} 필터"`이고 걸리면 `"{header} 필터: {값}"`이 된다.
 * - 필터가 걸리면 `role="status"`로 결과 건수를 알린다. `loading` 동안 비웠다가 끝나면 다시 알린다. 열린 필터 창에도 같은 문구가 보인다. 이 이름과 문구는 모두 `labels`로 바꾼다.
 * - 행 체크박스 이름은 `"{caption} {rowLabel} 선택"`, 열기 버튼은 `"{rowLabel} 열기"`다. 가상 스크롤에서도 `rowKey`가 안정적이어야 선택이 유지된다.
 */
import { Alert } from "@dg-design/react/alert";
import { Badge } from "@dg-design/react/badge";
import { Button } from "@dg-design/react/button";
import { type DataColumn, DataTable, type DataTableFilters, type DataTableSort } from "@dg-design/react/data-table";
import { FilterToolbox } from "@dg-design/react/filter-toolbox";
import { SearchIcon } from "@dg-design/react/icon";
import { DropdownMenu } from "@dg-design/react/dropdown-menu";
import { Pagination } from "@dg-design/react/pagination";
import { Select } from "@dg-design/react/select";
import { StatePanel } from "@dg-design/react/state-panel";
import { TextField } from "@dg-design/react/text-field";
import * as React from "react";

type Project = { id: string; name: string; owner: string; tasks: number; status: "active" | "idle" };

const projects: Project[] = [
  { id: "p1", name: "디자인 토큰 정리", owner: "김하나", tasks: 12, status: "active" },
  { id: "p2", name: "문서 개편", owner: "이둘", tasks: 4, status: "idle" },
  { id: "p3", name: "접근성 점검", owner: "박셋", tasks: 9, status: "active" },
];

const columns: DataColumn<Project>[] = [
  { field: "name", header: "이름", sortable: true, filter: "text" },
  { field: "owner", header: "담당", sortable: true },
  { field: "tasks", header: "작업 수", sortable: true, align: "end" },
  {
    id: "status",
    header: "상태",
    cell: (row) => (
      <Badge intent={row.status === "active" ? "positive" : "neutral"} variant="weak">
        {row.status === "active" ? "진행 중" : "대기"}
      </Badge>
    ),
  },
];

/** 열 배열로 정의 — 정렬·텍스트 필터, 숫자 열은 end 정렬 */
export function SortableAndFilterable() {
  return <DataTable data={projects} rowKey="id" caption="프로젝트 목록" columns={columns} defaultSort={{ id: "name", direction: "asc" }} />;
}

const STATUS = { active: "진행 중", idle: "대기" };

/** 머리글 필터를 부모가 들고 한 번에 지운다 — 가로로 긴 표에서 화면 밖 열의 필터를 놓치지 않는다 */
export function ClearAllFilters() {
  const [filters, setFilters] = React.useState<DataTableFilters>({ status: "active" });
  return (
    <div style={{ display: "grid", gap: "var(--dds-dimension-x2)", justifyItems: "start" }}>
      <Button size="small" intent="neutral" variant="ghost" disabled={Object.keys(filters).length === 0} onClick={() => setFilters({})}>
        필터 모두 지우기
      </Button>
      <DataTable
        data={projects}
        rowKey="id"
        caption="필터가 걸린 프로젝트"
        filters={filters}
        onFiltersChange={setFilters}
        columns={[
          { field: "name", header: "이름", filter: "text", width: 240 },
          { field: "owner", header: "담당", filter: "text", width: 160 },
          {
            field: "status",
            header: "상태",
            width: 140,
            cell: (row) => STATUS[row.status],
            filter: { options: Object.entries(STATUS).map(([value, label]) => ({ value, label })) },
          },
        ]}
      />
    </div>
  );
}

/** 표 위 필터 막대 — 검색 + 속성 이름이 보이는 칩 + 결과 수 + 초기화. 거르는 코드는 앱이 갖는다 */
export function FilterBarAbove() {
  const [query, setQuery] = React.useState("");
  const [status, setStatus] = React.useState<"all" | Project["status"]>("all");
  const rows = projects.filter(
    (row) => `${row.name} ${row.owner}`.includes(query) && (status === "all" || row.status === status),
  );
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "var(--dds-dimension-x3)" }}>
      <FilterToolbox.Root aria-label="프로젝트 필터">
        <FilterToolbox.Chips>
          <TextField
            aria-label="프로젝트 검색"
            placeholder="이름, 담당 검색"
            prefix={<SearchIcon size={16} />}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            style={{ flex: "1 1 12rem", maxWidth: "16rem" }}
          />
          <Select.Root value={status} onValueChange={(value) => setStatus(value as typeof status)} presentation="auto">
            <Select.Trigger variant="chip" active={status !== "all"} aria-label="상태">
              {`상태: ${status === "all" ? "전체" : STATUS[status]}`}
            </Select.Trigger>
            <Select.Content title="상태">
              <Select.Option value="all">전체</Select.Option>
              <Select.Option value="active">{STATUS.active}</Select.Option>
              <Select.Option value="idle">{STATUS.idle}</Select.Option>
            </Select.Content>
          </Select.Root>
        </FilterToolbox.Chips>
        <FilterToolbox.Count>{rows.length}건</FilterToolbox.Count>
        <FilterToolbox.Actions>
          <Button
            size="small"
            intent="neutral"
            variant="ghost"
            onClick={() => {
              setQuery("");
              setStatus("all");
            }}
          >
            초기화
          </Button>
        </FilterToolbox.Actions>
      </FilterToolbox.Root>
      <DataTable
        data={rows}
        rowKey="id"
        caption="검색한 프로젝트"
        emptyText="조건에 맞는 프로젝트가 없습니다."
        columns={[
          { field: "name", header: "이름", sortable: true },
          { field: "owner", header: "담당", sortable: true },
        ]}
      />
    </div>
  );
}

/** 행 선택 — 선택 키를 부모가 들고 일괄 작업에 쓴다 */
export function Selectable() {
  const [selected, setSelected] = React.useState<readonly React.Key[]>([]);
  return (
    <div style={{ display: "grid", gap: "var(--dds-dimension-x2)" }}>
      <DataTable
        data={projects}
        rowKey="id"
        caption="프로젝트 선택"
        columns={columns}
        selectable
        selectedKeys={selected}
        onSelectedKeysChange={setSelected}
      />
      <p role="status">{selected.length}개 선택됨</p>
    </div>
  );
}

/** 창을 여는 상세 — 행의 아무 곳이나 누르면 연다. 표 안에서 스크롤해도 머리글이 남는다 */
export function OpenRowInScroll() {
  const [opened, setOpened] = React.useState<Project>();
  return (
    <div style={{ display: "grid", gap: "var(--dds-dimension-x2)" }}>
      <DataTable
        data={projects}
        rowKey="id"
        rowLabel={(row) => row.name}
        caption="눌러서 여는 프로젝트"
        columns={columns}
        maxHeight="min(24rem, 60dvh)"
        onRowOpen={setOpened}
      />
      <p role="status">{opened ? `${opened.name}을 열었습니다` : null}</p>
    </div>
  );
}

/** 주소가 있는 상세 — 이름의 링크를 행 전체에서 누른다. 앱에서는 라우터의 Link를 쓴다 */
export function LinkedRows() {
  return (
    <DataTable
      data={projects}
      rowKey="id"
      caption="주소로 여는 프로젝트"
      stickyHeader
      columns={[
        { field: "name", header: "이름", rowAction: true, cell: (row) => <a href={`/projects/${row.id}`}>{row.name}</a> },
        { field: "owner", header: "담당" },
      ]}
    />
  );
}

const HIDDEN_KEY = "projects.hidden-columns";
const idOf = (column: DataColumn<Project>) => column.field ?? column.id;

/** 보일 열 고르기 — columns를 거르고, 숨긴 열을 이 브라우저에 남긴다. 첫 열은 늘 보인다 */
export function VisibleColumns() {
  const [hidden, setHidden] = React.useState<readonly string[]>([]);
  // 서버가 그린 것과 어긋나지 않게 화면이 뜬 뒤에 읽는다.
  React.useEffect(() => setHidden(localStorage.getItem(HIDDEN_KEY)?.split(",") ?? []), []);
  const toggle = (id: string, visible: boolean) => {
    const next = visible ? hidden.filter((item) => item !== id) : [...hidden, id];
    setHidden(next);
    localStorage.setItem(HIDDEN_KEY, next.join(","));
  };
  return (
    <div style={{ display: "grid", gap: "var(--dds-dimension-x2)", justifyItems: "start" }}>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button size="small" intent="neutral" variant="outline">보일 열</Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content>
          {columns.slice(1).map((column) => (
            <DropdownMenu.CheckboxItem
              key={idOf(column)}
              checked={!hidden.includes(idOf(column))}
              onCheckedChange={(visible) => toggle(idOf(column), visible)}
            >
              {column.header}
            </DropdownMenu.CheckboxItem>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Root>
      <DataTable data={projects} rowKey="id" caption="열을 고르는 프로젝트" columns={columns.filter((column) => !hidden.includes(idOf(column)))} />
    </div>
  );
}

type Query = { page: number; sort: DataTableSort; filters: DataTableFilters; wait: number };
/** rows가 null이면 아직 한 번도 받지 못했다 */
type Result = { query: Query; page: number; rows: Project[] | null; total: number; failed: boolean };

const PAGE_SIZE = 2;

/** 서버를 흉내 낸다. 앱에서는 `fetch(url, { signal })`로 바꾸고, 응답이 실패면 던진다 */
async function fetchProjects({ page, sort, filters }: Query, signal: AbortSignal) {
  await new Promise((resolve) => setTimeout(resolve, 400));
  signal.throwIfAborted();
  const found = projects.filter((row) => row.name.includes(filters.name ?? ""));
  if (sort) found.sort((a, b) => (sort.direction === "asc" ? 1 : -1) * a.name.localeCompare(b.name, "ko"));
  return { rows: found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: found.length };
}

/** 서버 데이터 — 요청 늦추기·취소, 쪽 이동, 실패 안내까지 앱이 갖는다 */
export function ServerData() {
  const [query, setQuery] = React.useState<Query>({ page: 1, sort: null, filters: {}, wait: 0 });
  const [result, setResult] = React.useState<Result | null>(null);
  const [selected, setSelected] = React.useState<readonly React.Key[]>([]);
  const statusRef = React.useRef<HTMLParagraphElement>(null);
  // 받은 결과의 조건과 지금 조건을 견준다. 조건이 바뀐 그 렌더부터 참이 된다.
  const loading = result?.query !== query;

  React.useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetchProjects(query, controller.signal).then(
        (data) => setResult({ ...data, query, page: query.page, failed: false }),
        () => {
          if (controller.signal.aborted) return;
          // 이전 행은 남기고 실패만 표시한다.
          setResult((last) => ({ page: 1, rows: null, total: 0, ...last, query, failed: true }));
        },
      );
    }, query.wait);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const rows = result?.rows ?? [];
  const total = result?.total ?? 0;
  const failed = !loading && result?.failed === true;
  const last = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const change = (next: Partial<Query>) => setQuery({ ...query, wait: 0, ...next });
  const retry = (
    <Button
      size="small"
      intent="neutral"
      variant="outline"
      onClick={() => {
        // 이 버튼은 곧 사라진다. 포커스를 남는 곳으로 옮긴다.
        statusRef.current?.focus();
        change({});
      }}
    >
      다시 시도
    </Button>
  );

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "var(--dds-dimension-x3)" }}>
      {failed && result?.rows ? (
        <Alert intent="critical" title="목록을 새로 불러오지 못했어요" description="아래는 이전 결과입니다." actions={retry} />
      ) : null}
      {failed && !result?.rows ? (
        <StatePanel.Root role="alert" minHeight={240}>
          <StatePanel.Title>목록을 불러오지 못했어요</StatePanel.Title>
          <StatePanel.Actions>{retry}</StatePanel.Actions>
        </StatePanel.Root>
      ) : (
        <DataTable
          manual
          data={rows}
          // 실패하면 이전 건수가 새 필터의 결과로 읽히지 않게 뺀다.
          totalCount={failed ? undefined : total}
          loading={loading}
          rowKey="id"
          caption="서버 프로젝트"
          columns={[
            { field: "name", header: "이름", sortable: true, filter: "text" },
            { field: "owner", header: "담당" },
          ]}
          sort={query.sort}
          onSortChange={(sort) => change({ sort, page: 1 })}
          filters={query.filters}
          // 글자마다 요청하지 않는다. 조건은 바로 바꾸고 요청만 늦춘다.
          onFiltersChange={(filters) => change({ filters, page: 1, wait: 250 })}
          selectable
          selectedKeys={selected}
          onSelectedKeysChange={setSelected}
        />
      )}
      <Pagination.Root aria-label="프로젝트 페이지네이션">
        <Pagination.List>
          <Pagination.Item>
            <Pagination.Previous asChild disabled={query.page === 1}>
              <button type="button" onClick={() => change({ page: query.page - 1 })} />
            </Pagination.Previous>
          </Pagination.Item>
          {Array.from({ length: last }, (_, index) => index + 1).map((page) => (
            <Pagination.Item key={page}>
              <Pagination.Link asChild isActive={page === query.page}>
                <button type="button" onClick={() => change({ page })}>
                  {page}
                </button>
              </Pagination.Link>
            </Pagination.Item>
          ))}
          <Pagination.Item>
            <Pagination.Next asChild disabled={query.page >= last}>
              <button type="button" onClick={() => change({ page: query.page + 1 })} />
            </Pagination.Next>
          </Pagination.Item>
        </Pagination.List>
      </Pagination.Root>
      {/* 쪽 이동 버튼에 포커스가 남아 있으므로 바뀐 쪽을 알린다. 건수는 표가 알린다. */}
      <p ref={statusRef} role="status" tabIndex={-1}>
        {result && rows.length > 0
          ? `${result.page}페이지, ${(result.page - 1) * PAGE_SIZE + 1}–${(result.page - 1) * PAGE_SIZE + rows.length}번째`
          : null}
      </p>
    </div>
  );
}

const teamProjects = { 디자인: projects.slice(0, 2), 개발: projects.slice(2) };

/** 목록의 대상이 바뀔 때 — 이전 팀의 행이 새 팀의 것으로 읽히지 않게 Skeleton으로 바꾼다 */
export function SkeletonOnSwitch() {
  const [team, setTeam] = React.useState<keyof typeof teamProjects>("디자인");
  const [loaded, setLoaded] = React.useState(team);
  React.useEffect(() => {
    const timer = setTimeout(() => setLoaded(team), 400);
    return () => clearTimeout(timer);
  }, [team]);
  return (
    <div style={{ display: "grid", gap: "var(--dds-dimension-x2)", justifyItems: "start" }}>
      <Button size="small" intent="neutral" variant="weak" onClick={() => setTeam(team === "디자인" ? "개발" : "디자인")}>
        다른 팀 보기
      </Button>
      <DataTable data={teamProjects[loaded]} loading={loaded !== team && "skeleton"} rowKey="id" caption={`${team} 팀 프로젝트`} columns={columns} />
    </div>
  );
}

/** 불러오는 중과 빈 결과 — 문구와 이름을 다른 언어로 바꾼다 */
export function LoadingAndLabels() {
  const [loading, setLoading] = React.useState(true);
  return (
    <div style={{ display: "grid", gap: "var(--dds-dimension-x2)", justifyItems: "start" }}>
      <Button onClick={() => setLoading(false)}>불러오기 끝내기</Button>
      <DataTable
        data={[] as Project[]}
        rowKey="id"
        caption="Projects"
        columns={columns}
        loading={loading}
        emptyText="No projects yet"
        locale="en"
        labels={{
          sort: (header) => `Sort by ${header}`,
          filter: (header) => `Filter by ${header}`,
          filterResult: (count) => `${count} results`,
          filterClear: "Clear",
          filterDone: "Done",
        }}
      />
    </div>
  );
}

/** children render prop으로 정의 — Column을 직접 그린다 */
export function ColumnChildren() {
  return (
    <DataTable data={projects} rowKey={(row) => row.id} caption="담당자별 작업">
      {({ Column }) => (
        <>
          <Column field="owner" header="담당" sortable />
          <Column field="tasks" header="작업 수" sortable align="end" />
        </>
      )}
    </DataTable>
  );
}

/** 고정 열 — pin은 width와 함께 */
export function PinnedColumn() {
  const pinned: DataColumn<Project>[] = [
    { field: "name", header: "이름", width: 200, pin: "left" },
    { field: "owner", header: "담당", width: 160 },
    { field: "tasks", header: "작업 수", width: 120, align: "end" },
  ];
  return <DataTable data={projects} rowKey="id" caption="고정 열 예시" columns={pinned} />;
}
