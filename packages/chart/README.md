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

## 알아 둘 것

- 폭은 부모를 채우고 높이는 `height`(기본 240)다. 폭을 잰 뒤에 그리므로 서버에서 만든 화면에는 자리만 있다.
- 히트맵은 칸이 16px보다 좁아지면 가로로 스크롤한다.
- 선 하나에 값이 수천 개면 느려진다. 앱이 날이나 주로 묶어서 넘긴다.
- 확대와 끌기, 세로축 두 개, 점 흩뿌리기, 지도, 실시간으로 흐르는 차트는 없다.
