import { cellFormat, cellText } from "../../editor/cell-read";
import { KIND, readCell } from "../../model/column-store";
import type { Sheet, Workbook } from "../../model/types";
import { addString } from "../../model/workbook";
import { timeKind } from "../../numfmt/builtin";
import { dateToSerial, serialToDate } from "../../numfmt/date";
import { formatValue } from "../../numfmt/format";
import { derive } from "../../styles/derive";
import { resolveFormat } from "../../styles/resolve";

/** 칸에 넣을 값. `s`는 화면에 보일 서식 번호다. 빈 칸이 물려받는 것은 `cellsOp`가 가린다. */
export interface NewCell {
  k: number;
  v: number;
  s: number;
}

/** 칸 안의 줄바꿈은 LF 하나로 둔다. `<textarea>`와 Windows 클립보드가 바꿔 놓아도 같은 글자로 견주려는 것이다. */
export const unixLines = (text: string) => text.replace(/\r\n?/g, "\n");

/** 편집을 열 때 보이는 글자. 그대로 확정하면 `setCell`이 아무것도 하지 않는다. */
export function editText(workbook: Workbook, sheet: Sheet, row: number, col: number): string {
  const { k, v } = readCell(sheet, row, col);
  if (k !== KIND.number) return unixLines(k === KIND.text ? workbook.strings[v]! : cellText(workbook, sheet, row, col));
  const isDate = cellFormat(workbook, sheet, row, col).numberFormat.kind === "date";
  const date = isDate ? serialToDate(v, workbook.date1904) : null;
  if (!date) return String(v);
  const hasTime = date.hour || date.minute || date.second;
  return formatValue(v, hasTime ? "yyyy-mm-dd hh:mm:ss" : "yyyy-mm-dd", workbook.date1904);
}

const NUMBER = /^(-?)(0|[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?(%?)$/;
const DATE = /^(\d{4})([-/])(\d\d)\2(\d\d)(?: ([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?)?$/;
const TIME = /^(\d{1,4}):([0-5]\d)(?::([0-5]\d))?$/;

/** `percent`는 친 소수 자릿수다. 퍼센트가 아니면 없다. */
function parseNumber(text: string): { value: number; percent?: number } | null {
  const match = NUMBER.exec(text);
  if (!match) return null;
  const [, sign, whole, fraction = "", exponent = "0", percent] = match;
  const integer = whole!.replaceAll(",", "");
  const digits = (integer + fraction).replace(/^0+/, "");
  // 15자리를 넘으면 끝자리가 바뀐다. 카드 번호나 긴 코드가 망가지지 않게 글자로 둔다.
  if (digits.length > 15) return null;
  // 100으로 나누면 1.1%가 0.011000000000000001이 된다. 지수에서 빼면 가장 가까운 수가 나온다.
  const shift = Number(exponent) - (percent ? 2 : 0);
  const value = Number(`${sign}${integer}.${fraction || 0}e${shift}`);
  if (!Number.isFinite(value) || (value === 0 && digits)) return null;
  return percent ? { value, percent: fraction.length - Number(exponent) } : { value };
}

function parseDate(text: string, date1904: boolean): number | null {
  const match = DATE.exec(text);
  if (!match) return null;
  const [year, month, day, hour, minute, second] = [1, 3, 4, 5, 6, 7].map((group) => Number(match[group] ?? 0)) as [
    number, number, number, number, number, number,
  ];
  const days = dateToSerial(year, month, day, date1904);
  return days === null ? null : days + (hour * 3600 + minute * 60 + second) / 86_400;
}

/** 시각만 보이는 칸에 친 `13:30`. 날짜도 보이는 칸에서는 1900년이 되므로 읽지 않는다. 하루를 넘는 시간은 `[h]`인 칸에서만 읽는다. */
function parseTime(text: string, code: string): number | null {
  const match = TIME.exec(text);
  const kind = match && timeKind(code);
  if (!match || !kind) return null;
  const [hour, minute, second] = [1, 2, 3].map((group) => Number(match[group] ?? 0)) as [number, number, number];
  return hour > 23 && kind === "clock" ? null : (hour * 3600 + minute * 60 + second) / 86_400;
}

/** 친 글자를 서식 `s`인 칸의 값으로 읽는다. 글자 길이는 부르는 쪽이 본다. 서식 수의 한계에 걸리면 null이다. */
export function readInput(workbook: Workbook, s: number, text: string): NewCell | null {
  if (!text) return { k: KIND.empty, v: 0, s };
  const { kind, code } = resolveFormat(workbook.styles, s).numberFormat;
  const asText = (): NewCell => ({ k: KIND.text, v: addString(workbook, text), s });
  // 글자 형식은 번호나 코드를 친 그대로 지키려고 거는 것이다. 숫자로 읽으면 2.50이 2.5가 된다.
  if (kind === "text") return asText();
  // 회계 형식의 칸을 복사하면 숫자 앞뒤에 공백이 붙어 온다. 글자로 둘 때는 공백도 지킨다.
  const trimmed = text.trim();
  const number = parseNumber(trimmed);
  if (number) {
    const { value, percent } = number;
    if (percent === undefined || kind !== "general") return { k: KIND.number, v: value, s };
    const id = derive(workbook.styles, s, { numberFormat: { kind: "percent", decimals: percent } });
    return id === null ? null : { k: KIND.number, v: value, s: id };
  }
  const serial = kind === "date" ? (parseDate(trimmed, workbook.date1904) ?? parseTime(trimmed, code)) : null;
  if (serial !== null) return { k: KIND.number, v: serial, s };
  return asText();
}
