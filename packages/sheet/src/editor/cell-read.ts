import { ERROR_NAMES, KIND, readCell } from "../model/column-store";
import { formatIdAt } from "../model/sheet";
import type { CellFormat, CellValue, Sheet, Workbook } from "../model/types";
import { serialToDate } from "../numfmt/date";
import { formatValue } from "../numfmt/format";
import { resolveFormat } from "../styles/resolve";

/** 화면용 서식. 행과 열에서 물려받은 것까지 본다. 돌려준 객체는 고치지 않는다. */
export function cellFormat(workbook: Workbook, sheet: Sheet, row: number, col: number): CellFormat {
  return resolveFormat(workbook.styles, formatIdAt(sheet, row, col));
}

/** 값. 오류는 이름 글자로, 날짜 서식의 숫자는 표에 보이는 시각이 로컬 시각인 `Date`로 준다. */
export function cellValue(workbook: Workbook, sheet: Sheet, row: number, col: number): CellValue {
  const { k, v } = readCell(sheet, row, col);
  if (k === KIND.empty) return null;
  if (k === KIND.text) return workbook.strings[v]!;
  if (k === KIND.boolean) return v === 1;
  if (k === KIND.error) return ERROR_NAMES[v]!;
  if (cellFormat(workbook, sheet, row, col).numberFormat.kind !== "date") return v;
  // 표처럼 초에서 반올림한다. 음수이거나 9999년을 넘으면 날짜가 아니라 숫자로 준다.
  const date = serialToDate(v, workbook.date1904);
  return date ? new Date(date.year, date.month - 1, date.day, date.hour, date.minute, date.second) : v;
}

/** 화면에 보이는 글자. */
export function cellText(workbook: Workbook, sheet: Sheet, row: number, col: number): string {
  const { k, v } = readCell(sheet, row, col);
  if (k === KIND.empty) return "";
  if (k === KIND.error) return ERROR_NAMES[v]!;
  const value = k === KIND.text ? workbook.strings[v]! : k === KIND.boolean ? v === 1 : v;
  return formatValue(value, cellFormat(workbook, sheet, row, col).numberFormat.code, workbook.date1904);
}
