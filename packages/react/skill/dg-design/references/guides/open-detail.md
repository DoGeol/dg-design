<!-- 생성 파일 — packages/react/skill-src/guides/open-detail.tsx에서 만든다. 직접 고치지 않는다. -->

# 목록에서 상세 열기

표의 한 행을 옆 패널로 여는 흐름 — 첫 칸 버튼, 상세 불러오기와 실패, 확인 창 겹치기, 닫은 뒤 포커스.

## 먼저 정할 것

| 상세의 성격 | 하는 일 |
| --- | --- |
| 목록을 보며 여러 건을 훑는다 | 옆 `Sheet`로 연다. 아래 예제가 이 경우다 |
| 길게 읽거나 오래 고친다 | 상세 화면으로 보낸다. 첫 칸은 버튼 대신 링크다 |

## 규칙

- 표에는 행을 눌러 여는 prop이 없다. 첫 칸에 버튼을 두고 이름을 "1003 상세 보기"처럼 쓴다. `List`면 `List.Action`에 `onClick`을 준다. 행 전체가 눌리고 시작선도 맞는다.
- 첫 칸의 `xsmall` 버튼은 안쪽 여백만큼 당겨 글자를 머리글과 맞춘다. 칸이 넘치는 것을 자르므로 포커스 링은 버튼 안쪽에 그린다.
- Sheet는 표 밖에 하나만 둔다. 행마다 만들면 그 행이 목록에서 빠질 때 패널도 사라진다.
- 상세는 id로 따로 불러온다. 그 행이 목록에서 빠져도 내용이 그대로다. 불러온 값은 표의 행에도 넣는다. 안 그러면 패널과 표가 다른 상태를 보인다. id는 닫을 때 비우지 않는다. 닫히는 동안 내용이 먼저 없어진다.
- 제목은 바로 보이고 본문만 기다린다. 실패는 패널 안에서 알리고 다시 시도하게 한다.
- 닫으면 그 행의 버튼으로 포커스를 옮긴다. 행이 없으면 그 자리에 온 행, 이전 행, 목록 제목 순이다. Safari는 누른 버튼에 포커스를 주지 않아 Sheet에 맡기면 위치를 잃는다.
- 패널 안의 확인 창은 `Dialog`를 겹쳐 연다. Escape는 맨 위의 창 하나만 닫고, 취소하면 연 버튼으로 돌아온다. 누른 뒤 그 버튼이 없어지는 행동이면 포커스를 패널로 옮긴다.
- 환불이나 결제는 서버가 처리하고 응답만 잃을 수 있다. "환불하지 못했습니다"라고 단정하지 않는다. 다시 시도는 같은 요청이 두 번 와도 한 번만 처리하는 서버에서만 준다.
- 패널에서 그 행을 지우면 패널도 닫는다. 지운 뒤의 순서는 [행 삭제하기](delete-row.md)를 따른다.

## 주소로 바로 열기

- 링크로 나눌 상세면 열린 id를 주소(`?order=1003`)에 두고 거기서 읽는다. 열 때 기록을 하나 쌓으면 뒤로 가기로 닫힌다.
- 주소로 바로 들어오면 지금 보이는 목록에 그 행이 없을 수 있다. 닫으면 주소에서 id만 지우고 목록 제목으로 포커스를 옮긴다. 뒤로 가면 앱 밖으로 나간다.
- 없는 id면 다시 시도 대신 "주문을 찾을 수 없습니다"라고 알린다.

## 예제

```tsx
import { Alert } from "@dg-design/react/alert";
import { Button } from "@dg-design/react/button";
import { type DataColumn, DataTable } from "@dg-design/react/data-table";
import { Dialog } from "@dg-design/react/dialog";
import { CloseIcon } from "@dg-design/react/icon";
import { Sheet } from "@dg-design/react/sheet";
import * as React from "react";

interface Order {
  id: string;
  customer: string;
  total: number;
  status: string;
}

interface OrderListProps {
  /** 실패하면 던진다 */
  loadOrder?: (id: string, signal: AbortSignal) => Promise<Order>;
  /** 실패하거나 응답을 잃으면 던진다. 두 번 불러도 서버가 한 번만 환불해야 한다 */
  refundOrder?: (id: string) => Promise<Order>;
}

const sample: Order[] = [
  { id: "1001", customer: "김하나", total: 12000, status: "결제 완료" },
  { id: "1002", customer: "이둘", total: 58000, status: "배송 중" },
  { id: "1003", customer: "박셋", total: 31000, status: "결제 완료" },
];

const request = async (path: string, init: RequestInit): Promise<Order> => {
  const response = await fetch(`/api/orders/${path}`, init);
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
};
const requestOrder = (id: string, signal: AbortSignal) => request(id, { signal });
const requestRefund = (id: string) => request(`${id}/refund`, { method: "POST" });

type OrderDetailProps = Required<OrderListProps> & {
  id: string;
  /** 포커스가 있던 버튼이 사라질 때 옮길 곳 */
  focusPanel: () => void;
  /** 바뀌면 다시 불러오므로 `useCallback`으로 고정한다 */
  onChange: (order: Order) => void;
};

function OrderDetail({ id, loadOrder, refundOrder, focusPanel, onChange }: OrderDetailProps) {
  const [order, setOrder] = React.useState<Order>();
  const [attempt, setAttempt] = React.useState(0);
  const [failed, setFailed] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  const [refund, setRefund] = React.useState<"idle" | "pending" | "failed" | "done">("idle");

  React.useEffect(() => {
    const controller = new AbortController();
    loadOrder(id, controller.signal).then(
      (loaded) => {
        if (controller.signal.aborted) return;
        setOrder(loaded);
        // 표가 옛 상태일 수 있다. 응답을 잃은 환불도 여기서 드러난다.
        onChange(loaded);
      },
      () => !controller.signal.aborted && setFailed(true),
    );
    return () => controller.abort();
  }, [id, loadOrder, attempt, onChange]);

  // 창이 닫힌 다음이어야 패널이 포커스를 받는다.
  React.useEffect(() => {
    if (refund === "done") focusPanel();
  }, [refund, focusPanel]);

  const confirmRefund = async () => {
    setRefund("pending");
    try {
      const refunded = await refundOrder(id);
      setOrder(refunded);
      onChange(refunded);
      setConfirming(false);
      setRefund("done");
    } catch {
      setRefund("failed");
    }
  };

  return (
    <>
      <div role="status">{order ? `상태: ${order.status}` : failed ? null : "불러오는 중입니다."}</div>
      {failed && (
        <Alert
          intent="critical"
          title="주문을 불러오지 못했습니다"
          actions={
            <Button
              size="small"
              intent="neutral"
              variant="outline"
              onClick={() => {
                focusPanel();
                setFailed(false);
                setAttempt(attempt + 1);
              }}
            >
              다시 시도
            </Button>
          }
        />
      )}
      {order && <div>{`${order.customer}, ${order.total.toLocaleString("ko")}원`}</div>}
      <Dialog.Root
        open={confirming}
        onOpenChange={(next) => {
          if (refund === "pending") return;
          if (next) setRefund("idle");
          setConfirming(next);
        }}
      >
        {order && order.status !== "환불됨" && (
          <Dialog.Trigger asChild>
            <Button intent="critical" variant="weak">
              환불
            </Button>
          </Dialog.Trigger>
        )}
        <Dialog.Overlay />
        <Dialog.Content role="alertdialog">
          <Dialog.Title>주문 {id}의 금액을 환불할까요?</Dialog.Title>
          <Dialog.Description>결제한 금액을 모두 돌려주고 되돌릴 수 없습니다.</Dialog.Description>
          {refund === "failed" && (
            <Alert
              intent="critical"
              title="환불됐는지 확인하지 못했습니다"
              description="다시 시도하세요. 두 번 환불되지 않습니다."
            />
          )}
          <Dialog.Actions>
            <Dialog.Close asChild>
              <Button autoFocus intent="neutral" variant="weak" disabled={refund === "pending"}>
                취소
              </Button>
            </Dialog.Close>
            <Button intent="critical" loading={refund === "pending"} onClick={() => void confirmRefund()}>
              환불
            </Button>
          </Dialog.Actions>
        </Dialog.Content>
      </Dialog.Root>
    </>
  );
}

/** 첫 칸 버튼으로 옆 패널을 연다 */
export function OpenDetail({ loadOrder = requestOrder, refundOrder = requestRefund }: OrderListProps) {
  const [orders, setOrders] = React.useState(sample);
  const [openId, setOpenId] = React.useState("");
  const [open, setOpen] = React.useState(false);

  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const tableRef = React.useRef<HTMLDivElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const opened = React.useRef<{ id: string; index: number } | null>(null);

  const rowButtons = () => Array.from(tableRef.current?.querySelectorAll<HTMLElement>("[data-order]") ?? []);
  const focusPanel = React.useCallback(() => panelRef.current?.focus(), []);
  const changeOrder = React.useCallback(
    (next: Order) => setOrders((prev) => prev.map((order) => (order.id === next.id ? next : order))),
    [],
  );

  React.useEffect(() => {
    const row = opened.current;
    if (open || !row) return;
    opened.current = null;
    const buttons = rowButtons();
    const own = buttons.find((button) => button.dataset.order === row.id);
    (own ?? buttons[row.index] ?? buttons[row.index - 1] ?? headingRef.current)?.focus();
  }, [open]);

  const columns: DataColumn<Order>[] = [
    {
      field: "id",
      header: "주문 번호",
      cell: ({ id }) => (
        <Button
          data-order={id}
          className="order-open"
          size="xsmall"
          intent="neutral"
          variant="ghost"
          aria-haspopup="dialog"
          aria-label={`${id} 상세 보기`}
          onClick={(event) => {
            opened.current = { id, index: rowButtons().indexOf(event.currentTarget) };
            setOpenId(id);
            setOpen(true);
          }}
        >
          {id}
        </Button>
      ),
    },
    { field: "customer", header: "주문자", sortable: true },
    { field: "status", header: "상태" },
  ];

  return (
    <section>
      {/* 앱에서는 CSS 파일에 둔다 */}
      <style>{`
        .order-open {
          margin-inline-start: calc(-1 * var(--dds-dimension-x2));
          outline-offset: calc(-1 * var(--dds-dimension-x0_5));
        }
        .orders-heading:focus-visible {
          outline: var(--dds-dimension-x0_5) solid var(--dds-color-stroke-focus-ring);
          outline-offset: var(--dds-dimension-x0_5);
        }
      `}</style>
      <h2 ref={headingRef} className="orders-heading" tabIndex={-1}>
        주문
      </h2>
      <div ref={tableRef}>
        <DataTable data={orders} rowKey="id" caption="주문 목록" locale="ko" columns={columns} />
      </div>
      <Sheet.Root open={open} onOpenChange={setOpen}>
        <Sheet.Overlay />
        <Sheet.Content ref={panelRef}>
          <Sheet.Toolbar>
            <Sheet.Title>주문 {openId}</Sheet.Title>
            <Sheet.Close asChild>
              <Button intent="neutral" variant="ghost" size="small" iconOnly aria-label="닫기">
                <CloseIcon size={16} />
              </Button>
            </Sheet.Close>
          </Sheet.Toolbar>
          <Sheet.Body>
            <OrderDetail
              // 닫히는 동안 다른 행을 열어도 앞 주문이 남지 않는다
              key={openId}
              id={openId}
              loadOrder={loadOrder}
              refundOrder={refundOrder}
              focusPanel={focusPanel}
              onChange={changeOrder}
            />
          </Sheet.Body>
        </Sheet.Content>
      </Sheet.Root>
    </section>
  );
}
```
