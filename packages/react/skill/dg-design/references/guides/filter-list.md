<!-- 생성 파일 — packages/react/skill-src/guides/filter-list.tsx에서 만든다. 직접 고치지 않는다. -->

# 여러 조건으로 거르기

표 위에 라벨 있는 필터를 여러 칸 두는 흐름 — 상태·기간·금액, 걸린 조건 보이기, 초기화, 빈 결과, 모바일에서 묶기.

## 먼저 정할 것

| 필터의 성격 | 하는 일 |
| --- | --- |
| 한두 열로 좁힌다 | `DataTable` 열의 `filter`로 충분하다 |
| 고르기만 하는 조건 두세 개 | `FilterToolbox`에 `Select.Trigger variant="chip"`을 놓는다 |
| 기간이나 금액처럼 입력하는 조건이 있다 | 라벨 있는 칸으로 놓는다. 아래 예제가 이 경우다 |

## 규칙

- 고르는 즉시 거른다. 기간만 예외다. `DateRangePicker`는 빠른 선택을 눌러도 "적용"을 눌러야 걸린다. 서버에서 거르면 `filters`가 바뀔 때 다시 요청하고 `DataTable`에 `manual`을 켠다.
- 걸린 조건을 글로도 보인다. `NumberField`는 읽지 못한 글자("3만")가 있으면 `onValueChange`를 부르지 않아 앞 조건이 걸린 채다. 결과 수와 한 줄에 두고 조건이 없으면 비운다. 줄을 따로 두면 조건이 생길 때 표가 밀린다.
- `MultiSelect`는 `formatCount`로 고른 이름까지 보인다("결제 완료 외 1").
- 초기화 버튼은 `disabled`로 끄지 않는다. 누르는 순간 꺼지면 포커스를 잃는다. 값과 함께 칸의 `key`도 바꾼다. 값이 이미 비어 있으면 읽지 못한 글자가 남는다.
- 최소가 최대보다 크면 두 값을 바꾸지 않는다. 칸에 오류를 보이고 빈 표에도 그 이유를 적는다. 오류는 설명과 자리를 바꿔 보인다. 칸을 떠나는 순간 줄이 늘면 아래 버튼이 밀려 클릭을 놓친다.
- 맞는 행이 없으면 `emptyText`에 다음에 할 일을 적는다. 자료가 처음부터 없으면 표 대신 `StatePanel`이다.
- 날짜는 시간대를 맞춘 `YYYY-MM-DD` 글자로 견준다. 서버의 시각(UTC)을 그대로 자르면 하루가 어긋난다.
- 칸이 셋 이상이면 모바일에서는 "필터" 버튼과 하단 Sheet로 묶는다. 걸린 조건과 결과 수는 밖에 남긴다. 읽지 못한 칸이 있으면 닫지 않고 그 칸으로 포커스를 옮긴다. 안 그러면 친 글자가 말없이 사라진다.
- 칸에 치는 중이거나 Sheet나 목록을 연 채 화면을 돌리면 배치를 그대로 둔다. 칸을 옮기면 친 글자를 잃는다. 펼친 칸은 다음에 돌릴 때 접는다. 칸을 떠나는 순간 접으면 표가 올라와 클릭을 놓친다.

## 예제

```tsx
import { Button } from "@dg-design/react/button";
import { type DataColumn, DataTable } from "@dg-design/react/data-table";
import {
  type DatePickerRange,
  type DatePickerValueMap,
  DateRangePicker,
  getLocalTimeZone,
  today,
} from "@dg-design/react/date-picker";
import { Field } from "@dg-design/react/field";
import { FilterToolbox } from "@dg-design/react/filter-toolbox";
import { MultiSelect } from "@dg-design/react/multi-select";
import { NumberField } from "@dg-design/react/number-field";
import { Sheet } from "@dg-design/react/sheet";
import * as React from "react";
import { flushSync } from "react-dom";

const STATUS: Record<string, string> = { paid: "결제 완료", shipped: "배송 중", done: "배송 완료" };

interface Order {
  id: string;
  /** 보는 사람의 시간대로 바꾼 날짜, `YYYY-MM-DD` */
  date: string;
  status: string;
  total: number;
}

const orders: Order[] = [
  { id: "1001", date: "2026-12-02", status: "paid", total: 12000 },
  { id: "1002", date: "2026-12-09", status: "shipped", total: 58000 },
  { id: "1003", date: "2026-12-15", status: "done", total: 31000 },
  { id: "1004", date: "2026-12-20", status: "paid", total: 84000 },
];

interface Filters {
  statuses: string[];
  period: DatePickerRange<DatePickerValueMap["date"]> | null;
  min: number | null;
  max: number | null;
}

const NO_FILTERS: Filters = { statuses: [], period: null, min: null, max: null };

const won = (value: number) => `${value.toLocaleString("ko")}원`;
const lastDays = (days: number) => {
  const end = today(getLocalTimeZone());
  return { start: end.subtract({ days: days - 1 }), end };
};

function matches(order: Order, { statuses, period, min, max }: Filters) {
  return (
    (statuses.length === 0 || statuses.includes(order.status)) &&
    (!period || (order.date >= period.start.toString() && order.date <= period.end.toString())) &&
    (min === null || order.total >= min) &&
    (max === null || order.total <= max)
  );
}

const columns: DataColumn<Order>[] = [
  { field: "id", header: "주문 번호" },
  { field: "date", header: "주문일", sortable: true },
  { field: "status", header: "상태", cell: (order) => STATUS[order.status] },
  { field: "total", header: "결제 금액", align: "end", sortable: true, cell: (order) => won(order.total) },
];

/** 상태·기간·금액으로 거르는 표 */
export function FilterList() {
  const [filters, setFilters] = React.useState(NO_FILTERS);
  const [resets, setResets] = React.useState(0);
  const [open, setOpen] = React.useState(false);
  const fieldsRef = React.useRef<HTMLDivElement>(null);
  const [mobile, setMobile] = React.useState(false);
  const inSheet = mobile || open;

  // `presentation="auto"`와 같은 기준으로 모바일을 가른다.
  React.useLayoutEffect(() => {
    const root = document.documentElement;
    const update = () => {
      const busy = !open && fieldsRef.current?.querySelector('input:focus, input:invalid, [aria-expanded="true"]');
      setMobile(root.dataset.ddsDensity === "mobile" && !busy);
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(root, { attributeFilter: ["data-dds-density"] });
    return () => observer.disconnect();
  }, [open]);

  const change = (next: Partial<Filters>) => setFilters((prev) => ({ ...prev, ...next }));
  const { statuses, period, min, max } = filters;
  const rows = orders.filter((order) => matches(order, filters));
  const names = statuses.map((status) => STATUS[status]);
  const reversed = min !== null && max !== null && min > max;
  const applied = [
    names.join("·"),
    period && `${period.start}부터 ${period.end}까지`,
    min !== null && `${won(min)} 이상`,
    max !== null && `${won(max)} 이하`,
  ].filter(Boolean);

  const changeOpen = (next: boolean) => {
    const unread = fieldsRef.current?.querySelector<HTMLElement>("input:invalid");
    if (!next && unread) {
      unread.focus();
      return;
    }
    flushSync(() => setOpen(next));
    // 연 뒤 화면을 돌렸으면 돌아갈 "필터" 버튼이 없다.
    if (!next && !mobile) fieldsRef.current?.querySelector("button")?.focus();
  };

  const fields = (
    <div key={resets} ref={fieldsRef} className="order-filters">
      <Field.Root>
        <Field.Label>상태</Field.Label>
        <MultiSelect.Root value={statuses} onValueChange={(next) => change({ statuses: next })} presentation="auto">
          <MultiSelect.Trigger placeholder="전체" formatCount={(count) => `${names[0]} 외 ${count - 1}`} />
          <MultiSelect.Content title="상태">
            {Object.entries(STATUS).map(([value, label]) => (
              <MultiSelect.Option key={value} value={value}>
                {label}
              </MultiSelect.Option>
            ))}
          </MultiSelect.Content>
        </MultiSelect.Root>
      </Field.Root>
      <DateRangePicker
        kind="date"
        locale="ko-KR"
        label="주문 기간"
        messages={{ empty: "전체 기간" }}
        value={period}
        onValueChange={(next) => change({ period: next })}
        presets={[
          { id: "7", label: "최근 7일", getValue: () => lastDays(7) },
          { id: "30", label: "최근 30일", getValue: () => lastDays(30) },
        ]}
      />
      <Field.Root>
        <Field.Label>최소 금액</Field.Label>
        <NumberField min={0} suffix="원" value={min} onValueChange={(next) => change({ min: next })} />
        <Field.Description>비우면 0원부터입니다.</Field.Description>
      </Field.Root>
      <Field.Root>
        <Field.Label>최대 금액</Field.Label>
        <NumberField min={0} suffix="원" value={max} onValueChange={(next) => change({ max: next })} />
        {reversed ? (
          <Field.ErrorMessage>최소 금액보다 작습니다.</Field.ErrorMessage>
        ) : (
          <Field.Description>비우면 제한이 없습니다.</Field.Description>
        )}
      </Field.Root>
    </div>
  );
  const reset = (
    <Button
      size={mobile ? "medium" : "small"}
      intent="neutral"
      variant="ghost"
      onClick={() => {
        setFilters(NO_FILTERS);
        setResets((count) => count + 1);
      }}
    >
      초기화
    </Button>
  );

  return (
    <section className="order-list">
      {/* 앱에서는 CSS 파일에 둔다 */}
      <style>{`
        .order-list { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--dds-dimension-x3); }
        .order-filters {
          display: grid;
          flex: 1 0 100%;
          grid-template-columns: repeat(auto-fit, minmax(min(12rem, 100%), 1fr));
          gap: var(--dds-space-field-gap) var(--dds-dimension-x3);
        }
        .order-applied { flex: 1 1 0; margin: 0; color: var(--dds-color-fg-neutral-weak); font-size: var(--dds-font-size-t3); }
        /* 필터·결과 수·초기화가 한 줄이고, 조건은 그 아래다. Sheet 뒤에서 바뀌어 밀림이 보이지 않는다. */
        .order-applied[data-in-sheet] { flex-basis: 100%; order: 1; }
      `}</style>
      <FilterToolbox.Root aria-label="주문 필터">
        <FilterToolbox.Chips style={{ flex: inSheet ? "none" : "1 1 100%" }}>
          {inSheet ? (
            <Sheet.Root side="bottom" open={open} onOpenChange={changeOpen}>
              <Sheet.Trigger asChild>
                <Button intent="neutral" variant="outline">
                  {applied.length > 0 ? `필터 ${applied.length}` : "필터"}
                </Button>
              </Sheet.Trigger>
              <Sheet.Overlay />
              <Sheet.Content size="fit">
                <Sheet.Toolbar>
                  <Sheet.Title>필터</Sheet.Title>
                </Sheet.Toolbar>
                <Sheet.Body>{fields}</Sheet.Body>
                <Sheet.Footer>
                  {reset}
                  <Sheet.Close asChild>
                    <Button>{rows.length}건 보기</Button>
                  </Sheet.Close>
                </Sheet.Footer>
              </Sheet.Content>
            </Sheet.Root>
          ) : (
            fields
          )}
        </FilterToolbox.Chips>
        <FilterToolbox.Count>{rows.length}건</FilterToolbox.Count>
        {applied.length > 0 && (
          <p className="order-applied" data-in-sheet={inSheet || undefined}>
            걸린 조건: {applied.join(", ")}
          </p>
        )}
        <FilterToolbox.Actions>{reset}</FilterToolbox.Actions>
      </FilterToolbox.Root>
      <DataTable
        data={rows}
        rowKey="id"
        caption="주문 목록"
        locale="ko"
        columns={columns}
        emptyText={
          reversed
            ? "최소 금액이 최대 금액보다 큽니다. 금액을 고치세요."
            : "조건에 맞는 주문이 없습니다. 조건을 줄이거나 초기화하세요."
        }
      />
    </section>
  );
}
```
