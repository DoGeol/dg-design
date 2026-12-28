<!-- 생성 파일 — packages/react/skill-src/guides/server-list.tsx에서 만든다. 직접 고치지 않는다. -->

# 서버에서 목록 받기

서버가 정렬·필터·쪽 나누기를 하는 표 — 요청 늦추기와 취소, 쪽 이동, 불러오는 중, 실패와 다시 시도.

## 규칙

- `DataTable`에 `manual`을 켜고 서버가 정렬·필터한 현재 페이지를 `data`로 준다. 표는 받은 순서 그대로 그리고, 정렬·필터 버튼은 상태와 콜백만 바꾼다.
- 요청·늦추기·취소, 정렬이나 필터를 바꿀 때 첫 페이지로 돌리기, 오류 화면은 앱이 한다. 서버가 정렬을 지원하지 않는 열은 `sortable`을 뺀다.
- `filters`는 바로 갱신하고 **요청만** 늦춘다. `filters`를 늦추면 입력칸이 글자를 되돌려 한글 조합이 끊긴다.
- `loading`은 조건이 바뀐 그 렌더부터 켠다. effect에서 켜면 한 번 늦어, 새 필터에 이전 건수를 붙여 알린다.
- `manual`에서 `sortable` 비교 함수·`filterValue`·`locale`은 쓰이지 않는다. 계산 열은 타입 때문에 자리만 채운다(`sortable: () => 0`).
- 선택과 펼친 행은 키 목록이라 쪽을 넘겨도 남고, 머리글 체크박스는 현재 페이지의 행만 켜고 끈다.
- 실패하면 이전 행을 두고 위에 알린다. 처음부터 받지 못했으면 표 대신 `StatePanel`을 보인다. "다시 시도" 버튼은 누르면 사라지므로 포커스를 남는 곳으로 옮긴다.

## 예제

```tsx
import { Alert } from "@dg-design/react/alert";
import { Button } from "@dg-design/react/button";
import { DataTable, type DataTableFilters, type DataTableSort } from "@dg-design/react/data-table";
import { Pagination } from "@dg-design/react/pagination";
import { StatePanel } from "@dg-design/react/state-panel";
import * as React from "react";

type Project = { id: string; name: string; owner: string };

const projects: Project[] = [
  { id: "p1", name: "디자인 토큰 정리", owner: "김하나" },
  { id: "p2", name: "문서 개편", owner: "이둘" },
  { id: "p3", name: "접근성 점검", owner: "박셋" },
];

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
export function ServerList() {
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
```
