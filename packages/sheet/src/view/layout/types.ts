/** 위치 계산과 표 그리기 사이의 계약. */

/** 행이나 열의 자리. `offsets[i]`는 i번째 줄의 시작(px), `offsets[count]`는 전체 길이다. 머리글은 넣지 않는다. */
export interface Axis {
  count: number;
  offsets: Float64Array;
}

/** 머리글을 뺀 보이는 자리(px). */
export interface Viewport {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** 그릴 칸. 병합이면 왼쪽 위 칸이고 걸친 줄 수가 1보다 크다. */
export interface VisibleCell {
  col: number;
  rowSpan: number;
  colSpan: number;
}

/** 그릴 행. 칸은 열 순서다. */
export interface VisibleRow {
  row: number;
  cells: VisibleCell[];
}

/** 칸의 인라인 스타일. 없는 것은 CSS가 정한 기본 모양이다. `React.CSSProperties`에 그대로 넣을 수 있다. */
export interface CellStyle {
  textAlign: "left" | "center" | "right";
  /** 세로 정렬. 칸이 `display: flex; flex-direction: column`이어야 듣는다. */
  justifyContent: "flex-start" | "center" | "flex-end";
  whiteSpace?: "pre-wrap";
  overflowWrap?: "anywhere";
  fontWeight?: "bold";
  fontStyle?: "italic";
  textDecoration?: string;
  fontFamily?: string;
  fontSize?: string;
  color?: string;
  backgroundColor?: string;
  borderTop?: string;
  borderRight?: string;
  borderBottom?: string;
  borderLeft?: string;
}
