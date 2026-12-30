/**
 * @title Heading
 * @summary 페이지·묶음·카드의 제목 줄 — 제목, 건수, 설명과 오른쪽 행동.
 *
 * ## 언제 쓰나
 *
 * - 화면 맨 위의 페이지 제목과 그 화면의 행동 — `size="page"`.
 * - 화면 안의 묶음 제목("상품 2개", 오른쪽에 "모두 보기") — `size="section"`(기본).
 * - `Card` 안의 제목 — `size="card"`.
 *
 * ## 쓰지 말 때
 *
 * - `Dialog`·`Sheet`의 제목 — `Dialog.Title`·`Sheet.Title`.
 * - `List`를 접거나 여러 묶음으로 나눌 때 — `List.SectionHeader`.
 * - 차트의 제목 — `ChartFrame`의 `title`.
 *
 * ## 핵심 API
 *
 * | prop | 값 | 메모 |
 * | --- | --- | --- |
 * | `title` | 글자나 노드 | 제목 |
 * | `size` | `page`(24, 모바일 22) · `section`(18, 기본) · `card`(16) | 모양. 문서 단계는 바꾸지 않는다 |
 * | `as` | `h1`~`h6` | 문서 단계. 기본은 `page` h1, `section` h2, `card` h3 |
 * | `count` | 글자 | 제목 옆 건수. 제목의 일부로 읽히니 단위를 붙인다(`"12건"`) |
 * | `description` | 노드 | 제목 아래 한 줄 |
 * | `action` | 노드 | 오른쪽 행동. 여럿이면 `<>…</>`로 묶는다. 자리가 모자라면 아래로 내려간다 |
 * | `titleId` | 글자 | 제목 요소의 id. 묶음의 `aria-labelledby`에 쓴다 |
 *
 * - 바깥 여백은 없다. 제목과 내용 사이는 부모의 `gap`으로 준다.
 * - 되돌아가는 링크는 제목 줄 위에 `TextLink arrow="back"`으로 둔다.
 * - 제목을 직접 그려야 하면 토큰을 쓴다 — `--dds-font-size-title-page`·`-section`·`-card`와 같은 이름의 `line-height`, 18px부터 `--dds-letter-spacing-title`.
 *
 * ## 접근성
 *
 * - `h1`은 한 화면에 하나다. 카드가 묶음 바로 아래에 있지 않으면 `as`로 단계를 맞춘다.
 * - 행동은 제목 요소 밖에 있어 제목의 이름에 섞이지 않는다. "추가"처럼 짧으면 대상을 넣는다("상품 추가").
 */
import { Button } from "@dg-design/react/button";
import { Card } from "@dg-design/react/card";
import { DescriptionList } from "@dg-design/react/description-list";
import { Heading } from "@dg-design/react/heading";
import { TextLink } from "@dg-design/react/text-link";

/** 페이지 제목 — 되돌아가는 링크, 설명, 행동 둘 */
export function PageTitle() {
  return (
    <header style={{ display: "grid", gap: "var(--dds-dimension-x3)", justifyItems: "stretch" }}>
      <div>
        <TextLink arrow="back" intent="neutral" href="/orders">
          주문
        </TextLink>
      </div>
      <Heading
        size="page"
        title="A-1041"
        description="12월 28일 오후 2:10, 이둘"
        action={
          <>
            <Button intent="neutral" variant="outline">
              환불
            </Button>
            <Button>배송 시작</Button>
          </>
        }
      />
    </header>
  );
}

/** 묶음 제목 — 제목으로 이름 붙인 section */
export function SectionTitle() {
  return (
    <section aria-labelledby="order-items">
      <Heading
        titleId="order-items"
        title="상품"
        count="2개"
        action={
          <TextLink arrow="forward" href="/orders/a-1041/items">
            모두 보기
          </TextLink>
        }
      />
      <p>전기 주전자, 두꺼운 양말 묶음</p>
    </section>
  );
}

/** 카드 제목 */
export function CardTitle() {
  return (
    <Card style={{ display: "grid", gap: "var(--dds-dimension-x3)" }}>
      <Heading
        size="card"
        title="받는 사람"
        action={
          <Button size="small" intent="neutral" variant="ghost">
            바꾸기
          </Button>
        }
      />
      <DescriptionList.Root>
        <DescriptionList.Item label="이름">이둘</DescriptionList.Item>
      </DescriptionList.Root>
    </Card>
  );
}
