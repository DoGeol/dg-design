import { CLOSE, OPEN, TEXT, XmlError, XmlScanner } from "./scan";

// fatal: UTF-8이 아닌 파일을 깨진 글자로 읽어 그대로 저장하는 일을 막는다.
// ignoreBOM: 글자 구간마다 부르므로, 칸의 첫 글자인 U+FEFF를 BOM으로 알고 버리면 안 된다.
const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

/** 바이트 → 글자. BOM은 U+FEFF로 남는다(원문을 그대로 되쓸 수 있게). */
export function decodeUtf8(bytes: Uint8Array): string {
  try {
    return utf8.decode(bytes);
  } catch {
    throw new XmlError("Invalid UTF-8");
  }
}

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function unescape(text: string): string {
  if (!text.includes("&")) return text;
  return text.replace(/&([^&;]*);?/g, (all, body: string) => {
    if (all.endsWith(";")) {
      const number = /^#(?:x([0-9a-f]+)|([0-9]+))$/i.exec(body);
      const code = number ? parseInt(number[1] ?? number[2]!, number[1] ? 16 : 10) : 0;
      if (code > 0 && code <= 0x10ffff) return String.fromCodePoint(code);
      if (Object.hasOwn(NAMED, body)) return NAMED[body]!;
    }
    throw new XmlError("Unknown XML entity");
  });
}

/** TEXT 토큰의 글자. 줄 끝은 XML 규칙대로 LF로 맞춘다. */
export function readText(x: XmlScanner): string {
  const raw = decodeUtf8(x.buf.subarray(x.start, x.end));
  const text = raw.includes("\r") ? raw.replace(/\r\n?/g, "\n") : raw;
  return x.cdata ? text : unescape(text);
}

function attrText(b: Uint8Array, start: number, end: number): string {
  // 그대로 적힌 줄바꿈과 탭은 XML 규칙으로 빈칸이다. `&#10;`은 줄바꿈으로 남는다
  return unescape(decodeUtf8(b.subarray(start, end)).replace(/\r\n|[\t\n\r]/g, " "));
}

/** OPEN의 속성 값. 없으면 null */
export function readAttr(x: XmlScanner, name: string): string | null {
  return x.seekAttr(name) ? attrText(x.buf, x.valueStart, x.valueEnd) : null;
}

/** 엑셀 글자(`<t>`, `t="str"`의 `<v>`, 시트 이름 따위)의 `_xHHHH_`를 푼다. 나뉜 글자를 이어 붙인 뒤에 부른다. */
export function decodeXString(text: string): string {
  if (!text.includes("_x")) return text;
  return text.replace(/_x([0-9A-Fa-f]{4})_/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));
}

const POW10 = Array.from({ length: 23 }, (_, i) => 10 ** i);

/** 바이트 구간의 숫자. 숫자 글자가 아니면 NaN. 너무 큰 수는 Infinity다. */
export function readNumber(b: Uint8Array, start: number, end: number): number {
  const negative = b[start] === 45;
  let i = negative ? start + 1 : start;
  let digits = 0;
  let mantissa = 0;
  let point = -1;
  for (; i < end; i++) {
    const c = b[i]!;
    if (c >= 48 && c <= 57) {
      mantissa = mantissa * 10 + (c - 48);
      digits++;
    } else if (c === 46 && point < 0) point = digits;
    else break;
  }
  const decimals = point < 0 ? 0 : digits - point;
  // 2^53 이하의 정수를 10^22 이하로 나누면 한 번만 반올림되어 Number()와 같다. 넘으면 Number()에 맡긴다.
  if (i === end && digits > 0 && mantissa <= Number.MAX_SAFE_INTEGER && decimals < POW10.length) {
    const value = decimals === 0 ? mantissa : mantissa / POW10[decimals]!;
    return negative ? -value : value;
  }
  // Number()는 빈 글자를 0으로, "0x10"을 16으로 읽는다
  const text = decodeUtf8(b.subarray(start, end));
  return /^\s*[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?\s*$/.test(text) ? Number(text) : NaN;
}

export interface XmlElement {
  /** 접두사를 뗀 이름 */
  name: string;
  /** 접두사를 뗀 이름 → 값. `xmlns:r`만 그대로다 */
  attrs: ReadonlyMap<string, string>;
  children: XmlElement[];
  /** 바로 안쪽의 글자 */
  text: string;
  /** 원문에서의 자리: `source.slice(start, end)`가 요소, `slice(innerStart, innerEnd)`가 안쪽. `<a/>`는 안쪽이 빈 채 end에 있다 */
  start: number;
  innerStart: number;
  innerEnd: number;
  end: number;
}

// 요소마다 빈 Map을 만들면 메모리가 두 배로 든다.
const NO_ATTRS: ReadonlyMap<string, string> = new Map();

/** 작은 XML(관계·workbook·styles)을 통째로 읽는다. 뿌리 요소를 준다. */
export function parseXml(source: string): XmlElement {
  const x = new XmlScanner();
  const bytes = new TextEncoder().encode(source);
  x.push(bytes);

  // 바이트 자리 → 글자 자리. 토큰은 앞에서 뒤로만 오므로 이어서 센다
  let byte = 0;
  let char = 0;
  const charAt = (to: number) => {
    for (; byte < to; byte++) {
      const c = bytes[byte]!;
      if ((c & 0xc0) !== 0x80) char += c >= 0xf0 ? 2 : 1;
    }
    return char;
  };

  const open: XmlElement[] = [];
  let root: XmlElement | undefined;
  for (let token = x.next(); token !== 0; token = x.next()) {
    const parent = open.at(-1);
    if (token === TEXT) parent!.text += readText(x);
    else if (token === OPEN) {
      const start = charAt(x.rawStart);
      const inner = charAt(x.rawEnd);
      let attrs: Map<string, string> | undefined;
      x.eachAttr((nameStart, nameEnd, valueStart, valueEnd) => {
        attrs ??= new Map();
        attrs.set(decodeUtf8(x.buf.subarray(nameStart, nameEnd)), attrText(x.buf, valueStart, valueEnd));
      });
      const name = decodeUtf8(x.buf.subarray(x.start, x.end));
      const element: XmlElement = { name, attrs: attrs ?? NO_ATTRS, children: [], text: "", start, innerStart: inner, innerEnd: inner, end: inner };
      parent?.children.push(element);
      root ??= element;
      open.push(element);
    } else if (token === CLOSE) {
      const element = open.pop()!;
      element.innerEnd = charAt(x.rawStart);
      element.end = charAt(x.rawEnd);
    }
  }
  x.finish();
  return root!;
}
