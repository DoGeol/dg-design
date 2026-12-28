# @dg-design/chart

선, 막대, 도넛, 히트맵, 깔때기, 작은 추세선. SVG로 직접 그리고 런타임 의존성은 React뿐이다. 차트마다 범례, 값 풍선, 키보드로 값 보기, 표로 보기가 들어 있다.

0.x 버전이라 API가 바뀔 수 있다. 실제 휴대폰, 스크린리더, Firefox에서는 아직 확인하지 못했다.

## 설치

```sh
pnpm add @dg-design/chart
```

React 18이나 19가 필요하다. CSS는 차트가 불러오므로 앱의 번들러가 CSS import를 처리해야 한다. `@dg-design/tokens`를 쓰는 앱에서는 글자와 테두리 색, 다크 모드가 토큰을 따라간다. 없으면 정해 둔 라이트 색으로 보인다.

## 사용법

```tsx
import { ChartFrame, LineChart } from "@dg-design/chart";

const DAYS = [
  { label: "12/25", title: "12월 25일 금요일" },
  { label: "12/26", title: "12월 26일 토요일" },
  { label: "12/27", title: "12월 27일 일요일" },
];

export function Revenue() {
  return (
    <ChartFrame title="일별 매출" description="최근 3일">
      <LineChart
        categories={DAYS}
        series={[
          { name: "이번 주", values: [3_120_000, 3_480_000, 4_070_000] },
          { name: "지난주", values: [2_900_000, null, 3_300_000], color: "neutral", dashed: true },
        ]}
        format={(value) => `${value.toLocaleString("ko-KR")}원`}
      />
    </ChartFrame>
  );
}
```

`ChartFrame`은 제목과 "표로 보기" 버튼이다. 제목이 안에 든 차트의 이름이 된다. 테두리와 배경은 없으니 틀이 필요하면 `Card`에 넣는다. 틀 없이 차트만 쓰면 `label`로 이름을 주고, 표는 앱의 버튼으로 `view="table"`을 준다.

## 고르기

| 보일 것 | 부품 |
|------|------|
| 시간에 따라 바뀌는 값 | `LineChart` |
| 항목끼리 견주기 | `BarChart`. 이름이 길면 `orientation="horizontal"`, 합까지 보이려면 `layout="stacked"` |
| 전체에서 차지하는 몫(여섯 조각까지) | `DonutChart` |
| 요일과 시간처럼 두 갈래가 만나는 칸 | `Heatmap` |
| 단계마다 남는 수 | `FunnelChart` |
| 숫자 옆의 흐름 | `Sparkline` |

값이 하나면 차트 대신 숫자를 크게 쓴다. 단위가 다른 두 값은 차트를 둘로 나눈다. 세로축은 하나뿐이다.

## 값

| 부품 | 받는 것 |
|------|------|
| `LineChart` `BarChart` | `categories`, `series: { name, values, color?, dashed? }[]`. `values`는 `categories`와 순서와 길이가 같다 |
| `DonutChart` | `items: { label, value, color? }[]`, `valueName` |
| `Heatmap` | `rows`, `columns`, `values[행][열]`, `valueName` |
| `FunnelChart` | `steps: { label, value }[]`, `valueName` |
| `Sparkline` | `values` |

- `categories`, `rows`, `columns`는 글이나 `{ label, title }`이다. `label`은 축에 쓰는 짧은 글, `title`은 값 풍선과 표에 쓰는 온전한 글이다.
- `null`은 값이 없다는 뜻이고 0과 다르다. 선은 그 자리에서 끊긴다.
- `format`은 값 풍선과 표, `formatAxis`는 세로축에 쓴다. 기본은 `1,234`와 `2.5만`이다.
- 세로축은 늘 0을 담는다. 막대의 길이가 값을 속이지 않게 하려는 것이다.

모두 앱이 계산한 값을 받는다. 거르기, 합치기, 정렬은 하지 않는다.

## 불러오는 중

```tsx
<LineChart loading={!sales} categories={DAYS} series={sales ? [{ name: "매출", values: sales }] : []} />
```

- 보일 값이 하나도 없으면 차트 모양으로 자리를 그린다. 값이 있으면 그대로 두고, 새 값이 오면 이어서 바뀐다.
- 0.2초 안에 끝나면 자리를 보이지 않고, 한 번 보이면 적어도 0.4초는 있다.
- `BarChart`를 눕혔거나 `FunnelChart`, `DonutChart`, `Heatmap`이면 항목 수를 알 때 `categories`, `steps`, `items`, `rows`를 먼저 준다. 자리의 높이가 차트와 같아진다.
- 빛은 `@dg-design/react`의 Skeleton과 같다. `<html data-dds-skeleton="pulse">`처럼 바깥에 적으면 함께 바뀐다.
- 자리의 이름은 "매출, 불러오는 중입니다"다. `messages`의 `loading`으로 바꾼다. 다 됐다고 따로 읽지는 않는다.

## 구간 고르기

`LineChart`와 세운 `BarChart`에 `onRangeChange`를 주면 구간을 고를 수 있다. 차트는 고른 곳을 보이기만 하고, 합계나 표를 바꾸는 일은 앱이 한다.

```tsx
const [range, setRange] = useState<ChartRange | null>(null);
const days = range ? sales.slice(range.start, range.end + 1) : sales;

<LineChart range={range} onRangeChange={setRange} categories={DAYS} series={[{ name: "매출", values: sales }]} />;
```

- `start`와 `end`는 `categories`의 번호이고 양 끝을 담는다. `range`를 주지 않으면 차트가 스스로 기억한다.
- 마우스는 끌거나 누른 뒤 Shift를 누른 채 누른다. 손가락은 시작과 끝을 차례로 누른다. 키보드는 Shift와 화살표다. 그냥 누르거나 Escape를 누르면 풀린다.
- 번호는 앱의 데이터와 함께 바뀌지 않는다. 기간을 바꾸면 `range`도 `null`로 되돌린다. 번호가 넘치면 차트는 고르지 않은 것으로 본다.

## 색

| `palette` | 쓰는 때 |
|------|------|
| `categorical`(기본) | 결제 수단처럼 순서가 없는 것. 서로 다른 여섯 색 |
| `ordinal` | 등급처럼 순서가 있는 것. 한 색의 네 단계 |

색은 놓인 순서대로 받는다. 거르기로 계열이 빠질 수 있으면 `color`에 번호(1~6)를 적어 같은 계열이 늘 같은 색이게 한다. 견주는 값은 `color: "neutral"`이다. 색이 모자라면 돌려 쓰지 않고 회색으로 두고 개발 콘솔에 알리니, 나머지를 "기타"로 묶는다.

노랑(5번)은 밝은 바탕에서 대비가 낮다. 값을 글로도 보이거나 표로 보기를 둔다.

바꿀 때는 클래스에 변수를 적는다. 전체 목록은 `dist/chart.css`의 맨 위에 있다.

```css
.my-chart {
  --dds-chart-1: #1550a9;
}
[data-dds-theme="dark"] .my-chart {
  --dds-chart-1: #6ea2ef;
}
```

`Card`가 아닌 색 면에 두면 `--dds-chart-surface`도 그 색으로 맞춘다. 점 둘레의 테두리 색이다.

## 접근성

- 차트에 초점을 두고 ←→로 값을 옮긴다. 히트맵은 ↑↓로 줄을 바꾼다. Home과 End는 처음과 끝, Escape는 값 풍선 닫기다. 옮긴 값은 스크린리더가 읽는다.
- 스크린리더 사용자에게는 표가 가장 빠르다. `ChartFrame`을 쓰거나 표로 바꾸는 버튼을 둔다.
- 문구는 한국어다. `messages`로 일부만 바꾼다.
- 처음 나타날 때 한 번 움직이고, 움직임을 줄이라는 설정을 따른다.
- 값만 바뀌면 앞의 값에서 새 값까지 400ms 동안 이어진다. 계열 이름이나 항목 수가 바뀌면 바로 새로 그린다. 값 풍선, 표, 낭독은 움직이는 중에도 새 값이다.
- 구간을 고르면 "12월 5일부터 12월 11일까지 골랐습니다."처럼 읽는다. 문구는 `messages`의 `range`, `rangeHint`, `rangeEnd`다.

## 알아 둘 것

- 폭은 부모를 채우고 높이는 `height`(기본 240)다. 폭을 잰 뒤에 그리므로 서버에서 만든 화면에는 자리만 있다.
- 히트맵은 칸이 16px보다 좁아지면 가로로 스크롤한다.
- 선 하나에 값이 수천 개면 느려진다. 앱이 날이나 주로 묶어서 넘긴다.
- 확대, 세로축 두 개, 점 흩뿌리기, 지도, 실시간으로 흐르는 차트는 없다.
