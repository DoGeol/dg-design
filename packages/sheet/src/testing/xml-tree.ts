/** 검사기가 쓰는 엄한 XML 읽기. `src/xml`과 따로 짜서 같은 실수를 나눠 갖지 않게 한다. */
export interface XmlElement {
  /** 접두사를 뗀 이름. */
  name: string;
  ns: string;
  /** 관계 네임스페이스의 속성은 접두사가 무엇이든 `r:이름`으로 적는다. */
  attrs: Record<string, string>;
  children: XmlElement[];
  text: string;
  /** 원문의 자리. */
  start: number;
  end: number;
}

export const REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

const NAME = "[A-Za-z_][\\w.-]*(?::[A-Za-z_][\\w.-]*)?";
const OPEN = new RegExp(`<(${NAME})((?:\\s+${NAME}\\s*=\\s*(?:"[^"<]*"|'[^'<]*'))*)\\s*(/?)>`, "y");
const CLOSE = new RegExp(`</(${NAME})\\s*>`, "y");
const ATTR = new RegExp(`(${NAME})\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "g");
const ENTITIES: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };
// 짝 없는 서로게이트는 UTF-8로 쓸 수 없어 따로 볼 필요가 없다.
const BAD_CHAR = /[\0-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/;

function decode(text: string): string {
  if (!text.includes("&")) return text;
  return text.replace(/&([^;&\s]*);?/g, (whole, ref: string) => {
    const code = /^#x[0-9a-f]+$/i.test(ref) ? parseInt(ref.slice(2), 16) : /^#\d+$/.test(ref) ? Number(ref.slice(1)) : NaN;
    const char = code <= 0x10ffff ? String.fromCodePoint(code) : ENTITIES[ref];
    if (!whole.endsWith(";") || char === undefined || BAD_CHAR.test(char)) throw new Error(`XML: 잘못된 참조 ${whole}`);
    return char;
  });
}

/**
 * 어긋나면 던진다. `take`가 참을 돌려준 요소는 나무에 붙이지 않는다.
 * 10만 행 시트를 통째로 나무로 들지 않으려고 행마다 떼어 낼 때 쓴다.
 */
export function parseXml(xml: string, take?: (element: XmlElement) => boolean): XmlElement {
  if (BAD_CHAR.test(xml)) throw new Error("XML: 쓸 수 없는 글자가 있다");
  const root: XmlElement = { name: "", ns: "", attrs: {}, children: [], text: "", start: 0, end: 0 };
  const stack = [{ element: root, qname: "", scope: {} as Record<string, string> }];
  let at = 0;
  const fail = (what: string): never => {
    throw new Error(`XML: ${what} (${at}번째 글자: ${xml.slice(at, at + 40)})`);
  };
  const close = () => {
    const { element } = stack.pop()!;
    element.end = at;
    if (!take?.(element)) stack[stack.length - 1]!.element.children.push(element);
  };
  while (at < xml.length) {
    const top = stack[stack.length - 1]!;
    if (xml[at] !== "<") {
      const next = xml.indexOf("<", at);
      const text = xml.slice(at, next < 0 ? xml.length : next);
      if (text.includes("]]>") || (stack.length === 1 && text.trim())) fail("글자가 올 수 없는 자리다");
      top.element.text += decode(text);
      at += text.length;
      continue;
    }
    const special = (["<!--", "<![CDATA[", "<?"] as const).find((s) => xml.startsWith(s, at));
    if (special) {
      const tail = special === "<!--" ? "-->" : special === "<?" ? "?>" : "]]>";
      const end = xml.indexOf(tail, at + special.length);
      if (end < 0 || (/^<\?xml\s/.test(xml.slice(at, at + 6)) && at > 0)) fail("닫히지 않았거나 자리가 틀렸다");
      if (special === "<![CDATA[") top.element.text += xml.slice(at + special.length, end);
      at = end + tail.length;
      continue;
    }
    CLOSE.lastIndex = OPEN.lastIndex = at;
    const closing = CLOSE.exec(xml);
    if (closing) {
      if (closing[1] !== top.qname) fail(`<${top.qname}>과 짝이 맞지 않는다`);
      at = CLOSE.lastIndex;
      close();
      continue;
    }
    const opening = OPEN.exec(xml) ?? fail("태그가 잘못됐다");
    if (stack.length === 1 && root.children.length) fail("뿌리가 둘이다");
    const [, qname = "", source = "", selfClosed] = opening;
    const found = [...source.matchAll(ATTR)].map(([, key = "", a, b]) => [key, decode(a ?? b ?? "")] as const);
    if (new Set(found.map(([key]) => key)).size !== found.length) fail("속성이 겹친다");
    let scope = top.scope;
    for (const [key, value] of found) {
      if (key === "xmlns") scope = { ...scope, "": value };
      else if (key.startsWith("xmlns:")) scope = { ...scope, [key.slice(6)]: value };
    }
    const nsOf = (prefix: string) =>
      prefix === "xml" || prefix === "xmlns" ? prefix : (scope[prefix] ?? fail(`선언하지 않은 접두사 ${prefix}`));
    const attrs: Record<string, string> = {};
    for (const [key, value] of found) {
      const [prefix = "", local] = key.split(":");
      attrs[local && nsOf(prefix) === REL_NS ? `r:${local}` : key] = value;
    }
    const [left = "", right] = qname.split(":");
    const ns = right ? nsOf(left) : (scope[""] ?? "");
    stack.push({ element: { name: right ?? left, ns, attrs, children: [], text: "", start: at, end: 0 }, qname, scope });
    at = OPEN.lastIndex;
    if (selfClosed) close();
  }
  if (stack.length > 1) fail(`<${stack[stack.length - 1]!.qname}>이 닫히지 않았다`);
  return root.children[0] ?? fail("뿌리가 없다");
}

export const child = (element: XmlElement | undefined, name: string) => element?.children.find((c) => c.name === name);
export const childrenOf = (element: XmlElement | undefined, name: string) =>
  element?.children.filter((c) => c.name === name) ?? [];
