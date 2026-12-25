import type { Limits, Workbook } from "../model/types";
import { blankWorkbook } from "../model/workbook";
import { DEFAULT_STYLES, parseStyles } from "./parse";

/** 빈 시트 한 장(100행 × 26열)짜리 새 문서. */
export function createWorkbook(options?: { limits?: Partial<Limits> }): Workbook {
  return blankWorkbook(parseStyles(DEFAULT_STYLES, null), options?.limits);
}
