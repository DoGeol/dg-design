import { isKorean } from "../model/messages";
import type { DatePickerResult, DatePickerValue } from "../model/types";
import type { InputError } from "./use-input-draft";

export interface InputFormat {
  locale: string;
  hourCycle?: 12 | 24;
}

function formatter(format: InputFormat, time = false) {
  return new Intl.DateTimeFormat(format.locale, {
    calendar: "gregory", numberingSystem: "latn", timeZone: "UTC",
    ...(time
      ? { hour: "2-digit", minute: "2-digit", ...(format.hourCycle ? { hourCycle: format.hourCycle === 12 ? "h12" : "h23" } : {}) }
      : { year: "numeric", month: "2-digit", day: "2-digit" }),
  });
}

/** ar-EG 등이 숫자 사이에 끼우는 방향 표시 글자는 왼쪽에서 오른쪽으로 쓰는 입력칸에서 연·월·일을 뒤섞는다. */
const stripMarks = (text: string) => text.replace(/[\u061C\u200E\u200F]/g, "");

function displayDate(value: DatePickerValue) {
  const date = new Date(0);
  date.setUTCFullYear(value.year, value.month - 1, value.day);
  date.setUTCHours("hour" in value ? value.hour : 0, "minute" in value ? value.minute : 0);
  return date;
}

export function formatDateInput(value: DatePickerValue | null, format: InputFormat) {
  return value ? stripMarks(formatter(format).formatToParts(displayDate(value)).map((part) =>
    part.type === "year" ? part.value.padStart(4, "0") : part.value).join("")) : "";
}

export function formatTimeInput(value: DatePickerValue | null, format: InputFormat) {
  return value && "hour" in value ? stripMarks(formatter(format, true).format(displayDate(value))) : "";
}

export function dateInputPlaceholder(format: InputFormat) {
  return stripMarks(formatter(format).formatToParts(new Date(Date.UTC(2006, 10, 22))).map((part) => {
    if (part.type === "year") return "YYYY";
    if (part.type === "month") return "MM";
    if (part.type === "day") return "DD";
    return part.value;
  }).join(""));
}

function incomplete(): DatePickerResult<string> {
  return { valid: false, error: { code: "incomplete-input" } };
}
function invalid(): DatePickerResult<string> {
  return { valid: false, error: { code: "invalid-input" } };
}

/** 로케일이 숫자 사이에 끼우는 글자(U+200F, "г." 등). 스스로 표시한 값을 다시 읽으려면 먼저 지운다. */
function stripLiterals(text: string, parts: readonly Intl.DateTimeFormatPart[]) {
  return parts.filter((part) => part.type === "literal")
    .flatMap((part) => part.value.match(/[^\d\s:.,/-]+[.]?/g) ?? [])
    .reduce((rest, literal) => rest.replaceAll(literal, " "), text).trim();
}

/** Converts locale order to ISO; the model remains responsible for date validity. */
export function normalizeDateInput(text: string, format: InputFormat): DatePickerResult<string> {
  const parts = formatter(format).formatToParts(new Date(Date.UTC(2006, 10, 22)));
  const rest = stripLiterals(text, parts);
  if (!/^[\d\s.,/-]*$/.test(rest)) return invalid();
  // 구분자 없는 8자리는 로케일과 무관하게 YYYYMMDD다.
  const values = (/^\d{8}$/.test(rest) ? rest.replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3") : rest).match(/\d+/g) ?? [];
  if (values.length > 3 || values.some((value) => value.length > (values.length > 1 ? 4 : 8))) return invalid();
  if (values.length < 3) return incomplete();
  const localeOrder = parts.map((part) => part.type).filter((type) => type === "year" || type === "month" || type === "day");
  // 연도로 시작하지 않는 로케일에서 네 자리로 시작하면 ISO 순서다.
  const order = values[0]!.length === 4 && localeOrder[0] !== "year" ? ["year", "month", "day"] : localeOrder;
  const [year, month, day] = ["year", "month", "day"].map((type) => values[order.indexOf(type)]!) as [string, string, string];
  if (year.length < 4) return incomplete();
  return { valid: true, value: `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}` };
}

export function normalizeTimeInput(text: string, { locale, hourCycle }: InputFormat): DatePickerResult<string> | { valid: false; error: InputError } {
  const korean = isKorean(locale);
  // 오전·오후를 적으면 24시간제 칸에서도 뜻이 하나다. "ㅇ"·"옿"·"옺"은 그 말을 조합하는 중간 글자다.
  const format = { locale, hourCycle: korean && /^[ㅇ오옿옺]/.test(text.trim()) ? 12 : hourCycle } as const;
  const timeFormatter = formatter(format, true);
  const usesPeriod = timeFormatter.resolvedOptions().hour12;
  // Intl은 토큰 안 공백에 U+202F를 쓰기도 한다("a.\u202Fm."). 친 글자와 같은 공백으로 맞춘다.
  const plain = (value: string) => value.replace(/\s+/g, " ");
  let input = plain(text.trim());
  let period: number | undefined;
  if (usesPeriod) {
    for (const hour of [0, 12]) {
      const token = timeFormatter.formatToParts(new Date(Date.UTC(2000, 0, 1, hour)))
        .find((part) => part.type === "dayPeriod")?.value;
      const index = token ? input.toLocaleLowerCase(format.locale).indexOf(plain(token).toLocaleLowerCase(format.locale)) : -1;
      if (index < 0) continue;
      period = hour;
      input = `${input.slice(0, index)}${input.slice(index + token!.length)}`.trim();
      break;
    }
  }
  if (korean) {
    input = input.replace(/^(\d{1,2})\s*시\s*(?:(\d{1,2})\s*분|(\d{2})|(반))?$/, (_, hour, minute, bare, half) =>
      `${hour}:${(minute ?? bare ?? (half ? "30" : "0")).padStart(2, "0")}`);
  }
  // "3시 30분"·"3시 반"을 조합하는 중간 글자다. "3시"에 "반"을 이어 치면 "3십"을 거친다.
  const composing = korean && /^\d{1,2}\s*(?:ㅅ|십|시\s*(?:ㅂ|바|\d{1,2}\s*[ㅂ부]?))$/.test(input);
  const parts = timeFormatter.formatToParts(new Date(Date.UTC(2000, 0, 1, 13, 30)));
  // 시와 분 사이 글자는 ":" 대신 쓰는 구분자다("10.30", "10 h 30").
  const separator = parts[parts.findIndex((part) => part.type === "minute") - 1]?.value.trim();
  if (separator) input = input.replace(separator, ":");
  const match = /^(\d{1,2})\s*:\s*(\d{2})$/.exec(stripLiterals(input, parts));
  if (!match) {
    // 오전·오후를 아직 못 읽었으면 치는 중이다 — 한글은 조합 중에 "옿"처럼 다른 글자가 된다.
    const typing = composing || (usesPeriod && period === undefined) || (/^[\d\s:]*$/.test(input) && input.length < 5);
    return { valid: false, error: { code: typing ? "incomplete-input" : "invalid-input", unreadable: true } };
  }
  let hour = Number(match[1]);
  if (usesPeriod) {
    if (period === undefined) {
      // 13~23시와 0시는 24시간제로만 읽힌다. 1~12시는 오전·오후를 알 수 없어 계속 묻는다.
      if (hour > 23 || Number(match[2]) > 59) return invalid();
      if (hour >= 1 && hour <= 12) return { valid: false, error: { code: "incomplete-input", missingPeriod: true } };
    } else {
      if (hour < 1 || hour > 12) return invalid();
      hour = hour % 12 + period;
    }
  }
  return { valid: true, value: `${String(hour).padStart(2, "0")}:${match[2]}` };
}

export function timeInputPlaceholder(format: InputFormat) {
  return stripMarks(formatter(format, true).format(new Date(Date.UTC(2000, 0, 1, 13, 30))));
}

export function formatOffset(offset: number) {
  const minutes = Math.abs(offset / 60_000);
  return `UTC${offset < 0 ? "−" : "+"}${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}
