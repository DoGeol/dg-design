/** 날짜 토큰의 종류. n은 분(m과 글자가 겹쳐 나눈다), aaa는 한국어 요일, .0은 초의 소수. */
export type DatePart =
  | "y" | "m" | "d" | "aaa" | "h" | "n" | "s" | ".0"
  | "[h]" | "[m]" | "[s]"
  | "AM/PM" | "A/P" | "a/p";

export type FormatToken =
  | { type: "literal"; text: string }
  | { type: "date"; part: DatePart; width: number }
  /** 숫자(또는 General) 전체가 들어갈 자리. 구역에 하나뿐이다. */
  | { type: "number" }
  /** `@` */
  | { type: "text" };

export interface NumberPattern {
  /** 쉼표를 뺀 정수 자리 기호. `#,##0` → `###0` */
  integer: string;
  /** 소수 자리 기호. `0.0#` → `0#` */
  fraction: string;
  hasPoint: boolean;
  comma: boolean;
  /** 지수 자릿수. 지수 꼴이 아니면 0 */
  exponentDigits: number;
  /** `E+`이면 양의 지수에도 부호를 보인다 */
  exponentPlus: boolean;
}

export interface FormatSection {
  kind: "literal" | "general" | "number" | "date" | "text";
  tokens: FormatToken[];
  number: NumberPattern | null;
  /** 소수점을 오른쪽으로 옮길 자리. `%`마다 +2, 끝 쉼표마다 -3 */
  shift: number;
  percent: boolean;
  /** `[$-412]`: 요일·달·오전/오후를 한국어로 */
  korean: boolean;
  hour12: boolean;
  secondDigits: number;
}

export interface ParsedFormat {
  /** 양수;음수;0. 글자 구역은 뺐다. 형식이 `@` 하나이면 비어 있다. */
  numbers: FormatSection[];
  text: FormatSection | null;
}

const TOKEN =
  /"([^"]*)"|\\([^])|_[^]|\*[^]|\[([^\]]*)\]|general|am\/pm|a\/p|y+|m+|d+|h+|s+|a+|[0#?,.]+(?:e[+-]0+)?|[^]/gi;
const COLOR = /^(black|blue|cyan|green|magenta|red|white|yellow|color ?\d+)$/i;

// shortcut: 비우지 않는다. 형식 코드는 파일마다 많아야 수백 개다. 한 화면에서 파일 수천 개를 열게 되면 문서마다 둔다.
const cache = new Map<string, ParsedFormat | null>();

/** 형식 코드를 구역과 토큰으로 나눈다. 해석하지 못하면 null(일반 형식으로 보인다). */
export function parseFormat(code: string): ParsedFormat | null {
  let parsed = cache.get(code);
  if (parsed === undefined) {
    parsed = parse(code || "General");
    cache.set(code, parsed);
  }
  return parsed;
}

function parse(code: string): ParsedFormat | null {
  if (code.length > 255) return null; // Excel의 형식 코드 길이 한계
  const sections = [newSection()];
  for (const match of code.matchAll(TOKEN)) {
    if (match[0] === ";") sections.push(newSection());
    else if (!addToken(sections.at(-1)!, match)) return null;
  }
  if (sections.length > 4) return null;
  // `yyyy-mm-dd;@`처럼 구역이 넷이 안 돼도 끝이 @이면 글자 구역이다.
  const text = sections.length === 4 || sections.at(-1)!.kind === "text" ? sections.pop()! : null;
  // 일반 형식에는 백분율을 옮겨 적을 자리가 없다. 그대로 두면 값이 100배 어긋나 보인다.
  if (sections.some(({ kind, percent }) => kind === "text" || (kind === "general" && percent))) return null;
  return { numbers: sections, text };
}

function newSection(): FormatSection {
  return {
    kind: "literal", tokens: [], number: null, shift: 0, percent: false, korean: false, hour12: false, secondDigits: 0,
  };
}

/** 토큰 하나를 구역에 더한다. 해석 범위 밖이면 false. */
function addToken(section: FormatSection, match: RegExpMatchArray): boolean {
  const [raw, quoted, escaped, bracket] = match;
  const { tokens } = section;
  const literal = (text: string) => {
    tokens.push({ type: "literal", text });
    return true;
  };
  const date = (part: DatePart, width = raw.length) => {
    if (section.kind !== "literal" && section.kind !== "date") return false;
    section.kind = "date";
    tokens.push({ type: "date", part, width });
    return true;
  };

  if (quoted !== undefined) return literal(quoted);
  if (escaped !== undefined) return literal(escaped);
  if (bracket !== undefined) {
    const elapsed = /^(?:h+|m+|s+)$/i.test(bracket);
    if (elapsed) return date(`[${bracket[0]!.toLowerCase()}]` as DatePart, bracket.length);
    const locale = /^\$([^-]*)(?:-(.*))?$/.exec(bracket);
    if (!locale) return COLOR.test(bracket); // 조건 [>100]과 [DBNum1]은 해석하지 않는다
    if (/^ko|412$/i.test(locale[2] ?? "")) section.korean = true;
    return literal(locale[1]!);
  }
  if (raw.length === 2 && raw[0] === "_") return literal(" ");
  if (raw.length === 2 && raw[0] === "*") return true;
  if (/^[0#?,.]/.test(raw)) return addDigits(section, raw);

  const lower = raw.toLowerCase();
  if (lower === "general" || raw === "@") {
    const kind = raw === "@" ? "text" : "general";
    if (section.kind !== "literal") return false;
    section.kind = kind;
    tokens.push({ type: kind === "text" ? "text" : "number" });
    return true;
  }
  if (lower === "am/pm" || lower === "a/p") {
    section.hour12 = true;
    return date(lower === "am/pm" ? "AM/PM" : raw === "a/p" ? "a/p" : "A/P");
  }
  switch (lower[0]) {
    case "y":
    case "d":
    case "h":
      return date(lower[0]);
    case "a":
      return raw.length >= 3 && date("aaa");
    case "m":
      return date(raw.length <= 2 && /^\[?h/.test(lastDate(tokens)?.part ?? "") ? "n" : "m");
    case "s": {
      const before = lastDate(tokens);
      if (before?.part === "m" && before.width <= 2) before.part = "n";
      return date("s");
    }
    case "%":
      section.shift += 2;
      section.percent = true;
      return literal(raw);
    case "/":
      return section.kind !== "number" && literal(raw); // 분수
    default:
      // 따옴표 없는 로마자는 모르는 토큰이다(연호 e·g 등). 닫히지 않은 따옴표와 괄호도 여기로 온다.
      return !/[a-z"[\\_*]/i.test(raw) && literal(raw);
  }
}

function lastDate(tokens: FormatToken[]) {
  for (let i = tokens.length - 1; i >= 0; i--) {
    const token = tokens[i]!;
    if (token.type === "date") return token;
  }
  return undefined;
}

/** 자릿수 기호가 이어진 한 덩어리. 구역에 둘 이상이면(분수, 000-0000) 해석하지 않는다. */
function addDigits(section: FormatSection, raw: string): boolean {
  const { tokens } = section;
  const before = tokens.at(-1);
  if (before?.type === "date" && /^\[?s/.test(before.part) && /^\.0{1,3}$/.test(raw)) {
    section.secondDigits = raw.length - 1;
    tokens.push({ type: "date", part: ".0", width: raw.length - 1 });
    return true;
  }
  const [, commas, mantissa, sign, exponent] = /^(,*)([^e]*)(?:e([+-])(0+))?$/i.exec(raw)!;
  // 자릿수 기호가 뒤따르지 않는 점과 쉼표, 맨 앞의 쉼표는 그냥 글자다.
  if (!/[0#?]/.test(mantissa!)) {
    tokens.push({ type: "literal", text: raw });
    return exponent === undefined;
  }
  if (section.kind !== "literal") return false;
  if (commas) tokens.push({ type: "literal", text: commas });
  const [whole, decimals = "", extra] = mantissa!.split(".");
  if (extra !== undefined) return false;
  const integer = whole!.replace(/,+$/, "");
  const fraction = decimals.replace(/,+$/, "");
  section.kind = "number";
  section.shift -= 3 * (whole!.length - integer.length + decimals.length - fraction.length);
  section.number = {
    integer: integer.replaceAll(",", ""),
    fraction: fraction.replaceAll(",", ""),
    hasPoint: mantissa!.includes("."),
    comma: integer.includes(","),
    exponentDigits: exponent?.length ?? 0,
    exponentPlus: sign === "+",
  };
  tokens.push({ type: "number" });
  return true;
}
