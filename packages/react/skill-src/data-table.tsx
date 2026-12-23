/**
 * @title DataTable
 * @summary 데이터 배열과 열 정의로 그리는 표. 정렬·필터·행 선택·열 고정·가상 스크롤을 내장한다.
 *
 * ## 언제 쓰나
 *
 * - 이미 불러온 행 데이터를 정렬하고 걸러서 보여 줄 때(관리 화면의 목록).
 * - 체크박스로 여러 행을 골라 일괄 작업을 할 때(`selectable`).
 * - 행이 많아 스크롤 가상화가 필요할 때(`virtual`).
 *
 * ## 쓰지 말 때
 *
 * - 정적인 표나 셀을 자유롭게 짜야 하면 `Table`.
 * - 서버 쪽 정렬·페이지가 필요하면 DataTable은 불러온 행만 처리한다 — `sort`·`filters`를 controlled로 두고 직접 요청하거나 `Table` + `Pagination`.
 * - 제목 + 메타 + 행 동작의 객체 목록은 `List`.
 *
 * ## 핵심 API
 *
 * | prop | 값 | 메모 |
 * | --- | --- | --- |
 * | `data` | `readonly T[]` | 행 데이터 |
 * | `rowKey` | 필드 이름 또는 `(row) => key` | 문자열·유한 숫자만 허용(아니면 에러) |
 * | `caption` | string | 필수. 표 이름 |
 * | `columns` | `DataColumn<T>[]` | 또는 `children` render prop의 `Column` (둘 중 하나만) |
 * | `selectable` | boolean | 체크박스 열. `selectedKeys`·`defaultSelectedKeys`·`onSelectedKeysChange` |
 * | `sort` · `defaultSort` · `onSortChange` | `{ id, direction: "asc" \| "desc" } \| null` | |
 * | `filters` · `defaultFilters` · `onFiltersChange` | `Record<열 id, 검색어>` | |
 * | `loading` | boolean | 행 자리에 Skeleton을 그리고 표에 `aria-busy`를 단다. 갖고 있던 행도 가리니, 이전 행을 남기는 재조회에는 주지 않는다 |
 * | `emptyText` | ReactNode | 보여 줄 행이 없을 때의 문구 |
 * | `locale` | string | 정렬·필터 비교 언어(`"ko"`). 생략하면 실행 환경의 언어다 |
 * | `labels` | `Partial<DataTableLabels>` | 고정 문구 교체: `sort`·`filter`·`filterAll`·`filterResult`·`selectAll`·`selectRow`·`scroll` |
 * | `virtual` | `{ height, rowHeight, overscan? }` | 가상 스크롤. 고정 높이 |
 *
 * `DataColumn`: `header`(필수) · `field`(데이터 키) 또는 `id` + `cell`(계산 열) · `cell?` · `sortable`(true 또는 비교 함수) · `filter`(`"text"` 또는 `{ options }`) · `align`(`start`·`center`·`end`, 숫자 열은 `end`) · `width` · `pin`(`left`·`right`, `width` 필수).
 * 열에 `width`를 하나도 안 주면 열이 내용만큼 넓어진다(가상 스크롤 제외). 하나라도 주면 표 폭이 고정돼 넘치는 글은 말줄임하고, `width`가 없는 열은 남는 폭을 똑같이 나눠 갖는다(최소 120px) — 글이 긴 열에는 `width`를 준다. 모든 열에 `width`가 있고 표가 합계보다 넓으면 비율대로 늘어난다.
 * 말줄임된 칸은 마우스를 올리면 전체 글이 툴팁으로 뜬다. 키보드·터치로는 볼 수 없으니 꼭 읽어야 하는 글이면 `width`를 넉넉히 준다.
 * 고정 열(`pin`) 옆에 열 하나(120px)도 보이지 않을 만큼 좁아지면 고정이 모두 풀려 함께 가로 스크롤된다. 넓어지면 다시 고정된다.
 * 계산 열에 `filter`를 주려면 `filterValue`도 준다. 열 id는 유일해야 하고 열이 하나도 없으면 에러다.
 * 빈 값(`null`·`undefined`·`NaN`)은 정렬 방향과 무관하게 맨 뒤에 온다. 비교 함수를 직접 주면 그 결과에 방향만 곱한다.
 * `sort`·`filters`·`selectedKeys`에 `undefined`를 넘기면 안 준 것과 같아 표가 스스로 상태를 든다. 값을 넘기다가 `undefined`로 바꾸면 비워진다. "없음"을 부모가 들려면 `null`·`{}`·`[]`를 준다.
 * 서버에서 그리면서 정렬하면(`sort`·`defaultSort`) `locale`을 준다 — 안 주면 서버와 브라우저의 언어가 다를 때 행 순서가 달라져 hydration이 어긋난다.
 * 행이 많으면 `columns`를 컴포넌트 밖이나 `useMemo`에 둔다. 정렬 비교 함수·`filterValue`를 렌더마다 새로 만들면 그때마다 모든 행을 다시 정렬·필터한다.
 * 가상 스크롤은 행 순서(`rowKey`)·정렬·필터가 바뀌거나 `loading`이 바뀔 때 맨 위로 간다. 행 내용만 바뀌면 위치를 지킨다.
 *
 * ## 접근성
 *
 * - `caption`이 표 이름이 된다. 스크롤 영역은(`virtual`이거나 내용이 넘칠 때) `"{caption} 스크롤"` region으로 키보드 포커스를 받는다.
 * - 정렬 가능한 머리글은 `"{header} 정렬"` 버튼이며 `aria-sort`가 반영된다. 필터 입력은 `"{header} 필터"` 이름을 가진다.
 * - 필터가 걸리면 `role="status"`로 결과 건수를 알린다. 이 이름과 문구는 모두 `labels`로 바꾼다.
 * - 행 선택 체크박스 이름은 `"{caption} {rowKey} 선택"`이라 `rowKey`는 사람이 읽을 수 있는 값이 좋다. 가상 스크롤에서도 `rowKey`가 안정적이어야 선택이 유지된다.
 */
import { Badge } from "@dg-design/react/badge";
import { Button } from "@dg-design/react/button";
import { type DataColumn, DataTable } from "@dg-design/react/data-table";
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
