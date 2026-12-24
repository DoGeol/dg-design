<!-- 생성 파일 — packages/react/skill-src/guides/bulk-actions.tsx에서 만든다. 직접 고치지 않는다. -->

# 여러 건 처리하기

표에서 여러 행을 골라 한 번에 처리하는 흐름 — 막대 자리, 섞인 행, 확인, 일부 실패, 응답을 잃었을 때, 끝난 뒤 포커스.

## 먼저 정할 것

| 일의 성격 | 하는 일 |
| --- | --- |
| 되돌릴 수 있다(보관, 라벨) | 묻지 않고 처리하고 Toast의 `action`으로 "실행 취소"를 준다. 이번에 바뀐 행만 되돌린다 |
| 되돌릴 수 없다(발송, 삭제) | Dialog로 한 번 묻는다. 아래 예제가 이 경우다. 버튼 이름은 "확인"이 아니라 "2건 발송"처럼 행동으로 쓴다 |

## 규칙

- 막대는 표 바로 앞에 `position: sticky`로 붙인다. 화면 아래에 두면 Toast가 버튼을 덮고 키보드로 멀다.
- 고르기 전에도 막대를 그려 전체 건수를 보이고, 버튼은 `visibility: hidden`으로 자리만 남긴다. 고를 때 막대가 나타나면 표가 밀린다.
- 처리할 수 없는 행도 고르게 둔다. 막대에 처리할 수를, 확인 창에 뺄 수와 이유를 보인다.
- 보이지 않는 행은 처리하지 않는다. 조건을 바꾸면 가려진 행의 선택을 푼다. 머리글 필터(열의 `filter`)는 가려진 선택을 남기므로 표 위에서 거른다.
- 확인 창을 열 때 정한 id만 보낸다. 일부만 되면 창을 닫지 않고, 남은 행만 다시 시도하게 한다.
- 응답을 잃으면 실패라고 단정하지 않는다. 다시 보내지 않고 목록을 다시 불러오며, 그전에는 다음 처리를 막는다. 서버도 이미 처리한 행은 건너뛰어야 한다.
- 다시 불러온 결과는 "앞서 요청한 2건"으로 말한다. 그사이 고른 다른 행의 결과로 읽히면 안 된다. 목록에 없는 행은 확인하지 못했다고 알린다.
- 끝나면 결과를 Toast로 알리고 포커스를 막대로 옮긴다. 누른 버튼은 숨겨졌고, 제목으로 옮기면 화면이 맨 위로 튄다.

## 여러 쪽에 걸친 선택

- 쪽을 넘기면 선택을 푼다. 남기려면 고른 행을 따로 들고 "다른 쪽 3건 포함"이라고 보인다.
- 머리글 체크박스는 지금 쪽만 고른다. "조건에 맞는 1,204건 모두"는 버튼을 따로 두고 id 대신 조건과 건수를 보낸다. 서버의 건수가 다르면 다시 묻는다.

## 예제

```tsx
import { Alert } from "@dg-design/react/alert";
import { Button } from "@dg-design/react/button";
import { FilterChip } from "@dg-design/react/chip";
import { type DataColumn, DataTable } from "@dg-design/react/data-table";
import { Dialog } from "@dg-design/react/dialog";
import { Toast, useToast } from "@dg-design/react/toast";
import * as React from "react";

interface Order {
  id: string;
  customer: string;
  shipped: boolean;
}

interface OrderListProps {
  initialOrders?: Order[];
  loadOrders?: () => Promise<Order[]>;
  /** 발송한 id를 돌려준다. 응답을 잃으면 던진다 */
  shipOrders?: (ids: string[]) => Promise<string[]>;
}

const sample: Order[] = [
  { id: "1001", customer: "김하나", shipped: false },
  { id: "1002", customer: "이둘", shipped: true },
  { id: "1003", customer: "박셋", shipped: false },
  { id: "1004", customer: "최넷", shipped: false },
];

const request = async (init?: RequestInit) => {
  // 응답이 없으면 끊어야 창을 닫을 수 있다.
  const response = await fetch("/api/orders", { signal: AbortSignal.timeout(15_000), ...init });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
};
const requestOrders = (): Promise<Order[]> => request();
const requestShip = (ids: string[]): Promise<string[]> =>
  request({
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids, shipped: true }),
  });

const columns: DataColumn<Order>[] = [
  { field: "id", header: "주문 번호", width: 120 },
  { field: "customer", header: "주문자" },
  { field: "shipped", header: "상태", width: 120, cell: (order) => (order.shipped ? "발송됨" : "발송 전") },
];

const isReady = (order: Order) => !order.shipped;

function OrderList({ initialOrders = sample, loadOrders = requestOrders, shipOrders = requestShip }: OrderListProps) {
  const toast = useToast();
  const [orders, setOrders] = React.useState(initialOrders);
  const [readyOnly, setReadyOnly] = React.useState(false);
  const [selected, setSelected] = React.useState<readonly React.Key[]>([]);
  const [open, setOpen] = React.useState(false);
  const [batch, setBatch] = React.useState({ ids: [] as string[], skipped: 0 });
  const [pending, setPending] = React.useState(false);
  const [problem, setProblem] = React.useState<"none" | "partial" | "lost">("none");
  const barRef = React.useRef<HTMLDivElement>(null);
  const finished = React.useRef(false);
  // 보낸 것이 처리됐는지 모른다. 목록을 다시 불러와야 풀린다.
  const unsure = React.useRef(false);

  const rows = readyOnly ? orders.filter(isReady) : orders;
  const picked = rows.filter((order) => selected.includes(order.id));
  const targets = picked.filter(isReady);
  const focusBar = () => barRef.current?.focus({ preventScroll: true });

  // 위로 Tab하면 행이 막대 뒤에 숨는다. scroll-padding으로 풀면 막대의 버튼이 포커스를 받을 때 화면이 튄다.
  const revealRow = ({ target }: React.FocusEvent) => {
    const row = target.matches(":focus-visible") && target.closest("tr");
    if (!row || !barRef.current) return;
    if (row.getBoundingClientRect().top < barRef.current.getBoundingClientRect().bottom) row.scrollIntoView({ block: "center" });
  };

  // 창이 닫힌 다음이어야 막대가 포커스를 받는다.
  React.useEffect(() => {
    if (open || !finished.current) return;
    finished.current = false;
    focusBar();
  }, [open]);

  const ask = () => {
    // 앞의 결과를 모르면 같은 창을 다시 연다. 새로 물으면 두 번 보내게 된다.
    if (!unsure.current) {
      setBatch({ ids: targets.map((order) => order.id), skipped: picked.length - targets.length });
      setProblem("none");
    }
    setOpen(true);
  };

  const finish = (title: string) => {
    finished.current = true;
    setOpen(false);
    toast({ title });
  };

  const ship = async () => {
    setPending(true);
    try {
      const shipped = await shipOrders(batch.ids);
      const left = batch.ids.filter((id) => !shipped.includes(id));
      setOrders((prev) => prev.map((order) => (shipped.includes(order.id) ? { ...order, shipped: true } : order)));
      setSelected(left);
      if (left.length === 0) finish(`${shipped.length}건을 발송했습니다`);
      else {
        setBatch({ ids: left, skipped: 0 });
        setProblem("partial");
      }
    } catch {
      unsure.current = true;
      setProblem("lost");
    }
    setPending(false);
  };

  const reload = async () => {
    setPending(true);
    try {
      const loaded = await loadOrders();
      const sent = loaded.filter((order) => batch.ids.includes(order.id));
      const left = sent.filter(isReady).length;
      const missing = batch.ids.length - sent.length;
      const problems = [
        left > 0 && `${left}건은 아직 발송 전입니다`,
        missing > 0 && `${missing}건은 목록에 없어 확인하지 못했습니다`,
      ].filter(Boolean);
      setOrders(loaded);
      // 창을 닫고 다른 행을 골랐을 수 있다. 그 선택은 남긴다.
      setSelected((prev) => loaded.filter((order) => isReady(order) && prev.includes(order.id)).map((order) => order.id));
      unsure.current = false;
      const asked = `앞서 요청한 ${batch.ids.length}건`;
      finish(problems.length > 0 ? `${asked} 중 ${problems.join(", ")}` : `${asked}은 발송됐습니다`);
    } catch {
      // 안내와 버튼을 그대로 두면 다시 누를 수 있다.
    }
    setPending(false);
  };

  return (
    <section>
      {/* 앱에서는 CSS 파일에 둔다 */}
      <style>{`
        .orders-bar, .orders-actions { display: flex; align-items: center; gap: var(--dds-dimension-x2); }
        .orders-bar {
          position: sticky;
          inset-block-start: 0;
          z-index: 1;
          padding-block: var(--dds-dimension-x2);
          background: var(--dds-color-bg-layer-default);
        }
        .orders-bar:focus-visible { outline: var(--dds-dimension-x0_5) solid var(--dds-color-stroke-focus-ring); }
        .orders-bar [role="status"] { flex: 1; }
      `}</style>
      <h2>주문</h2>
      <FilterChip
        pressed={readyOnly}
        onPressedChange={(next) => {
          setReadyOnly(next);
          if (next) setSelected(targets.map((order) => order.id));
        }}
      >
        발송 전만
      </FilterChip>
      <div ref={barRef} className="orders-bar" role="group" aria-label="고른 주문 처리" tabIndex={-1}>
        <span role="status">
          {picked.length === 0 ? `${rows.length}건` : `${picked.length}건 선택`}
          {picked.length > targets.length && `, 발송할 수 있는 주문 ${targets.length}건`}
        </span>
        <div className="orders-actions" style={{ visibility: picked.length === 0 ? "hidden" : undefined }}>
          <Button
            size="small"
            intent="neutral"
            variant="ghost"
            onClick={() => {
              setSelected([]);
              focusBar();
            }}
          >
            선택 해제
          </Button>
          <Button size="small" disabled={targets.length === 0} onClick={ask}>
            발송
          </Button>
        </div>
      </div>
      <div onFocus={revealRow}>
        <DataTable
          data={rows}
          rowKey="id"
          caption="주문 목록"
          locale="ko"
          columns={columns}
          selectable
          selectedKeys={selected}
          onSelectedKeysChange={setSelected}
          emptyText="발송 전인 주문이 없습니다."
        />
      </div>

      <Dialog.Root
        open={open}
        onOpenChange={(next) => {
          if (!pending) setOpen(next);
        }}
      >
        <Dialog.Overlay />
        <Dialog.Content role="alertdialog">
          <Dialog.Title>
            {problem === "lost" ? `앞서 요청한 ${batch.ids.length}건을 확인하세요` : `주문 ${batch.ids.length}건을 발송할까요?`}
          </Dialog.Title>
          <Dialog.Description>
            {problem !== "lost" && batch.skipped > 0 && `이미 발송된 ${batch.skipped}건은 뺍니다. `}
            {problem === "lost"
              ? "목록을 다시 불러와 확인해야 다른 주문을 발송할 수 있습니다."
              : "구매자에게 알림이 가고 되돌릴 수 없습니다."}
          </Dialog.Description>
          {!pending && problem === "partial" && (
            <Alert
              intent="critical"
              title={`${batch.ids.length}건을 발송하지 못했습니다`}
              description="발송되지 않은 주문만 선택해 두었습니다."
            />
          )}
          {!pending && problem === "lost" && <Alert intent="critical" title="발송됐는지 확인하지 못했습니다" />}
          <Dialog.Actions>
            <Dialog.Close asChild>
              <Button autoFocus intent="neutral" variant="weak" disabled={pending}>
                취소
              </Button>
            </Dialog.Close>
            <Button loading={pending} onClick={() => void (problem === "lost" ? reload() : ship())}>
              {problem === "lost" ? "다시 불러오기" : `${batch.ids.length}건 발송`}
            </Button>
          </Dialog.Actions>
        </Dialog.Content>
      </Dialog.Root>
    </section>
  );
}

/** 고른 주문을 한 번에 발송하기 — `Toast.Provider`는 앱 루트에 하나만 둔다 */
export function BulkActions(props: OrderListProps) {
  return (
    <Toast.Provider>
      <OrderList {...props} />
    </Toast.Provider>
  );
}
```
