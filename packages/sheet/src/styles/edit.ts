import { parseXml } from "../xml/decode";

// 속성 값 안의 `>`는 태그의 끝이 아니다.
const OPEN_TAG = /^<(?:[^"'>]|"[^"]*"|'[^']*')*>/;

/** 요소 원문의 속성 하나를 바꾸거나 더한다. 나머지는 글자 그대로다. */
export function withAttr(xml: string, name: string, value: string | number): string {
  const tag = OPEN_TAG.exec(xml)![0];
  const old = new RegExp(`(\\s${name}\\s*=\\s*)(?:"[^"]*"|'[^']*')`);
  const next = old.test(tag)
    ? tag.replace(old, `$1"${value}"`)
    : tag.replace(/\s*(\/?>)$/, ` ${name}="${value}"$1`);
  return next + xml.slice(tag.length);
}

/** 요소 원문의 끝에 자식을 붙인다. `<a/>`는 `<a>…</a>`로 연다. */
export function append(xml: string, children: string): string {
  if (xml.endsWith("/>")) return `${xml.slice(0, -2).trimEnd()}>${children}</${/^<([^\s/>]+)/.exec(xml)![1]}>`;
  const end = xml.lastIndexOf("</");
  return xml.slice(0, end) + children + xml.slice(end);
}

/** 이름이 `name`인 자식을 `child`로 바꾼다. 빈 글자면 지운다. 없던 자식은 `order`의 차례에 맞춰 넣는다. */
export function withChild(xml: string, name: string, child: string, order: readonly string[]): string {
  const { children } = parseXml(xml);
  const old = children.find((item) => item.name === name);
  if (old) return xml.slice(0, old.start) + child + xml.slice(old.end);
  if (!child) return xml;
  const next = children.find((item) => order.indexOf(item.name) > order.indexOf(name));
  return next ? xml.slice(0, next.start) + child + xml.slice(next.start) : append(xml, child);
}
