/**
 * @title TextLink
 * @summary 글자로 된 링크 — 글 속의 링크와 "모두 보기"·되돌아가기처럼 홀로 선 링크.
 *
 * ## 언제 쓰나
 *
 * - 문장 안에서 다른 화면으로 이동한다 — 기본(`variant="inline"`). 색만으로 가르지 않게 늘 밑줄이 있다.
 * - 묶음 제목 옆의 "모두 보기", 제목 위의 되돌아가기 — `arrow="forward"`·`arrow="back"`. 밑줄은 마우스를 올리면 생긴다.
 *
 * ## 쓰지 말 때
 *
 * - 저장·삭제처럼 눈에 띄어야 하는 행동 — `Button`.
 * - 두 단계 이상 깊은 경로 — `Breadcrumb`.
 * - 카드나 목록의 행 전체가 링크 — `Card asChild`, `List.Action`.
 *
 * ## 핵심 API
 *
 * | prop | 값 | 메모 |
 * | --- | --- | --- |
 * | `variant` | `inline`(기본) · `standalone` | `standalone`은 글자 크기를 14로 정하고 모바일에서 누르는 영역을 44로 넓힌다 |
 * | `arrow` | `back` · `forward` | 화살표를 앞이나 뒤에 붙인다. `variant`의 기본값이 `standalone`이 된다. 오른쪽에서 왼쪽으로 읽는 화면에서는 뒤집힌다 |
 * | `intent` | `brand`(기본) · `neutral` | `neutral`은 되돌아가기처럼 조용해야 하는 링크 |
 * | `asChild` | boolean | 라우터 Link에 모양을 입힌다. 화살표는 자식 안에 들어간다 |
 *
 * - 이름이 `Link`가 아닌 것은 라우터의 `Link`와 겹치지 않게 하려는 것이다.
 *
 * ## 접근성
 *
 * - 주소를 옮기지 않고 창을 열거나 값을 바꾸면 링크가 아니다. `asChild`로 `<button type="button">`에 입힌다.
 * - "여기"·"더 보기"만 적지 않는다. 링크 글자만 읽어도 어디로 가는지 알 수 있게 쓴다.
 * - 새 창으로 열면 글자로도 알린다("이용 약관(새 창)").
 */
import { TextLink } from "@dg-design/react/text-link";

/** 글 속의 링크 */
export function Inline() {
  return (
    <p>
      늦어지면 <TextLink href="/guide/late">배송 지연 안내</TextLink>를 보내 주십시오.
    </p>
  );
}

/** 되돌아가기와 모두 보기 — 라우터를 쓰면 a 자리에 라우터의 Link를 둔다 */
export function Standalone() {
  return (
    <div style={{ display: "flex", justifyContent: "space-between" }}>
      <TextLink arrow="back" intent="neutral" asChild>
        <a href="/orders">주문</a>
      </TextLink>
      <TextLink arrow="forward" href="/orders/a-1041/items">
        상품 모두 보기
      </TextLink>
    </div>
  );
}

/** 주소 없이 그 자리에서 여는 것은 button이다 */
export function OpensPanel({ onOpen }: { onOpen?: () => void }) {
  return (
    <TextLink variant="standalone" asChild>
      <button type="button" onClick={onOpen}>
        지난 변경 보기
      </button>
    </TextLink>
  );
}
