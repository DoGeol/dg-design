import type { Meta, StoryObj } from "@storybook/react-vite";
import { Badge } from "@dg-design/react/badge";
import { Button } from "@dg-design/react/button";
import { DataTable, type DataColumn } from "@dg-design/react/data-table";
import { DropdownMenu } from "@dg-design/react/dropdown-menu";
import * as React from "react";

const meta = {
  title: "DataTable Rows",
} satisfies Meta;

export default meta;

type Order = { id: string; customer: string; address: string; total: number; status: string };

const orders: Order[] = Array.from({ length: 40 }, (_, index) => ({
  id: String(1001 + index),
  customer: ["김하나", "이둘", "박셋", "최넷", "정다섯"][index % 5]!,
  address: `서울 어느구 어느로 ${index + 1}길 ${index + 3}`,
  total: 12000 + index * 1700,
  status: ["결제 완료", "배송 중", "배송 완료"][index % 3]!,
}));

const customer: DataColumn<Order> = { field: "customer", header: "주문자", sortable: true, width: 140 };
const address: DataColumn<Order> = { field: "address", header: "주소", width: 260 };
const total: DataColumn<Order> = { field: "total", header: "금액", align: "end", width: 120, cell: (row) => row.total.toLocaleString("ko") };
const status: DataColumn<Order> = { field: "status", header: "상태", width: 120, cell: (row) => <Badge>{row.status}</Badge> };
const more: DataColumn<Order> = {
  id: "more",
  header: "더 보기",
  width: 100,
  cell: (row) => (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button size="xsmall" intent="neutral" variant="weak" aria-label={`${row.id} 메뉴`}>메뉴</Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <DropdownMenu.Item>복사</DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  ),
};

const block = { display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "var(--dds-dimension-x6)" } as const;

/** 열기 버튼 칸, 체크박스 칸, 바깥 여백을 없앤 표, 오른쪽에서 왼쪽으로 읽는 표, 불러오는 줄, 틀을 켠 표. */
export const StateMatrix: StoryObj<typeof meta> = {
  render: () => {
    const props = { data: orders.slice(0, 2), rowKey: "id", columns: [customer, total, status], onRowOpen: () => {} } as const;
    return (
      <div style={{ ...block, maxWidth: 640 }}>
        <DataTable {...props} caption="선택과 열기" selectable defaultSelectedKeys={["1002"]} />
        <DataTable {...props} caption="바깥 여백 없음" flush />
        <div dir="rtl"><DataTable {...props} caption="오른쪽에서 왼쪽" /></div>
        <DataTable {...props} caption="불러오는 중" loading="skeleton" />
        <div style={{ padding: 16, background: "var(--dds-color-bg-layer-base)" }}>
          <DataTable {...props} caption="틀" hideCaption framed selectable defaultSelectedKeys={["1002"]} />
        </div>
      </div>
    );
  },
};

/** 표 안에서 스크롤한다. 행을 누르면 `onRowOpen`을 부른다. */
export const OpenInScroll: StoryObj<typeof meta> = {
  render: function OpenInScrollStory() {
    const [opened, setOpened] = React.useState<string[]>([]);
    const [skeleton, setSkeleton] = React.useState(false);
    return (
      <div style={{ ...block, gap: "var(--dds-dimension-x3)" }}>
        <div>
          <Button size="small" variant="weak" onClick={() => setSkeleton(!skeleton)}>불러오는 줄 바꾸기</Button>{" "}
          연 주문: <output>{opened.join(", ")}</output>
        </div>
        <DataTable
          data={orders}
          rowKey="id"
          caption="주문 목록"
          maxHeight={320}
          loading={skeleton && "skeleton"}
          selectable
          rowLabel={(row) => `${row.id} ${row.customer}`}
          onRowOpen={(row) => setOpened([...opened, row.id])}
          columns={[{ field: "id", header: "번호", width: 90, pin: "left" }, customer, address, total, more]}
        />
      </div>
    );
  },
};

/** 앱의 고정 막대 아래에 머리글이 붙는다. 번호가 링크이고 행 전체가 그 링크를 누른다. */
export const StickyPage: StoryObj<typeof meta> = {
  render: () => (
    <div style={{ ...block, "--dds-data-table-sticky-top": "56px" } as React.CSSProperties}>
      <header style={{ position: "sticky", top: 0, zIndex: 1, height: 56, display: "flex", alignItems: "center", background: "var(--dds-color-bg-layer-default)" }}>
        앱의 고정 막대
      </header>
      <DataTable
        data={orders}
        rowKey="id"
        caption="주문 목록"
        stickyHeader
        columns={[
          { field: "id", header: "번호", width: 90, rowAction: true, cell: (row) => <a href={`#/orders/${row.id}`}>{row.id}</a> },
          customer,
          address,
          total,
        ]}
      />
      <p style={{ height: 1000 }}>표 다음의 내용</p>
    </div>
  ),
};
