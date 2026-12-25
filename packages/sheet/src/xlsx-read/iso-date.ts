import type { StyleTable } from "../model/types";
import { MAX_FORMATS } from "../model/workbook";
import { dateToSerial } from "../numfmt/date";
import { parseFormat } from "../numfmt/parse";
import { withAttr } from "../styles/edit";
import { indexOf } from "../styles/parse";
import { resolveFormat, xfXml } from "../styles/resolve";

const ISO = /^(?:(\d{4})-(\d\d)-(\d\d)(?=T|Z?$))?(?:T?([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d(?:\.\d+)?))?)?Z?$/;

interface IsoDate {
  serial: number;
  /** 날짜 서식이 없는 칸에 줄 형식 코드. */
  code: string;
}

/**
 * `t="d"` 칸의 글자를 일련번호로 바꾼다. 해석하지 못하거나 문서의 날짜 기준보다 앞이면 null.
 * 칸에는 시간대가 없으므로 끝의 `Z`는 떼고 적힌 시각을 그대로 쓴다. `+09:00`은 어느 시각을 보일지 알 수 없어 해석하지 않는다.
 */
export function parseIsoDate(text: string, date1904: boolean): IsoDate | null {
  const [, year, month, day, hour, minute, second = 0] = ISO.exec(text.trim()) ?? [];
  if (!year && !hour) return null;
  const days = year ? dateToSerial(Number(year), Number(month), Number(day), date1904) : 0;
  if (days === null) return null;
  const seconds = hour ? Number(hour) * 3600 + Number(minute) * 60 + Number(second) : 0;
  return {
    serial: days + seconds / 86_400,
    code: [year && "yyyy-mm-dd", hour && "hh:mm:ss"].filter(Boolean).join(" "),
  };
}

/**
 * 서식 `id`가 날짜로 보이지 않으면 숫자 형식만 `code`로 바꾼 서식의 번호를 준다. 서식 수가 한계에 닿으면 null.
 * 해석하지 못하는 형식은 연호 같은 날짜일 수 있어, 원본 형식을 잃지 않게 그대로 둔다.
 */
export function dateFormat(table: StyleTable, id: number, code: string): number | null {
  const { numberFormat } = resolveFormat(table, id);
  if (numberFormat.kind === "date" || !parseFormat(numberFormat.code)) return id;

  // `derive`는 시각이 든 형식을 받지 않아 여기서 만든다.
  const { formatIds, usedFormatIds, xfIds } = indexOf(table);
  let formatId = formatIds.get(code);
  if (formatId === undefined) {
    formatId = 164;
    while (usedFormatIds.has(formatId)) formatId++;
    usedFormatIds.add(formatId);
    formatIds.set(code, formatId);
    table.added.numFmts.push([formatId, code]);
  }
  const xf = withAttr(withAttr(xfXml(table, id), "numFmtId", formatId), "applyNumberFormat", 1);
  const known = xfIds.get(xf);
  if (known !== undefined) return known;
  const next = table.cellXfs.length + table.added.cellXfs.length;
  if (next >= MAX_FORMATS) return null;
  table.added.cellXfs.push(xf);
  xfIds.set(xf, next);
  return next;
}
