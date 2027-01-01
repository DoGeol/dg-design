# @dg-design/chart

## 0.2.2

### Patch Changes

- 894cb57: 축과 값의 글자가 그림과 다르던 것을 고쳤다
  
  - 12,500에 그은 눈금선에 `1.3만`이라고 적던 것을 `1.25만`으로 적는다. 1만이 넘는 눈금은 소수 두 자리까지 쓴다
  - 눕힌 막대에서 값이 없는 항목(`null`)이 `0`으로 보이던 것을 `–`로 보인다

## 0.2.1

### Patch Changes

- f33ca65: 끄는 도중에 모양이 깨지던 곳을 고쳤다.
  
  - `Sortable`: 앱이 항목에 `transition`을 줘도 손에 붙어 다닌다. 보드에서는 카드가 출렁였다
  - `Sortable`: 앱이 항목에 배경·그림자를 줘도 뜬 모양이 된다. 칠한 색과 모서리, 테두리는 지키고, 비치는 항목은 면을 채운다. 다크와 고대비 모드에서도 경계가 보인다
  - `Sortable.Group`: 칸에 `isolation`이나 `backdrop-filter`가 있어도 카드가 옆 칸 위로 지나간다
  - Safari에서 보드 카드, 표의 열 폭, Sheet 손잡이를 끌 때 지나가는 글자가 선택되지 않는다
  - 표의 열 폭, 차트 구간, 달력 기간을 마우스로 끌 때 키보드용 초점 링이 나타나지 않는다. 이어서 키를 누르면 보인다
  - `Popover`: Safari의 기본 설정에서 Tab으로 나가도 닫힌다
  - `Field`: 모바일에서 `Switch`·`Checkbox`와 설명 사이가 벌어지지 않는다. 누르는 자리는 44 그대로다
  - `MultiSelect`: Sheet에서 만들지도 고르지도 않은 글자가 남았으면 "완료"가 한 번 알리고, 다시 누르면 닫는다

## 0.2.0

### Minor Changes

- eba2664: 불러오는 화면을 새로 다듬었다.
  
  - **`SkeletonGroup`**: 불러오는 영역 하나를 맡는다. 0.2초 안에 끝나면 자리를 보이지 않고, 한 번 보이면 적어도 0.4초는 둔다. 내용으로 바뀔 때 겹쳐서 옅어지고, 화면 낭독기에는 `label`을 읽어 준다
  - **`SkeletonText`**: 놓인 곳의 글자 크기와 줄 높이를 따르는 줄이다. 글이 와도 아래가 밀리지 않는다
  - 빛의 움직임을 셋 중에서 고른다. 묶음을 지나는 한 줄기 빛 `wave`(기본), 함께 숨쉬기 `pulse`, 칸마다 지나는 `shimmer`. `<html data-dds-skeleton="pulse">`처럼 바깥에 적으면 표와 차트까지 함께 바뀐다
  - **차트에 `loading`이 생겼다.** 보일 값이 없으면 차트 모양으로 자리를 그리고, 값이 있으면 그대로 두고 이어서 바뀐다
  
  달라지는 점:
  
  - `Skeleton`의 바탕이 한 단계 짙어졌고, 빛은 어두운 띠 대신 밝은 띠가 1.7초에 한 번 지나간다
  - `DataTable`의 Skeleton도 0.2초를 기다렸다가 보이고 적어도 0.4초는 있다. 보이던 행은 그 0.2초 동안 그대로 있다. `loading`을 켜자마자 Skeleton을 찾는 시험은 기다리게 고친다
  - 직접 만든 `ChartMessages` 전체를 넘기는 코드는 `loading`을 더한다. `messages`로 일부만 넘기면 그대로 된다

## 0.1.0

### Minor Changes

- 7472d1f: First release. `LineChart`, `BarChart` (grouped, stacked, horizontal), `DonutChart`, `Heatmap`, `FunnelChart` and `Sparkline`, drawn as SVG with React as the only runtime dependency.
  
  - Every chart has a legend, a value tooltip, keyboard navigation and a table view. `ChartFrame` adds the title and the button that switches to the table.
  - When only the values change, lines, bars, donut and funnel move from the old values to the new ones in 400ms.
  - `LineChart` and vertical `BarChart` select a range of categories with `onRangeChange`: drag, Shift and click, two taps, or Shift and arrow keys.
  - Two palettes: `categorical` (six colors ordered for color-blind readers) and `ordinal` (four steps of one color).
  - Follows `@dg-design/tokens` for text, borders and dark mode when the app loads it, and works without it.
