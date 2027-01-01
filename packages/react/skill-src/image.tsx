/**
 * @title Image
 * @summary 자리를 먼저 잡고, 받는 동안의 스켈레톤과 받지 못했을 때의 모습을 맡는 그림.
 *
 * ## 언제 쓰나
 *
 * - 상품 사진, 첨부 그림, 글의 대표 그림처럼 서버에서 받아 오는 그림.
 * - 주소가 없을 수도 있는 섬네일. `src`가 비면 곧바로 대신할 모습을 보인다.
 *
 * ## 쓰지 말 때
 *
 * - 사람이나 조직의 얼굴 — `Avatar`.
 * - 아이콘 — `icon`의 부품.
 * - 크기를 줄이고 형식을 바꾸는 일은 하지 않는다. 필요하면 앱의 그림 서버가 만든 주소를 `src`·`srcSet`으로 준다.
 *
 * ## 핵심 API
 *
 * | prop | 값 | 메모 |
 * | --- | --- | --- |
 * | `alt` | string(필수) | 그림을 대신하는 말. 꾸밈이면 `""` |
 * | `ratio` | number | 자리의 비율. `16 / 9`. 놓인 곳의 폭을 채운다 |
 * | `width` · `height` | number | 크기가 정해진 그림. 비율도 여기서 잡는다. 좁은 곳에서는 비율대로 줄어든다 |
 * | `fit` | `cover`(기본) · `contain` | 비율이 다를 때 자를지, 모두 보일지 |
 * | `fallback` | 노드 | 받지 못했을 때 보일 것. 기본은 아이콘과 `alt`. 작은 자리에서는 아이콘만 남는다 |
 * | `className` · `style` | | 바깥 상자로 간다. 모서리는 `style={{ borderRadius }}` |
 * | `src`·`srcSet`·`sizes`·`loading`·`onLoad`·`onError` | img 표준 | |
 *
 * - `ratio`나 `width`·`height` 중 하나는 준다. 없으면 다 받은 뒤에야 높이가 생겨 아래가 밀린다.
 * - 화면 아래쪽의 그림에는 `loading="lazy"`를 준다. 첫 화면의 큰 그림에는 주지 않는다.
 *
 * ## 접근성
 *
 * - 받지 못해도 `alt`가 그대로 이름으로 읽힌다. 그래서 `fallback`에는 버튼을 넣지 않는다. "다시 불러오기"는 그림 밖에 둔다.
 * - 옆에 같은 글자가 있으면 `alt=""`로 두 번 읽히지 않게 한다.
 */
import { Card } from "@dg-design/react/card";
import { Image } from "@dg-design/react/image";

interface Product {
  id: string;
  name: string;
  photo?: string;
}

const PRODUCTS: Product[] = [
  { id: "1", name: "원목 의자", photo: "/products/1.webp" },
  { id: "2", name: "둥근 탁자" },
];

/** 상품 목록 — 사진이 없거나 깨져도 카드의 높이가 같다. 이름이 옆에 있으므로 `alt`는 비운다 */
export function ProductGrid({ products = PRODUCTS }: { products?: Product[] }) {
  return (
    <div style={{ display: "grid", gap: "var(--dds-dimension-x3)", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))" }}>
      {products.map(({ id, name, photo }) => (
        <Card key={id}>
          <Image src={photo} alt="" ratio={4 / 3} loading="lazy" style={{ borderRadius: "var(--dds-radius-r2)" }} />
          {name}
        </Card>
      ))}
    </div>
  );
}

/** 표나 목록의 작은 그림 */
export function Thumbnail({ src, name = "원목 의자" }: { src?: string; name?: string }) {
  return <Image src={src} alt={name} width={48} height={48} style={{ borderRadius: "var(--dds-radius-r2)" }} />;
}
