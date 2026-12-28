import type { Meta, StoryObj } from "@storybook/react-vite";
import { Avatar } from "@dg-design/react/avatar";
import { Badge } from "@dg-design/react/badge";
import { Button } from "@dg-design/react/button";
import { DataTable, type DataColumn, type DataTableFilters, type DataTableSort } from "@dg-design/react/data-table";
import { Checkbox } from "@dg-design/react/checkbox";
import { FilterToolbox } from "@dg-design/react/filter-toolbox";
import { SearchIcon } from "@dg-design/react/icon";
import { Pagination } from "@dg-design/react/pagination";
import { Select } from "@dg-design/react/select";
import { Table } from "@dg-design/react/table";
import { TextField } from "@dg-design/react/text-field";
import * as React from "react";

const meta = {
  title: "DataTable",
} satisfies Meta;

export default meta;

type User = {
  id: string;
  name: string;
  email: string;
  status: "활성" | "대기" | "정지";
};

const users: User[] = [
  { id: "U-1001", name: "김도경", email: "dokyung.kim@example.com", status: "활성" },
  { id: "U-1002", name: "이서준", email: "seojun.lee@example.com", status: "정지" },
  { id: "U-1003", name: "박하늘", email: "haneul.park@example.com", status: "활성" },
  { id: "U-1004", name: "최윤아", email: "yoona.choi@example.com", status: "대기" },
];

const statusOptions = [
  { label: "활성", value: "활성" },
  { label: "대기", value: "대기" },
  { label: "정지", value: "정지" },
];

const columns: DataColumn<User>[] = [
  { field: "name", header: "이름", sortable: true, filter: "text", width: 160, pin: "left" },
  { field: "email", header: "이메일", filter: "text", width: 280 },
  {
    field: "status",
    header: "상태",
    filter: { options: statusOptions },
    width: 140,
    pin: "right",
    cell: (user) => (
      <Badge intent={user.status === "활성" ? "positive" : "neutral"}>
        {user.status}
      </Badge>
    ),
  },
];

export const FunctionalDemo: StoryObj<typeof meta> = {
  name: "Functional demo",
  render: () => (
    <div style={{ maxWidth: 660, padding: 24 }}>
      <DataTable data={users} rowKey="id" caption="사용자 목록" columns={columns} selectable />
    </div>
  ),
};

const plainColumns = columns.map(({ width: _width, pin: _pin, ...column }) => column) as DataColumn<User>[];

/** 화면 제목 바로 아래에 놓은 표. 이름은 감추고 양 끝 칸을 제목과 맞춘다. 바탕이 표의 면과 같은 화면에서 쓴다. */
export const EdgeAligned: StoryObj<typeof meta> = {
  name: "Edge aligned",
  render: () => (
    <div style={{ padding: 24, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 32, background: "var(--dds-color-bg-layer-default)" }}>
      <section>
        <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>사용자</h2>
        <DataTable data={users} rowKey="id" caption="사용자" hideCaption flush columns={plainColumns} />
      </section>
      <section>
        <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>고르는 사용자</h2>
        <DataTable data={users} rowKey="id" caption="고르는 사용자" hideCaption flush selectable columns={plainColumns} />
      </section>
      <section>
        <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>요금</h2>
        <Table.Root flush aria-label="요금">
          <Table.Header>
            <Table.Row>
              <Table.Head>요금제</Table.Head>
              <Table.Head style={{ textAlign: "end" }}>월</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            <Table.Row>
              <Table.Cell>기본</Table.Cell>
              <Table.Cell style={{ textAlign: "end" }}>9,900원</Table.Cell>
            </Table.Row>
          </Table.Body>
        </Table.Root>
      </section>
    </div>
  ),
};

export const ColumnTags: StoryObj<typeof meta> = {
  name: "Typed Column tags",
  render: () => (
    <div style={{ maxWidth: 660, padding: 24 }}>
      <DataTable data={users} rowKey="id" caption="사용자 목록" selectable>
        {({ Column }) => (
          <>
            <Column field="name" header="이름" sortable filter="text" width={160} pin="left" />
            <Column field="email" header="이메일" filter="text" width={280} />
            <Column
              field="status"
              header="상태"
              filter={{ options: statusOptions }}
              width={140}
              pin="right"
              cell={(user) => (
                <Badge intent={user.status === "활성" ? "positive" : "neutral"}>
                  {user.status}
                </Badge>
              )}
            />
          </>
        )}
      </DataTable>
    </div>
  ),
};

const manyUsers: User[] = Array.from({ length: 10_000 }, (_, index) => ({
  id: `U-${String(index + 1).padStart(5, "0")}`,
  name: `사용자 ${index + 1}`,
  email: `user${index + 1}@example.com`,
  status: index % 3 === 0 ? "대기" : index % 5 === 0 ? "정지" : "활성",
}));

export const Virtualized: StoryObj<typeof meta> = {
  name: "10,000 rows · pinned columns",
  render: () => (
    <div style={{ maxWidth: 660, padding: 24 }}>
      <DataTable
        data={manyUsers}
        rowKey="id"
        caption="가상 사용자 목록"
        columns={columns}
        selectable
        virtual={{ height: 480, rowHeight: 44 }}
      />
    </div>
  ),
};

export const Empty: StoryObj<typeof meta> = {
  name: "Empty",
  render: () => (
    <div style={{ maxWidth: 660, padding: 24 }}>
      <DataTable data={[]} rowKey="id" caption="빈 사용자 목록" columns={columns} />
    </div>
  ),
};

const longUsers: User[] = [
  ...users,
  {
    id: "U-1005",
    name: "이름이 아주 긴 외부 협력사 담당자 계정",
    email: "a.very.long.address.that.does.not.fit.in.the.column@partners.example.com",
    status: "대기",
  },
];

/** 내용이 열 width보다 길어도 열은 늘지 않고 말줄임된다. 왼쪽 고정 열 둘이 스크롤해도 겹치지 않아야 한다. */
export const LongContent: StoryObj<typeof meta> = {
  name: "Long content",
  render: () => (
    <div style={{ width: 460 }}>
      <DataTable
        data={longUsers}
        rowKey="id"
        caption="긴 사용자 목록"
        selectable
        columns={[
          { field: "email", header: "이메일", sortable: true, width: 160, pin: "left" },
          { field: "name", header: "이름", width: 120, pin: "left" },
          {
            id: "avatar",
            header: "사진",
            width: 300,
            cell: () => (
              <Avatar.Root>
                <Avatar.Fallback>사</Avatar.Fallback>
                <Avatar.Badge>
                  <Badge>1</Badge>
                </Avatar.Badge>
              </Avatar.Root>
            ),
          },
          { id: "memo", header: "메모", cell: (user) => `${user.name} — ${user.email}` },
          { field: "status", header: "상태", width: 100 },
        ]}
      />
    </div>
  ),
};

/** 첫 요청 — 아직 받은 행이 없어 Skeleton을 그린다. */
export const Loading: StoryObj<typeof meta> = {
  name: "Loading",
  render: () => (
    <div style={{ maxWidth: 660, padding: 24 }}>
      <DataTable data={[]} rowKey="id" caption="사용자 목록" columns={columns} selectable loading />
    </div>
  ),
};

/** 폭을 안 준 표가 옆 패널과 나란히 있다. 필터로 0건이 되거나 화면이 좁아져도 패널 폭 200px이 그대로여야 한다. */
export const BesidePanel: StoryObj<typeof meta> = {
  name: "Beside a panel",
  render: () => (
    <div style={{ display: "flex", gap: 8 }}>
      <div style={{ flex: 1 }}>
        <DataTable
          data={users}
          rowKey="id"
          caption="사용자 목록"
          columns={[{ field: "name", header: "이름", filter: "text" }, { field: "status", header: "상태" }]}
          emptyText="조건에 맞는 사용자가 없습니다. 필터를 지우거나 다른 이름으로 찾아보세요."
        />
      </div>
      <aside aria-label="상세" style={{ width: 200 }}>사용자를 고르면 상세가 보입니다.</aside>
    </div>
  ),
};

/** 좌우 고정 열 사이에 버튼이 있고, 부모가 렌더마다 data·columns 배열을 새로 만든다. 선택도 부모가 든다. */
export const PinnedActions: StoryObj<typeof meta> = {
  name: "Pinned columns with actions",
  render: function PinnedActionsStory() {
    const [selected, setSelected] = React.useState<readonly React.Key[]>([]);
    const action = (label: string): DataColumn<User> => ({
      id: label,
      header: label,
      width: 160,
      cell: (user) => <Button size="xsmall" variant="weak">{`${user.id} ${label}`}</Button>,
    });
    return (
      <div style={{ width: 420 }}>
        <DataTable
          data={manyUsers.filter((user) => user.status !== "정지")}
          rowKey="id"
          caption="작업 목록"
          selectable
          selectedKeys={selected}
          onSelectedKeysChange={setSelected}
          virtual={{ height: 320, rowHeight: 44 }}
          columns={[
            { field: "name", header: "이름", width: 100, pin: "left", sortable: true },
            action("편집"),
            action("복제"),
            action("공유"),
            { field: "status", header: "상태", width: 80, pin: "right" },
          ]}
        />
      </div>
    );
  },
};

/** 64px 열, 끝·가운데 정렬, 잘리는 머리글의 필터. 화면 밖 열에 걸린 필터까지 버튼 하나로 지운다. */
export const FilterHeaders: StoryObj<typeof meta> = {
  name: "Filter headers",
  render: function FilterHeadersStory() {
    const [filters, setFilters] = React.useState<DataTableFilters>({ status: "대기" });
    return (
      <div style={{ display: "grid", gap: 8, justifyItems: "start", width: 620 }}>
        <Button size="small" intent="neutral" variant="ghost" disabled={Object.keys(filters).length === 0} onClick={() => setFilters({})}>
          필터 모두 지우기
        </Button>
        <DataTable
          data={users}
          rowKey="id"
          caption="정렬별 필터"
          selectable
          filters={filters}
          onFiltersChange={setFilters}
          columns={[
            { field: "name", header: "이름", sortable: true, filter: "text", width: 64 },
            { field: "email", header: "회사에서 쓰는 대표 이메일 주소", sortable: true, filter: "text", width: 160 },
            { id: "seats", header: "좌석", align: "end", cell: (user) => user.id.slice(2), sortable: (a, b) => a.id.localeCompare(b.id), filter: "text", filterValue: (user) => user.id, width: 120 },
            { id: "plan", header: "요금제", align: "center", cell: () => "기본", sortable: () => 0, filter: "text", filterValue: () => "기본", width: 140 },
            { field: "status", header: "상태", filter: { options: statusOptions }, width: 120 },
          ]}
        />
      </div>
    );
  },
};

/** 찾는 일이 화면의 주된 목적이면 열 필터 대신 표 위에 막대를 둔다. 거르는 코드는 앱이 갖는다. */
export const FilterBar: StoryObj<typeof meta> = {
  name: "Filter bar above the table",
  render: function FilterBarStory() {
    const [query, setQuery] = React.useState("");
    const [status, setStatus] = React.useState("전체");
    const rows = users.filter(
      (user) => `${user.name} ${user.email}`.includes(query) && (status === "전체" || user.status === status),
    );
    return (
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12, maxWidth: 660 }}>
        <FilterToolbox.Root aria-label="사용자 필터">
          <FilterToolbox.Chips>
            <TextField
              aria-label="사용자 검색"
              placeholder="이름, 이메일 검색"
              prefix={<SearchIcon size={16} />}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              style={{ flex: "1 1 12rem", maxWidth: "16rem" }}
            />
            <Select.Root value={status} onValueChange={setStatus} presentation="auto">
              <Select.Trigger variant="chip" active={status !== "전체"} aria-label="상태">{`상태: ${status}`}</Select.Trigger>
              <Select.Content title="상태">
                {["전체", "활성", "대기", "정지"].map((option) => (
                  <Select.Option key={option} value={option}>{option}</Select.Option>
                ))}
              </Select.Content>
            </Select.Root>
          </FilterToolbox.Chips>
          <FilterToolbox.Count>{rows.length}건</FilterToolbox.Count>
          <FilterToolbox.Actions>
            <Button size="small" intent="neutral" variant="ghost" disabled={!query && status === "전체"} onClick={() => { setQuery(""); setStatus("전체"); }}>
              초기화
            </Button>
          </FilterToolbox.Actions>
        </FilterToolbox.Root>
        <DataTable
          data={rows}
          rowKey="id"
          caption="사용자 목록"
          emptyText="조건에 맞는 사용자가 없습니다."
          columns={[
            { field: "name", header: "이름", sortable: true, width: 160 },
            { field: "email", header: "이메일", width: 280 },
            { field: "status", header: "상태", width: 140 },
          ]}
        />
      </div>
    );
  },
};

const LOADING = { 끝: false, "이전 행 + 막대": true, Skeleton: "skeleton" } as const;

/** 다시 불러오는 두 모양. 왼쪽은 가로로 넘치는 표, 오른쪽은 고정 머리글로 세로 스크롤하는 표다. */
export const LoadingShapes: StoryObj<typeof meta> = {
  name: "Loading shapes",
  render: function LoadingShapesStory() {
    const [shape, setShape] = React.useState<keyof typeof LOADING>("끝");
    return (
      <div style={{ display: "grid", gap: 16, justifyItems: "start" }}>
        <div role="group" aria-label="불러오기" style={{ display: "flex", gap: 8 }}>
          {(Object.keys(LOADING) as (keyof typeof LOADING)[]).map((name) => (
            <Button key={name} size="small" intent="neutral" variant={name === shape ? "solid" : "weak"} aria-pressed={name === shape} onClick={() => setShape(name)}>
              {name}
            </Button>
          ))}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 24, maxWidth: "100%" }}>
          <div style={{ width: 380, maxWidth: "100%" }}>
            <DataTable data={users} rowKey="id" caption="사용자 목록" columns={columns} selectable loading={LOADING[shape]} />
          </div>
          <div style={{ width: 380, maxWidth: "100%" }}>
            <DataTable
              data={manyUsers}
              rowKey="id"
              caption="긴 사용자 목록"
              columns={columns}
              selectable
              loading={LOADING[shape]}
              virtual={{ height: 320, rowHeight: 44 }}
            />
          </div>
        </div>
      </div>
    );
  },
};

type ServerQuery = { page: number; sort: DataTableSort; filters: DataTableFilters };
const SERVER_PAGE = 20;
const FIRST_QUERY: ServerQuery = { page: 1, sort: null, filters: {} };

/** 서버를 흉내 낸다. 정렬은 이름의 숫자 순서라 표가 스스로 정렬한 결과와 다르다. */
function answer({ page, sort, filters }: ServerQuery) {
  const found = manyUsers.filter(
    (user) => user.name.includes(filters.name ?? "") && (!filters.status || user.status === filters.status),
  );
  if (sort) found.sort((a, b) => (sort.direction === "asc" ? 1 : -1) * (Number(a.id.slice(2)) - Number(b.id.slice(2))));
  return { page, total: found.length, rows: found.slice((page - 1) * SERVER_PAGE, page * SERVER_PAGE) };
}

/** 정렬·필터·쪽 나누기를 서버가 한다. "응답 붙잡기"를 켜면 요청 중인 모습이 멈춰 있다. */
export const Server: StoryObj<typeof meta> = {
  name: "Server data",
  render: function ServerStory() {
    const [query, setQuery] = React.useState(FIRST_QUERY);
    const [held, setHeld] = React.useState(false);
    const [skeleton, setSkeleton] = React.useState(false);
    const [selected, setSelected] = React.useState<readonly React.Key[]>([]);
    const [result, setResult] = React.useState(() => ({ query: FIRST_QUERY, ...answer(FIRST_QUERY) }));
    const loading = result.query !== query;

    React.useEffect(() => {
      if (held || !loading) return;
      const timer = setTimeout(() => setResult({ query, ...answer(query) }), 400);
      return () => clearTimeout(timer);
    }, [query, held, loading]);

    const last = Math.max(1, Math.ceil(result.total / SERVER_PAGE));
    return (
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12, maxWidth: 660 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
          <Checkbox checked={held} onChange={(event) => setHeld(event.target.checked)}>응답 붙잡기</Checkbox>
          <Checkbox checked={skeleton} onChange={(event) => setSkeleton(event.target.checked)}>요청마다 Skeleton</Checkbox>
        </div>
        <DataTable
          manual
          data={result.rows}
          totalCount={result.total}
          loading={loading && (skeleton ? "skeleton" : true)}
          rowKey="id"
          caption="서버 사용자 목록"
          columns={columns}
          sort={query.sort}
          onSortChange={(sort) => setQuery({ ...query, sort, page: 1 })}
          filters={query.filters}
          onFiltersChange={(filters) => setQuery({ ...query, filters, page: 1 })}
          selectable
          selectedKeys={selected}
          onSelectedKeysChange={setSelected}
        />
        <Pagination.Root>
          <Pagination.List>
            <Pagination.Item>
              <Pagination.Previous asChild disabled={query.page === 1}>
                <button type="button" onClick={() => setQuery({ ...query, page: query.page - 1 })} />
              </Pagination.Previous>
            </Pagination.Item>
            <Pagination.Item>
              <Pagination.Next asChild disabled={query.page >= last}>
                <button type="button" onClick={() => setQuery({ ...query, page: query.page + 1 })} />
              </Pagination.Next>
            </Pagination.Item>
          </Pagination.List>
        </Pagination.Root>
        <p role="status" style={{ margin: 0 }}>{`${result.page}/${last}페이지 · ${selected.length}개 선택됨`}</p>
      </div>
    );
  },
};
