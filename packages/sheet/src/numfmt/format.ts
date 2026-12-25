import { serialToDate, type SerialDate } from "./date";
import { parseFormat, type FormatSection, type NumberPattern } from "./parse";

/** 값 하나를 화면 글자로 바꾼다. 해석하지 못하는 형식이면 일반 형식으로 보인다. */
export function formatValue(value: number | string | boolean, code: string, date1904: boolean): string {
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  const format = parseFormat(code);
  if (typeof value === "string") return format?.text ? fill(format.text, value) : value;

  const sections = format?.numbers ?? [];
  const index = value < 0 && sections.length >= 2 ? 1 : value === 0 && sections.length >= 3 ? 2 : 0;
  const section = sections[index];
  if (!section) return formatGeneral(value);
  if (section.kind === "date") {
    const date = serialToDate(value, date1904, section.secondDigits);
    return date ? fillDate(section, date) : formatGeneral(value);
  }
  const size = Math.abs(value);
  const body = section.number ? formatNumber(section.number, size, section.shift) : formatGeneral(size);
  // 음수 구역은 부호를 스스로 적는다. 구역이 하나일 때만 빼기를 붙인다. 반올림해 0이 되면 Excel처럼 붙이지 않는다.
  const isZero = section.number && !/[1-9]/.test(body);
  return (value < 0 && index === 0 && !isZero ? "-" : "") + fill(section, body);
}

function fill(section: FormatSection, body: string): string {
  let out = "";
  for (const token of section.tokens) out += token.type === "literal" ? token.text : body;
  return out;
}

/** 정수이고 1e11 미만이면 그대로, 1보다 크면 유효 숫자 10자리, 작으면 소수 9자리. 그 안에 다 못 담게 크거나 작으면 지수 꼴. */
function formatGeneral(value: number): string {
  const size = Math.abs(value);
  if (size < 1e11 && Number.isInteger(value)) return String(value);
  const sign = value < 0 ? "-" : "";
  const decimal = toDecimal(size);
  const places = decimal.digits.replace(/0+$/, "").length - decimal.point;
  if (size >= 1e11 || (size < 1e-4 && places > 9)) {
    const [mantissa, exponent] = scientific(decimal, 1, 5);
    return `${sign}${trimZeros(mantissa)}E${exponent < 0 ? "-" : "+"}${String(Math.abs(exponent)).padStart(2, "0")}`;
  }
  return sign + trimZeros(toFixed(decimal, Math.max(0, 10 - Math.max(1, decimal.point))));
}

const trimZeros = (text: string) => (text.includes(".") ? text.replace(/\.?0+$/, "") : text);

/** 0.digits × 10^point */
interface Decimal {
  digits: string;
  point: number;
}

/**
 * 0 이상인 수를 유효 숫자 15자리의 십진 글자로. 반올림은 모두 이 글자에서 한다.
 * 이진수에서 바로 반올림하면(Number.toFixed) 1.005가 1.00이 된다. Excel은 1.01이다.
 */
function toDecimal(size: number, shift = 0): Decimal {
  if (size === 0) return { digits: "0", point: 1 };
  const [mantissa, exponent] = size.toExponential(14).split("e");
  return { digits: mantissa!.replace(".", ""), point: Number(exponent) + 1 + shift };
}

function toFixed({ digits, point }: Decimal, places: number): string {
  const keep = point + places;
  // 15자리까지라 Number로 1을 더해도 정확하다.
  const kept = Number(digits.slice(0, Math.max(0, keep))) + (digits.charAt(keep) >= "5" ? 1 : 0);
  const text = (kept === 0 ? "0" : kept + "0".repeat(Math.max(0, keep - digits.length))).padStart(places + 1, "0");
  return places ? `${text.slice(0, -places)}.${text.slice(-places)}` : text;
}

/** 지수는 정수 자릿수의 배수다. `##0.0E+0`이면 3씩 뛴다. */
function scientific(decimal: Decimal, integerDigits: number, places: number): [mantissa: string, exponent: number] {
  let exponent = Math.floor((decimal.point - 1) / integerDigits) * integerDigits;
  const mantissaAt = () => toFixed({ digits: decimal.digits, point: decimal.point - exponent }, places);
  let mantissa = mantissaAt();
  if (mantissa.split(".")[0]!.length > integerDigits) {
    // 9.999 → 10.00처럼 반올림으로 자리가 늘었다.
    exponent += integerDigits;
    mantissa = mantissaAt();
  }
  return [mantissa, exponent];
}

function formatNumber(pattern: NumberPattern, size: number, shift: number): string {
  const decimal = toDecimal(size, shift);
  const places = pattern.fraction.length;
  if (!pattern.exponentDigits) return placeDigits(pattern, toFixed(decimal, places));
  const [mantissa, exponent] = scientific(decimal, pattern.integer.length || 1, places);
  const sign = exponent < 0 ? "-" : pattern.exponentPlus ? "+" : "";
  return `${placeDigits(pattern, mantissa)}E${sign}${String(Math.abs(exponent)).padStart(pattern.exponentDigits, "0")}`;
}

/** 반올림한 글자를 자릿수 기호에 맞춘다. 빈자리는 `0`이면 0, `?`이면 공백, `#`이면 없다. */
function placeDigits({ integer, fraction, hasPoint, comma }: NumberPattern, text: string): string {
  const [whole, decimals = ""] = text.split(".");
  const digitsAfter = (symbol: string) => (integer.includes(symbol) ? integer.length - integer.indexOf(symbol) : 0);
  const group = (digits: string) => (comma ? digits.replace(/\B(?=(?:\d{3})+$)/g, ",") : digits);
  const head = group((whole === "0" ? "" : whole!).padStart(digitsAfter("0"), "0")).padStart(group("0".repeat(digitsAfter("?"))).length);
  let end = decimals.length;
  let blanks = "";
  while (end > 0 && decimals[end - 1] === "0" && fraction[end - 1] !== "0") {
    if (fraction[--end] === "?") blanks += " ";
  }
  return head + (hasPoint ? "." : "") + decimals.slice(0, end) + blanks;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function fillDate({ tokens, korean, hour12 }: FormatSection, date: SerialDate): string {
  const koreanDay = "일월화수목금토"[date.weekday]!;
  let out = "";
  for (const token of tokens) {
    if (token.type === "literal") out += token.text;
    if (token.type !== "date") continue;
    const { part, width } = token;
    const pad = (value: number, digits = Math.min(width, 2)) => String(value).padStart(digits, "0");
    switch (part) {
      case "y":
        out += width <= 2 ? pad(date.year % 100, 2) : date.year;
        break;
      case "m":
        if (width <= 2) out += pad(date.month);
        else if (korean) out += `${date.month}월`;
        else out += MONTHS[date.month - 1]!.slice(0, width === 3 ? 3 : width === 5 ? 1 : undefined);
        break;
      case "d":
        if (width <= 2) out += pad(date.day);
        else if (korean) out += width === 3 ? koreanDay : `${koreanDay}요일`;
        else out += WEEKDAYS[date.weekday]!.slice(0, width === 3 ? 3 : undefined);
        break;
      case "aaa":
        out += width === 3 ? koreanDay : `${koreanDay}요일`;
        break;
      case "h":
        out += pad(hour12 ? date.hour % 12 || 12 : date.hour);
        break;
      case "n":
        out += pad(date.minute);
        break;
      case "s":
        out += pad(date.second);
        break;
      case ".0":
        out += `.${pad(date.fraction, width)}`;
        break;
      case "[h]":
        out += pad(Math.floor(date.totalSeconds / 3600), width);
        break;
      case "[m]":
        out += pad(Math.floor(date.totalSeconds / 60), width);
        break;
      case "[s]":
        out += pad(date.totalSeconds, width);
        break;
      case "AM/PM":
        out += korean ? (date.hour < 12 ? "오전" : "오후") : date.hour < 12 ? "AM" : "PM";
        break;
      case "A/P":
      case "a/p":
        out += part[date.hour < 12 ? 0 : 2];
        break;
    }
  }
  return out;
}
