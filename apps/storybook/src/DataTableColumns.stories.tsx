import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@dg-design/react/button";
import { DataTable, type DataColumn, type DataTableColumnWidths } from "@dg-design/react/data-table";
import * as React from "react";

const meta = {
  title: "DataTable Columns",
} satisfies Meta;

export default meta;

type Order = { id: string; customer: string; address: string; total: number };

const orders: Order[] = Array.from({ length: 24 }, (_, index) => ({
  id: String(1001 + index),
  customer: ["김하나", "이둘", "박셋", "최넷", "정다섯"][index % 5]!,
  address: `서울 어느구 어느로 ${index + 1}길 ${index + 3}`,
  total: 12000 + index * 1700,
}));

const id: DataColumn<Order> = { field: "id", header: "번호", width: 90 };
const customer: DataColumn<Order> = { field: "customer", header: "주문자", sortable: true, filter: "text", width: 160 };
const address: DataColumn<Order> = { field: "address", header: "주소", width: 200 };
const total: DataColumn<Order> = { field: "total", header: "금액", align: "end", sortable: true, width: 120, cell: (row) => row.total.toLocaleString("ko") };

const block = { display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "var(--dds-dimension-x6)" } as const;
const detail = (row: Order) => (row.id === "1002" ? null : `${row.customer} 님, 배송 전에 전화 부탁드립니다. 받는 곳은 ${row.address}입니다.`);

/** 폭 경계와 남는 폭의 빈 칸, 오른쪽에 고정한 열, 바깥 여백을 없앤 표, 오른쪽에서 왼쪽으로 읽는 표, 펼친 행. */
export const StateMatrix: StoryObj<typeof meta> = {
  render: () => {
    const props = { data: orders.slice(0, 2), rowKey: "id" } as const;
    return (
      <div style={{ ...block, maxWidth: 640 }}>
        <DataTable {...props} caption="폭 조절" resizable columns={[id, customer, total]} defaultColumnWidths={{ id: 70 }} />
        <DataTable {...props} caption="오른쪽 고정과 여백 없음" resizable flush columns={[id, customer, { ...total, width: 120, pin: "right" }]} />
        <DataTable {...props} caption="펼치기" selectable onRowOpen={() => {}} columns={[id, customer, total]} renderExpanded={detail} defaultExpandedKeys={["1001"]} />
        <DataTable {...props} caption="펼치기와 여백 없음" flush columns={[customer, total]} renderExpanded={detail} defaultExpandedKeys={["1001"]} />
        <div dir="rtl"><DataTable {...props} caption="오른쪽에서 왼쪽" resizable columns={[id, total]} renderExpanded={detail} defaultExpandedKeys={["1001"]} /></div>
      </div>
    );
  },
};

/** 폭을 준 넓은 표(양쪽 고정)와 폭이 하나도 없는 표. 알린 폭이 글로 보인다. */
export const Resize: StoryObj<typeof meta> = {
  render: function ResizeStory() {
    const [log, setLog] = React.useState<DataTableColumnWidths[]>([]);
    const [widths, setWidths] = React.useState<DataTableColumnWidths>({});
    return (
      <div style={block}>
        <div>
          <Button size="small" variant="weak" onClick={() => setWidths({})}>처음 폭으로</Button>{" "}
          알림 <output>{log.length}</output>번
        </div>
        <DataTable
          data={orders}
          rowKey="id"
          caption="넓은 표"
          maxHeight={260}
          resizable
          selectable
          columnWidths={widths}
          onColumnWidthsChange={(next) => {
            setWidths(next);
            setLog([...log, next]);
          }}
          columns={[{ ...id, width: 90, pin: "left" }, customer, address, { id: "memo", header: "메모", width: 200, cell: () => "문 앞" }, { ...total, width: 120, pin: "right" }]}
        />
        <DataTable data={orders.slice(0, 3)} rowKey="id" caption="폭 없는 표" resizable columns={[{ field: "id", header: "번호" }, { field: "customer", header: "주문자", sortable: true }, { field: "address", header: "주소" }]} />
      </div>
    );
  },
};

const PAGE = 6;

/** 쪽을 넘기는 넓은 표. 펼친 내용에 머리글이 붙는 표가 또 들어 있다. */
export const Expand: StoryObj<typeof meta> = {
  render: function ExpandStory() {
    const [page, setPage] = React.useState(0);
    return (
      <div style={block}>
        <div>
          <Button size="small" variant="weak" onClick={() => setPage(1 - page)}>다른 쪽</Button> {page + 1}쪽
        </div>
        <DataTable
          data={orders.slice(page * PAGE, (page + 1) * PAGE)}
          rowKey="id"
          caption="주문 목록"
          maxHeight={420}
          rowLabel={(row) => row.id}
          columns={[{ ...id, width: 90, pin: "left" }, customer, { ...address, width: 700 }, total]}
          defaultExpandedKeys={["1003"]}
          renderExpanded={(row) => (
            <DataTable
              data={orders.slice(0, 8)}
              rowKey="id"
              caption={`${row.id} 상품`}
              maxHeight={160}
              columns={[{ field: "id", header: "상품 번호", width: 140 }, { field: "customer", header: "담당", width: 140 }]}
            />
          )}
        />
      </div>
    );
  },
};
