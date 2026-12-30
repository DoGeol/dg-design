/**
 * @title Stat
 * @summary 지표 하나 — 이름, 큰 값, 앞 기간과의 차이, 추세선 자리.
 *
 * ## 언제 쓰나
 *
 * - 대시보드 맨 위에 매출·주문·환불 같은 숫자를 서너 개 나란히 보일 때. 하나씩 `Card`에 넣는다.
 *
 * ## 쓰지 말 때
 *
 * - 이름과 값이 여러 줄인 상세 정보 — `DescriptionList`.
 * - 값의 흐름 자체를 읽어야 할 때 — `@dg-design/chart`의 `LineChart`.
 *
 * ## 핵심 API
 *
 * | prop | 값 | 메모 |
 * | --- | --- | --- |
 * | `label` | 노드 | 지표의 이름 |
 * | `value` | 노드 | 단위까지 적은 값(`"9,824만 원"`) |
 * | `change` | 노드 | 앞 기간과의 차이(`"12.4%"`). 부호는 `trend`의 화살표가 맡는다 |
 * | `trend` | `up` · `down` | 화살표. 차이가 없으면 생략하고 `change="변화 없음"`을 준다 |
 * | `intent` | `positive` · `critical` · `neutral`(기본) | 좋은 변화인지 나쁜 변화인지. 환불처럼 늘어서 나쁜 값이 있어 방향으로 정하지 않는다 |
 * | `description` | 노드 | 무엇과 견줬는지(`"앞 30일보다"`). `change`를 주면 함께 준다 |
 * | `messages` | `{ up, down }` | 화살표 대신 읽는 말. 기본은 "증가"·"감소" |
 * | `children` | 노드 | 아래에 그릴 추세선. `Sparkline`의 `height`로 높이를 정한다 |
 *
 * - 면과 여백은 없다. `Card`가 맡는다.
 * - 폭이 좁아지면 두 칸씩 놓이게 부모를 `grid-template-columns: repeat(auto-fit, minmax(150px, 1fr))`로 둔다.
 *
 * ## 접근성
 *
 * - `dl`로 그려 이름과 값이 짝으로 읽힌다. 차이는 "12.4% 증가"처럼 말로 읽힌다. 좋고 나쁨은 색으로만 보이니, 꼭 알려야 하면 `description`에 적는다.
 * - 옆에 값이 있으므로 `Sparkline`에는 `label`을 주지 않는다.
 */
import { Card } from "@dg-design/react/card";
import { Stat } from "@dg-design/react/stat";

const grid = { display: "grid", gap: "var(--dds-dimension-x3)", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" };

/**
 * 지표 셋을 나란히. 추세선은 `children`으로 넣는다.
 * `<Stat …><Sparkline values={매출} height={28} /></Stat>`
 */
export function Dashboard() {
  return (
    <div style={grid}>
      <Card>
        <Stat label="매출" value="9,824만 원" change="12.4%" trend="up" intent="positive" description="앞 30일보다" />
      </Card>
      <Card>
        <Stat label="환불" value="28건" change="5건" trend="up" intent="critical" description="앞 30일보다" />
      </Card>
      <Card>
        <Stat label="평균 준비 시간" value="1시간 20분" change="변화 없음" description="앞 30일과 견줘" />
      </Card>
    </div>
  );
}
