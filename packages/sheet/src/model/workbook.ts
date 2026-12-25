import { createSheet } from "./sheet";
import type { Limits, Sheet, SheetId, StyleTable, Workbook } from "./types";

const MB = 1024 * 1024;

export const DEFAULT_LIMITS: Readonly<Limits> = {
  maxFileBytes: 100 * MB,
  maxUncompressedBytes: 256 * MB,
  maxCells: 4_000_000,
  historyBytes: 64 * MB,
};

/** 옵션으로 바꿀 수 없는 한계. 이보다 크면 브라우저의 좌표가 2px 단위로 뭉친다. */
export const MAX_PIXELS = 16_777_216;
/** 옵션으로 바꿀 수 없는 한계. 칸의 서식 번호가 `Uint16`이다. */
export const MAX_FORMATS = 65_535;
/** 옵션으로 바꿀 수 없는 한계. 빈 시트도 열 정보로 164KB를 쓴다. */
export const MAX_SHEETS = 1000;

/** 시트가 없는 문서. 파일을 읽을 때 채워 나간다. */
export function emptyWorkbook(styles: StyleTable, limits: Partial<Limits> = {}): Workbook {
  return {
    sheets: [],
    strings: [],
    richStrings: new Map(),
    styles,
    date1904: false,
    themeXml: null,
    dropped: [],
    // 펼치기(...)로 합치면 `{ maxCells: undefined }`가 한계를 없앤다.
    limits: {
      maxFileBytes: limits.maxFileBytes ?? DEFAULT_LIMITS.maxFileBytes,
      maxUncompressedBytes: limits.maxUncompressedBytes ?? DEFAULT_LIMITS.maxUncompressedBytes,
      maxCells: limits.maxCells ?? DEFAULT_LIMITS.maxCells,
      historyBytes: limits.historyBytes ?? DEFAULT_LIMITS.historyBytes,
    },
  };
}

/** 빈 시트 한 장짜리 문서. 공개 `createWorkbook`은 기본 서식 표를 가진 `styles`가 이것을 감싸 낸다. */
export function blankWorkbook(styles: StyleTable, limits?: Partial<Limits>): Workbook {
  const workbook = emptyWorkbook(styles, limits);
  workbook.sheets.push(createSheet("Sheet1"));
  return workbook;
}

/**
 * 문자열 표에 덧붙이고 번호를 준다. 같은 글자를 찾지 않는다. 쓸 때 하나로 합친다.
 * shortcut: 지우거나 되돌린 글자도 문서를 닫을 때까지 메모리에 남는다(20만 칸 붙여넣기 한 번에 6.5MB쯤).
 * 큰 붙여넣기를 되풀이하다 메모리가 모자라면, 기록이 묶음을 버릴 때 어느 칸도 쓰지 않는 끝 번호를 거둔다.
 */
export function addString(workbook: Workbook, text: string): number {
  return workbook.strings.push(text) - 1;
}

export function findSheet(workbook: Workbook, id: SheetId): Sheet | undefined {
  return workbook.sheets.find((sheet) => sheet.id === id);
}
