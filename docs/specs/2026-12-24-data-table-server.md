# DataTable 서버 모드 스펙

## 메타

- 생성: 2026-12-24 · 검토: 2026-12-24
- 상태: **구현 완료(2026-12-24)**
- 대상: `@dg-design/react/data-table`. 새 의존성·새 토큰 없음.
- 기준: 구현 전, 커밋 전 변경을 포함한 작업 트리(머리글 필터 버튼, `loading`, `emptyText`, `labels`가 들어온 상태). 줄 번호도 이 시점이다. 이 네 가지는 react 0.31.1에 없고 아직 배포하지 않았다.
- 근거: [Table v2 구현 중 결정](../decisions/2026-09-25-table-v2-implementation.md)(서버 데이터는 후속), [구성 규칙](../decisions/2026-09-05-component-composition-rules.md).
- 판별: 요청·쪽 번호·오류 문구는 앱의 것이라 넣지 않는다(순서 1). 기존 컴포넌트에 스위치 하나로 표현되므로 새 컴포넌트가 아니라 prop을 더한다(순서 6).

## 문제

서버가 쪽을 나누고 정렬·필터까지 끝낸 20행을 `data`로 넘겨도, 표가 그 20행을 다시 정렬하고 거른다(`use-data-table-state.ts:74`). 그래서 네 가지가 틀린다.

1. 서버의 정렬 기준(한글 순서, 빈 값 위치)과 다르면 현재 페이지의 행 순서가 바뀐다.
2. 서버 검색이 표의 "포함 여부"보다 넓으면(초성, 다른 필드) 맞게 온 행이 사라진다.
3. 결과 안내가 전체 1,240건이 아니라 "필터 결과 20건"으로 읽힌다(`DataTable.tsx:146`).
4. `loading`을 주면 보던 행이 Skeleton 5줄로 바뀌어, 정렬을 누를 때마다 표 높이가 접혔다 펴진다(`DataTableBody.tsx:50`). 안 주면 요청 중이라는 표시가 없다.

지금 우회할 방법은 정렬에만 있다(`sortable: () => 0`이면 받은 순서가 남는다). 필드 열의 필터는 끌 방법이 없어 열에서 `filter`를 빼야 하고, 그러면 머리글의 필터 버튼도 사라진다. 예제만으로는 풀리지 않는다.

## 가장 작은 API

| prop | 형 | 뜻 |
| --- | --- | --- |
| `manual` | `boolean` (기본 `false`) | `data`가 이미 정렬·필터된 현재 페이지다. 표는 행을 받은 순서 그대로 그리고, 정렬·필터 버튼은 상태와 콜백만 바꾼다 |
| `totalCount` | `number` | `manual`일 때만 쓴다. 현재 필터에 맞는 전체 건수. `labels.filterResult`에 들어간다 |

`labels`에 새 항목은 없다. `manual`이면 `selectAll`의 기본 문구만 `"{caption} 현재 페이지 전체 선택"`으로 바뀐다. `loading`은 prop을 늘리지 않고 값에 `"skeleton"`을 더해 `boolean | "skeleton"`이 된다(아래 "요청 중").

```tsx
const [query, setQuery] = React.useState<Query>({ page: 1, sort: null, filters: {} });
const [selected, setSelected] = React.useState<readonly React.Key[]>([]);
const { rows, total, loading } = useProjects(query); // 앱의 요청 코드. 늦추기·취소도 앱이 한다

<DataTable
  manual
  data={rows}
  totalCount={total}
  loading={loading}
  rowKey="id"
  caption="프로젝트 목록"
  columns={columns}
  sort={query.sort}
  onSortChange={(sort) => setQuery({ ...query, sort, page: 1 })}
  filters={query.filters}
  onFiltersChange={(filters) => setQuery({ ...query, filters, page: 1 })}
  selectable
  selectedKeys={selected}
  onSelectedKeysChange={setSelected}
/>
<Pagination.Root>…</Pagination.Root>
```

이렇게 정한 이유:

- **스위치는 하나.** TanStack Table은 `manualPagination`·`manualSorting`·`manualFiltering`으로 나누지만, 서버가 쪽을 나눴다면 로컬 정렬·필터는 언제나 틀린다. 서버가 어떤 열의 정렬을 지원하지 않으면 그 열의 `sortable`을 뺀다.
- **`totalCount`만으로 켜지 않는다.** 커서 방식처럼 전체 건수를 모르는 서버가 있고, 건수 prop이 정렬 방식까지 바꾸는 것은 이름에서 읽히지 않는다.
- **`totalCount`를 `labels.filterResult: () => …`로 대신하지 않는다.** 가능은 하지만, 앱이 번역용으로 함께 쓰는 `labels`의 `(count) => …`가 서버 표에서는 페이지 행 수를 결과 건수로 말하게 된다.
- **`page`·`pageSize`는 받지 않는다.** 표가 쓸 곳이 없다. 쪽은 앱이 `Pagination`으로 조합한다.

## 동작 계약

**정렬·필터**
- 정렬 순환(없음 → 오름 → 내림 → 없음), 필터 창, `aria-sort`, 걸린 필터 표시는 그대로다. `sortable`에 준 비교 함수, `filterValue`, `locale`은 `manual`에서 쓰지 않는다.
- `null` 정렬은 "서버 기본 순서"다. 첫 페이지로 돌리는 일은 앱이 콜백에서 한다.
- 열은 `field` + `cell`로 정의하면 `sortable: true`와 `filter`를 바로 쓴다. 타입은 바꾸지 않는다. 계산 열(`id`)은 지금처럼 비교 함수와 `filterValue`가 타입에서 필요하고, 불리지 않는다.

**제어·비제어** — 둘 다 된다. 비제어면 표가 상태를 들고 콜백으로만 알린다. 제어인데 앱이 콜백을 무시하면 `aria-sort`도 행도 그대로다. 비제어인데 요청하지 않으면 표시만 바뀐다.

**선택**
- 키 목록이라 쪽·정렬·필터가 바뀌어도 남는다. 지금 구현이 이미 그렇다(`use-data-table-state.ts:93-108`). 비제어는 표가 마운트돼 있는 동안 남는다.
- 머리글 체크박스는 **받은 행만** 켜고 끈다. 다른 페이지에서 고른 키는 건드리지 않고, 체크·일부 선택 표시도 현재 페이지 기준이다.
- 필터를 바꿔도 비우지 않는다. "12개 선택됨 · 선택 해제"와 "1,240건 모두 선택"은 앱이 표 밖에 둔다. 표는 받지 않은 행의 키를 알 수 없다.

**요청 중** — `manual`과 무관하게 규칙은 하나다. `loading`이 아직 배포 전이라 깨지는 소비 코드가 없다.
- `loading` + 빈 `data`: Skeleton. 첫 요청이 여기에 든다. "행이 없다"는 `data` 기준이다. 일반 표에서 필터로 0건이 된 것은 빈 문구와 막대다.
- `loading="skeleton"`: `data`에 행이 있어도 Skeleton이다. 막대는 없다. 고른 키는 남지만 행 안의 포커스는 사라지고 가상 스크롤은 맨 위로 간다.
- `loading` + 행이 있는 `data`: 이전 행을 그대로 두고 표 위쪽 가장자리에 막대(`Progress indeterminate`, 6px)를 겹친다. 표 높이는 바뀌지 않는다. `aria-busy`는 지금처럼 단다.
- 막대는 스크롤 영역의 맨 위에 붙어 caption 또는 고정 머리글 칸의 위 여백(8px·12px) 안에 들어간다. 글자와 아이콘을 덮지 않는다. 다만 가상 스크롤 표를 caption 높이보다 적게 내린 동안에는, 위로 밀려나며 이미 잘리고 있는 caption 글자 위를 지난다.
- 막대는 `aria-hidden`이고 `pointer-events: none`이다. 요청 중이라는 사실은 `aria-busy`가 갖고, 아래에 겹친 정렬·필터 버튼의 누르는 영역을 가리지 않는다.
- 이전 행은 흐리게 하지 않는다. 투명도를 주면 보조 글자색의 대비가 기준 아래로 내려갈 수 있다. 행의 링크와 체크박스도 막지 않는다. 막으면 포커스가 사라진다.

**빈 결과·오류**
- 0건은 `emptyText`다. 전체는 있는데 현재 페이지만 비면(마지막 페이지의 행을 모두 지웠을 때) 앱이 앞 페이지로 옮긴다.
- 오류 prop은 두지 않는다. 첫 요청 실패는 표 자리에 `StatePanel`, 재조회 실패는 이전 행을 두고 표 위에 `Alert` + "다시 시도"를 앱이 그린다. 실패하면 `totalCount`를 빼 이전 건수가 새 필터의 결과로 읽히지 않게 한다. 예제에 넣었다.

**낭독**
- 필터가 걸려 있고 요청이 끝나면 `role="status"`로 `labels.filterResult(totalCount)`를 알린다. 요청 중에는 비웠다가 다시 채우므로 건수가 같아도 응답마다 알린다. 표는 요청 이유를 모르므로 **필터를 건 채 정렬하거나 페이지를 옮겨도** 건수를 다시 읽는다.
- 앱은 `filters`가 바뀐 **그 렌더부터** `loading`을 켠다. 요청을 늦추는 250ms도 포함이다. 아니면 방금 건 필터에 이전 전체 건수를 붙여 알린다. 예제는 "받은 결과의 조건 ≠ 지금 조건"으로 `loading`을 계산한다. effect에서 켜면 한 번 늦는다.
- `manual`인데 `totalCount`가 없으면 표와 필터 창 모두 건수를 내지 않는다.
- 몇 페이지인지는 표가 모른다. 포커스가 `Pagination` 버튼에 남아 있으므로 앱이 "3페이지, 41–60번째"를 `role="status"`로 둔다(예제). 건수는 넣지 않아 위 안내와 겹치지 않게 한다.

**키보드·포커스·IME**
- 정렬·필터 버튼과 열린 창은 응답 전후로 다시 만들지 않는다. 입력칸의 포커스와 커서가 남는다.
- 행 안에 포커스가 있는데 새 응답에 그 행이 없으면 포커스가 사라진다. 같은 키가 있으면 남는다. 지금의 로컬 필터와 같다.
- 글자 필터는 조합 중인 글자를 포함해 입력마다 `onFiltersChange`를 부른다(지금과 같다). 앱은 `filters`를 바로 갱신하고 **요청만** 250ms쯤 늦춘다. `filters` 갱신을 늦추면 입력칸이 글자를 되돌려 한글 조합이 끊긴다. 늦은 응답은 앱이 `AbortController`로 버린다.

**가상 스크롤** — 받은 행 안에서만 동작한다. `aria-rowcount`도 지금처럼 받은 행 기준이다. 행 순서가 바뀌거나 정렬·필터를 누르면 맨 위로 가고, 이전 행을 둔 `loading` 변화만으로는 움직이지 않는다. Skeleton이 나타나거나 사라지면 맨 위로 간다. 끝에 행을 덧붙이는 무한 스크롤은 다루지 않는다. 지금은 덧붙이면 맨 위로 간다(`use-virtual-viewport.ts:95`).

**터치·모바일** — 필터는 하단 Sheet 그대로다. 표가 가려진 동안에는 창 안의 `role="status"`가 전체 건수를 알린다. 새로 누르는 요소는 없다.

**SSR** — `manual`이면 받은 순서 그대로 그려 언어 차이로 생기는 hydration 불일치가 없고 `locale`도 필요 없다.

## 재사용한 기존 코드

줄 번호는 구현 전 기준이다. `packages/react/src/data-table/view/` 기준.

| 위치 | 쓰는 방법 |
| --- | --- |
| `use-data-table-state.ts:25-40` `useProcessedRows` | `manual`이면 `useRef` 다음 줄에서 `data`를 그대로 돌려준다 |
| `use-data-table-state.ts:75` `NO_ROWS` | Skeleton 여부(`loading === "skeleton" \|\| (loading && data.length === 0)`)를 세 번째 인자로 받아 판정한다 |
| `DataTable.tsx:132,166,196` | 가상 스크롤·`aria-rowcount`·본문에 `loading` 대신 Skeleton 여부를 넘긴다. `aria-busy`(165)와 건수(146)는 `loading` 그대로 |
| `DataTable.tsx:69-84` 기본 문구 | `manual`일 때 `selectAll` 기본값만 바꾼다. 소비자의 `labels`가 이긴다 |
| `DataTable.tsx:146,161`, `DataTableColumnFilter.tsx:54` | 건수 문자열을 만드는 곳은 146줄 하나다. 표시와 낭독은 그대로 |
| `../../progress/Progress.tsx` | 막대. 움직임 줄이기와 고대비 처리가 이미 있다 |

새로 쓴 코드: 위 분기와 막대를 겹치는 sticky 상자(높이 0, 고정 머리글보다 위) CSS. 상자는 스크롤 영역의 직접 자식이라 폭이 이미 보이는 폭이다. 실측 폭 변수(`--dds-data-view-width`)는 필요 없었다. `use-virtual-viewport.ts`·머리글·본문·모델은 고치지 않는다.

## 하지 않는 것

- 쪽 번호·페이지 크기 UI, 요청·캐시·늦추기, URL 연결. 앱이 한다.
- 정렬·필터별 개별 스위치, 여러 열 정렬.
- "전체 결과 선택" 배너, 오류 prop, 무한 스크롤.

## 합격 조건

1. `manual`이면 정렬·필터를 걸어도 행이 `data` 순서 그대로 모두 보이고, 비교 함수와 `filterValue`는 불리지 않는다. `aria-sort`와 콜백 값은 로컬 표와 같다.
2. `totalCount={1240}`에 필터가 걸리면 표의 `role="status"`와 필터 창이 "필터 결과 1240건"을 보인다. `loading` 동안과 `totalCount`가 없을 때는 둘 다 비어 있다.
3. 1페이지에서 두 행을 고르고 `data`를 2페이지로 바꿔 머리글 체크박스를 켰다 끄면 1페이지의 두 키가 남는다. 제어와 비제어 모두 같다.
4. `manual`의 머리글 체크박스 이름은 "현재 페이지 전체 선택"으로 끝나고 `labels.selectAll`을 주면 그 문구다.
5. `loading` + 행 있음: 이전 행과 `aria-busy`와 막대가 있고 Skeleton은 없다. 행 없음 또는 `loading="skeleton"`: Skeleton이 있고 막대는 없다. 기존 `loading` 테스트(`DataTable.test.tsx:301`)는 `data`를 빈 배열로 바꿔 유지한다.
6. 필터 창에 입력하는 동안 `loading`과 `data`가 바뀌어도 입력칸이 같은 요소이고 포커스가 남는다.
7. 가상 스크롤: 같은 행으로 재조회하면 `scrollTop`이 남고, 다른 페이지가 오면 0이 된다.
8. (Playwright) 재조회 전후로 표 높이가 같고, 가로로 스크롤한 표에서도 막대가 보이는 폭을 채운다. 막대가 떠 있는 동안에도 머리글 버튼의 위쪽 끝이 눌리고 caption·머리글 글자를 덮지 않는다. 고정 머리글, 다크, 움직임 줄이기, 고대비에서도 보인다.
9. 스킬 예제에 요청 늦추기·취소·`Pagination`(`asChild` 버튼)·실패 안내를 넣은 서버 표가 있고 typecheck와 스모크 테스트를 통과한다. 두 `loading` 모양의 차이와 고르는 기준도 스킬 문서에 있다.

문서: 앞선 결정·스펙의 "서버 데이터 제외" 문장을 개정했다.

## 남은 한계

- Safari(WebKit)에서 오른쪽에서 왼쪽으로 쓰는 문서의 표를 가로로 스크롤하면 막대가 표와 함께 밀린다. `aria-busy`와 이전 행은 그대로다. Chromium은 문제없다.
- Firefox에서는 막대를 실제로 확인하지 못했다.

## 결정된 내용

**다시 불러오는 동안 이전 행을 어떻게 할까** — 사용자 결정(2026-12-24): 두 모양을 모두 고를 수 있게 한다. 초안의 추천은 막대 하나였다.

| `loading` | 행이 있을 때 | 행이 없을 때 |
| --- | --- | --- |
| `true` | 이전 행 + 얇은 진행 막대 | Skeleton |
| `"skeleton"` | Skeleton | Skeleton |

- `true`: 정렬·필터·쪽 이동처럼 같은 목록을 다시 불러올 때. 표가 접혔다 펴지지 않고 읽던 자리가 남는다. 대신 응답이 올 때까지 머리글의 정렬 표시와 행 순서가 어긋나 보인다.
- `"skeleton"`: 다른 팀·다른 탭처럼 목록의 대상이 바뀌어 이전 행을 새 결과로 오해하면 안 될 때.
