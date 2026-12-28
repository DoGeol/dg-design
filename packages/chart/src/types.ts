/** 값 하나하나가 놓이는 자리. `label`은 축에 쓰는 짧은 글, `title`은 값 풍선과 표에 쓰는 온전한 글이다. */
export type ChartCategory = string | { label: string; title?: string };

/** 1~6은 정해진 색 순서, `neutral`은 견주는 값에 쓰는 회색. */
export type ChartColor = 1 | 2 | 3 | 4 | 5 | 6 | "neutral";

/**
 * 색을 나누는 방식.
 * - `categorical`: 서로 다른 여섯 색. 결제 수단처럼 순서가 없는 것.
 * - `ordinal`: 한 색의 네 단계. 등급처럼 순서가 있는 것.
 */
export type ChartPalette = "categorical" | "ordinal";

export interface ChartSeries {
  name: string;
  /** `categories`와 같은 순서와 길이. `null`은 값이 없다는 뜻이고 0과 다르다. */
  values: readonly (number | null)[];
  /** 기본은 놓인 순서다. 거르기로 계열이 빠져도 색이 바뀌지 않게 하려면 적는다. */
  color?: ChartColor;
  /** 선 차트에서 점선으로 그린다. 앞 기간, 목표처럼 견주는 값에 쓴다. */
  dashed?: boolean;
}

export interface ChartItem {
  label: string;
  value: number;
  color?: ChartColor;
}

export interface ChartMessages {
  showTable: string;
  showChart: string;
  /** 차트에 초점이 왔을 때 읽는 사용법. */
  hint: string;
  total: string;
  share: string;
  /** 깔때기에서 앞 단계에 견준 비율. */
  ofPrevious: (percent: string) => string;
  /** 히트맵 색 설명의 두 끝. */
  less: string;
  more: string;
  empty: string;
  /** 값을 기다리는 자리의 이름. */
  loading: (name: string) => string;
  /** 구간을 고를 수 있는 차트에서 `hint` 뒤에 읽는 사용법. */
  rangeHint: string;
  /** 손가락으로 시작을 누른 뒤 값 풍선에 보이는 문구. */
  rangeEnd: string;
  /** 구간을 고르면 읽는 문구. */
  range: (start: string, end: string) => string;
}

/** `categories`의 번호. 양 끝을 담고 `start`가 늘 작다. */
export interface ChartRange {
  start: number;
  end: number;
}

export interface ChartRangeProps {
  /** 고른 구간. 주지 않으면 차트가 스스로 기억하고, `null`은 고르지 않은 것이다. */
  range?: ChartRange | null;
  /** 주면 구간을 고를 수 있다. 끌기는 놓을 때 한 번 부르고, 풀면 `null`이다. */
  onRangeChange?: (range: ChartRange | null) => void;
}

export interface ChartBaseProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
  /** 차트의 이름. `ChartFrame` 안에서는 제목이 이름이라 적지 않아도 된다. */
  label?: string;
  /** `table`이면 같은 값을 표로 보인다. `ChartFrame` 안에서는 틀의 버튼이 정한다. */
  view?: "chart" | "table";
  /** 값 풍선과 표에 쓰는 표기. 기본은 `1,234`. */
  format?: (value: number) => string;
  messages?: Partial<ChartMessages>;
  /**
   * 값을 기다리는 중이다. 값이 하나도 없으면 차트 모양으로 자리를 그린다. 값이 있으면 그대로 두고 새 값이 오면 이어서 바뀐다.
   * 자리는 0.2초 안에 끝나면 보이지 않고, 한 번 보이면 적어도 0.4초는 있다.
   */
  loading?: boolean;
}
