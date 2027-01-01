/** 공개 타입과 폴더 사이의 계약. 여기에는 타입만 둔다. */

// ── 공통 ────────────────────────────────────────────────

/** 시트를 지워도 다시 쓰지 않는 번호. */
export type SheetId = number;

/** 0부터 센다. */
export interface CellRef {
  row: number;
  col: number;
}

/** 0부터 세고 끝을 포함한다. */
export interface Range {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}

/** 두 칸 이상이고 서로 겹치지 않는다. 덮인 칸은 값이 없고 서식(`s`)은 남는다. */
export type Merge = Range;

export type CellValue = string | number | boolean | Date | null;

export type Ok<T = {}> = { ok: true } & T;
export type Fail<C extends string> = { ok: false; code: C; detail?: Record<string, string | number> };

export type ReadErrorCode =
  "not-xlsx" | "encrypted" | "corrupt" | "too-large" | "unsupported-format" | "unsupported-browser";
export type WriteErrorCode = "invalid-document" | "unsupported-browser";
export type CommandErrorCode =
  | "merge-conflict"
  | "last-sheet"
  | "invalid-sheet-name"
  | "duplicate-sheet-name"
  | "out-of-range"
  | "limit-exceeded"
  | "text-too-long";
export type CommandResult = Ok | Fail<CommandErrorCode>;

// ── 문서 ────────────────────────────────────────────────

export interface Limits {
  /** 압축된 파일의 바이트. */
  maxFileBytes: number;
  /** 풀린 바이트 합계. */
  maxUncompressedBytes: number;
  /** 행 × 열. 모든 시트의 내용 크기를 더한다(`model/size.ts`의 `contentCells`). */
  maxCells: number;
  /** 실행 취소 기록의 바이트. */
  historyBytes: number;
}

export type DroppedKind =
  | "formula"
  | "formula-without-value"
  | "chart"
  | "image"
  | "shape"
  | "chart-sheet"
  | "conditional-format"
  | "data-validation"
  | "hyperlink"
  | "comment"
  | "table"
  | "pivot"
  | "defined-name"
  | "frozen-pane"
  | "auto-filter"
  | "macro"
  | "hidden-sheet"
  | "hidden-rows"
  | "hidden-columns"
  | "grouping"
  | "protection"
  | "theme"
  | "other";

/** 받을 때 빠지는 것. `other`는 `name`에 요소 이름을 싣는다. */
export interface DroppedItem {
  kind: DroppedKind;
  count: number;
  sheetId?: SheetId;
  name?: string;
}

export interface Workbook {
  sheets: Sheet[];
  /** 문자열 표. 덧붙이기만 한다. 칸은 번호로 가리킨다. */
  strings: string[];
  /** 문자열 번호 → 리치 텍스트 `<si>` 안쪽 원문. 고치지 않은 칸에 그대로 다시 쓴다. */
  richStrings: Map<number, string>;
  styles: StyleTable;
  date1904: boolean;
  /** 원본 바이트 그대로. */
  themeXml: Uint8Array<ArrayBuffer> | null;
  /** 문서 수준에서 빠지는 것. 시트의 것은 시트가 든다. */
  dropped: DroppedItem[];
  limits: Limits;
}

export interface Sheet {
  id: SheetId;
  name: string;
  /** 표의 크기. 쓰인 범위에 여유를 더한 값이다. */
  rowCount: number;
  colCount: number;
  /** 잡아 둔 행 수. 모든 열과 `rowHeight`·`rowFormat`의 길이가 이 값이다. */
  rowCap: number;
  /** 길이는 `colCount`. 빈 열은 배열을 만들지 않고 `undefined`로 둔다. */
  cols: (Column | undefined)[];
  /** pt. 0 = 기본. */
  rowHeight: Float64Array;
  /** 행의 기본 서식 번호. 0 = 없음. */
  rowFormat: Uint16Array;
  /** 파일 단위(글자 수). NaN = 기본. 길이 16,384. */
  colWidth: Float64Array;
  /** 열의 기본 서식 번호. 0 = 없음. 길이 16,384. */
  colFormat: Uint16Array;
  /** pt. */
  defaultRowHeight: number;
  /** 손으로 정한 높이인지. 아니면 Excel이 글꼴에 맞춰 다시 정할 수 있다. */
  isDefaultRowHeightCustom: boolean;
  /** null이면 `baseColWidth`로 구한다. */
  defaultColWidth: number | null;
  baseColWidth: number;
  merges: Merge[];
  dropped: DroppedItem[];
}

export interface Column {
  /** 숫자, 문자열 표 번호, 참·거짓(0|1), 오류 이름 번호. 뜻은 `k`가 정한다. */
  v: Float64Array;
  /** 칸의 종류. `column-store.ts`의 `KIND`. */
  k: Uint8Array;
  /**
   * 서식 번호(styles.xml의 cellXfs 번호). 값이 든 칸의 0은 기본 서식이고, 빈 칸의 0은 "없음"이라 행이나 열의 서식을 물려받는다.
   * 그래서 칸을 비우거나 빈 칸에 서식을 줄 때는 `styles/derive.ts`의 `ownFormat`이 준 번호를 적는다.
   */
  s: Uint16Array;
}

// ── 서식 ────────────────────────────────────────────────

export interface StyleTable {
  /** 원본 styles.xml. 새 문서는 패키지의 기본 styles. */
  sourceXml: string;
  /** 아래 다섯은 원본에서 읽은 항목의 원문 조각이다. 수는 `count` 속성이 아니라 실제 자식 수다. */
  fonts: string[];
  fills: string[];
  borders: string[];
  numFmts: Map<number, string>;
  cellXfs: string[];
  /** 편집 중에 덧붙인 것. 쓸 때 원문 끝에 붙인다. 번호는 원본 항목 뒤로 이어진다. */
  added: { fonts: string[]; fills: string[]; numFmts: [id: number, code: string][]; cellXfs: string[] };
  /** 번호 순서대로 푼 테마 색(`#RRGGBB`). */
  themeColors: string[];
  /** 서식 번호 → 화면용 서식. 처음 쓸 때 푼다. */
  resolved: (CellFormat | undefined)[];
}

/** 화면에 그릴 선. 파일의 선 종류 13가지를 CSS로 그릴 수 있는 꼴로 줄인 것이다. */
export interface BorderLine {
  /** px. */
  width: 1 | 2 | 3;
  style: "solid" | "dashed" | "dotted" | "double";
  /** `#RRGGBB`. null = 자동. */
  color: string | null;
}

export interface NumberFormatInfo {
  /** `text`는 글자 형식(`@`)이다. 이 칸에 친 것은 숫자처럼 생겨도 글자로 남는다. */
  kind: "general" | "number" | "percent" | "date" | "text" | "other";
  decimals: number;
  comma: boolean;
  /** 형식 코드 원문. */
  code: string;
}

export interface CellFormat {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  /** `#RRGGBB`. null = 기본 글자색. */
  color: string | null;
  /** `#RRGGBB`. null = 채움 없음. */
  fill: string | null;
  /** 파일의 그 밖의 값은 `general`로 보인다. */
  horizontal: "general" | "left" | "center" | "right";
  vertical: "top" | "middle" | "bottom";
  wrap: boolean;
  numberFormat: NumberFormatInfo;
  // 아래는 보이기만 하고 바꿀 수 없다.
  /** 문서의 기본 글꼴과 같으면 null. */
  fontName: string | null;
  /** pt. 문서의 기본 글꼴과 같으면 null. */
  fontSize: number | null;
  border: { top?: BorderLine; right?: BorderLine; bottom?: BorderLine; left?: BorderLine };
}

export type NumberFormatSpec =
  | { kind: "general" }
  | { kind: "number"; decimals: number; comma: boolean }
  | { kind: "percent"; decimals: number }
  | { kind: "date" }
  | { kind: "text" };

export type FormatPatch = Partial<
  Pick<CellFormat, "bold" | "italic" | "underline" | "strike" | "color" | "fill" | "horizontal" | "vertical" | "wrap">
> & { numberFormat?: NumberFormatSpec };

// ── 편집기 ──────────────────────────────────────────────

/** 나머지 상태는 함수로 읽는다. */
export interface Editor {
  readonly workbook: Workbook;
}

export interface Selection {
  sheetId: SheetId;
  /** 병합이면 왼쪽 위 칸. */
  active: CellRef;
  /** 넓히기 전의 시작과 끝. */
  anchor: CellRef;
  focus: CellRef;
  /** 걸친 병합까지 넓힌 범위. 머리글로 고른 줄(`rows`·`columns`)은 넓히지 않아 병합이 잘려 있을 수 있다. */
  range: Range;
  /** 머리글이나 전체 선택으로 골랐는가. */
  whole: "none" | "rows" | "columns" | "all";
}
