import type { Parts } from "../zip-fixture";
import { colors, indexedColors } from "./colors";
import { colsRows } from "./cols-rows";
import { date1904 } from "./date-1904";
import { dropped, harmless } from "./dropped";
import { excel2016 } from "./excel-2016";
import { formulas } from "./formulas";
import { merges } from "./merges";
import { otherTool } from "./other-tool";
import { text } from "./text";

/** 읽혀야 하는 견본. `zipFixture(parts)`로 묶는다. 담긴 값은 견본 파일의 주석에 있다. */
export const READABLE = {
  excel2016,
  formulas,
  text,
  date1904,
  colsRows,
  merges,
  colors,
  indexedColors,
  dropped,
  harmless,
  otherTool,
} satisfies Record<string, Parts>;

export { DROPPED_COUNTS } from "./dropped";
export { REJECTED, type Rejected } from "./rejected";
