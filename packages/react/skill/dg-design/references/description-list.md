<!-- 생성 파일 — packages/react/skill-src/description-list.tsx에서 만든다. 직접 고치지 않는다. -->

# DescriptionList

이름과 값을 짝지어 늘어놓는 읽기 전용 목록. 주문·회원 상세의 "결제 수단: 카드" 같은 묶음.

## 언제 쓰나

- 한 건의 상세 정보를 읽기만 할 때. 주문, 회원, 파일 정보.
- Dialog·Sheet·Card 안에서 무엇을 처리하는지 요약할 때.

## 쓰지 말 때

- 값을 고치는 행이면 `PropertyField`(고르기) 또는 `Field`(입력).
- 여러 건을 같은 열로 비교하면 `Table`·`DataTable`.
- 제목과 설명이 있는 객체 목록이면 `List`.

## 핵심 API

| 부품 | 주요 prop | 메모 |
| --- | --- | --- |
| `DescriptionList.Root` | `layout`: `inline`(기본) · `stacked` | `<dl>`. `inline`은 이름이 왼쪽, 값이 오른쪽이고 이름 열이 가장 긴 이름에 맞는다. `stacked`는 이름 아래에 값을 두고 폭이 되는 만큼 여러 단으로 놓는다 |
| `DescriptionList.Item` | `label`(필수), children이 값 | 값에는 `Badge`·링크·버튼을 그대로 넣는다 |

좁은 옆 패널과 창에는 `inline`, 넓은 상세 화면 위쪽에는 `stacked`가 맞는다.

## 접근성

- 이름과 값이 `<dt>`·`<dd>`로 이어진다. 제목은 바로 앞에 heading으로 둔다.
- 값이 없으면 비워 두지 말고 "없음"이라고 적는다. 빈 칸은 읽을 것이 없어 빠뜨린 것과 구별되지 않는다.

## 예제

```tsx
import { Badge } from "@dg-design/react/badge";
import { DescriptionList } from "@dg-design/react/description-list";
import { Skeleton } from "@dg-design/react/skeleton";

/** 좁은 패널 — 이름이 왼쪽 */
export function OrderSummary() {
  return (
    <section>
      <h2>결제</h2>
      <DescriptionList.Root>
        <DescriptionList.Item label="결제 수단">카드</DescriptionList.Item>
        <DescriptionList.Item label="결제 금액">1,204,000원</DescriptionList.Item>
        <DescriptionList.Item label="상태">
          <Badge intent="positive">배송 완료</Badge>
        </DescriptionList.Item>
        <DescriptionList.Item label="송장 번호">없음</DescriptionList.Item>
      </DescriptionList.Root>
    </section>
  );
}

/** 넓은 상세 화면 — 이름 아래에 값, 여러 단. 늦게 오는 값은 그 자리에 Skeleton을 둔다 */
export function MemberFacts({ orders }: { orders?: number }) {
  return (
    <DescriptionList.Root layout="stacked">
      <DescriptionList.Item label="가입일">2026년 3월 22일</DescriptionList.Item>
      <DescriptionList.Item label="등급">일반</DescriptionList.Item>
      <DescriptionList.Item label="주문">
        {orders === undefined ? <Skeleton style={{ width: "4rem", height: "var(--dds-line-height-t4)" }} /> : `${orders.toLocaleString("ko-KR")}건`}
      </DescriptionList.Item>
    </DescriptionList.Root>
  );
}
```
