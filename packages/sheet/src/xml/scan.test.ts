import { describe, expect, it } from "vitest";
import { CLOSE, OPEN, TEXT, XmlError, XmlScanner } from "./scan";
import { decodeUtf8, readText } from "./decode";

const encode = (text: string) => new TextEncoder().encode(text);

/** 토큰을 글자로 적는다. `cuts`는 조각을 자르는 자리들이다. */
function tokens(bytes: Uint8Array, cuts: number[]): string[] {
  const x = new XmlScanner();
  const slice = (start: number, end: number) => decodeUtf8(x.buf.subarray(start, end));
  const out: string[] = [];
  [...cuts, bytes.length].forEach((cut, i) => {
    x.push(bytes.subarray(cuts[i - 1] ?? 0, cut));
    for (let token = x.next(); token !== 0; token = x.next()) {
      const raw = JSON.stringify(slice(x.rawStart, x.rawEnd));
      if (token === TEXT) out.push(`${x.depth} ${x.cdata ? "cdata" : "text"} ${JSON.stringify(readText(x))} ${raw}`);
      else if (token === CLOSE) out.push(`${x.depth} /${slice(x.start, x.end)} ${raw}`);
      else {
        const attrs: string[] = [];
        x.eachAttr((a, b, c, d) => attrs.push(`${slice(a, b)}=${slice(c, d)}`));
        out.push(`${x.depth} ${slice(x.start, x.end)}[${attrs.join("|")}] ${raw}`);
      }
    }
  });
  x.finish();
  return out;
}

const whole = (xml: string) => tokens(encode(xml), []);
const everyByte = (length: number, size = 1) =>
  Array.from({ length: Math.ceil(length / size) - 1 }, (_, i) => (i + 1) * size);

const SAMPLE = `\uFEFF<?xml version="1.0" encoding='UTF-8'?>\r
<!-- 머리 <x> -- > -->
<x:worksheet xmlns:x="urn:main" xmlns:r='urn:rel' xmlns="urn:기본">
  <x:row r = "1"\n\tht='15.5' >
    <x:c r="A1" t="str" 이름='a>b "인용" /'><x:v>한글 &amp; 😀&#x1F600; _x000D_</x:v></x:c>
    <c r="B1" s="3"/><c/><v ></v >
    <t xml:space="preserve"> 앞<!-- 가운데 > -> -->뒤<![CDATA[<b> & ]] ]> ]]>끝<?pi a > b? ?></t>
  </x:row>
  <legacyDrawing r:id="rId1"/>
</x:worksheet>
<!-- 끝 -->
`;

describe("XmlScanner", () => {
  it("접두사를 떼고 태그·속성·글자를 차례로 준다", () => {
    expect(whole(`<x:a xmlns:r="u" r:id="1" q='a>"b'>t<b/></x:a>`)).toEqual([
      `1 a[xmlns:r=u|id=1|q=a>"b] ${JSON.stringify(`<x:a xmlns:r="u" r:id="1" q='a>"b'>`)}`,
      `1 text "t" "t"`,
      `2 b[] "<b/>"`,
      `2 /b ""`,
      `1 /a "</x:a>"`,
    ]);
  });

  it("주석·CDATA·처리 지시문을 가린다", () => {
    const text = whole(SAMPLE)
      .filter((line) => /^3 (text|cdata) "[^\\]/.test(line))
      .map((line) => line.replace(/(" )".*$/, "$1").trim());
    expect(text).toEqual([`3 text " 앞"`, `3 text "뒤"`, `3 cdata "<b> & ]] ]> "`, `3 text "끝"`]);
  });

  it("어디서 끊어도 결과가 같다", () => {
    const bytes = encode(SAMPLE);
    const expected = whole(SAMPLE);
    expect(expected).toHaveLength(30);
    for (const size of [1, 2, 3, 5, 7, 16, 64]) expect(tokens(bytes, everyByte(bytes.length, size))).toEqual(expected);
    for (let cut = 0; cut <= bytes.length; cut++) expect(tokens(bytes, [cut])).toEqual(expected);
  });

  it("앞서 넣은 긴 조각의 찌꺼기를 읽지 않는다", () => {
    const x = new XmlScanner();
    x.push(encode(`<a><!--b--><!--b--><!--b--><!--`));
    while (x.next());
    x.push(encode(`x`)); // 버퍼 뒤에는 앞 조각의 `-->`가 남아 있다
    expect(x.next()).toBe(0);
    x.push(encode(`--></a>`));
    expect(x.next()).toBe(CLOSE);
    expect(x.is("a")).toBe(true);
    expect(x.next()).toBe(0);
    x.finish();
  });

  it("속성 이름은 전체가 같을 때만 찾는다", () => {
    const x = new XmlScanner();
    x.push(encode(`<c rr="no" xmlns:s="no" r="A1" t=""/>`));
    expect(x.next()).toBe(OPEN);
    expect(x.seekAttr("r")).toBe(true);
    expect(decodeUtf8(x.buf.subarray(x.valueStart, x.valueEnd))).toBe("A1");
    expect(x.seekAttr("t")).toBe(true);
    expect(x.valueEnd - x.valueStart).toBe(0);
    expect(x.seekAttr("s")).toBe(false);
    expect([x.is("c"), x.is("cc"), x.is("")]).toEqual([true, false, false]);
  });

  it.each([
    ["DOCTYPE", `<!DOCTYPE a [<!ENTITY b "c">]><a/>`],
    ["요소 안의 선언", `<a><!ELEMENT b></a>`],
    ["빈 문서", ``],
    ["BOM뿐인 문서", `\uFEFF`],
    ["XML이 아닌 글", `hello`],
    ["뿌리 밖의 글자", `<a/>x`],
    ["뿌리 밖의 CDATA", `<![CDATA[x]]><a/>`],
    ["뿌리 둘", `<a/><b/>`],
    ["닫지 않은 요소", `<a><b></b>`],
    ["남는 닫는 태그", `<a/></a>`],
    ["짝이 다른 닫는 태그", `<a><b></c></a>`],
    ["접두사가 다른 닫는 태그", `<x:a></y:a>`],
    ["끊긴 태그", `<a><b r="1"`],
    ["끊긴 글자", `<a>글`],
    ["끊긴 주석", `<a/><!-- `],
    ["너무 짧은 주석", `<a><!--></a>`],
    ["값 안의 <", `<a b="1<2"/>`],
    ["끊긴 CDATA", `<a><![CDATA[x]]`],
    ["따옴표 없는 값", `<a b=1/>`],
    ["값 없는 속성", `<a b/>`],
    ["닫지 않은 따옴표", `<a b="1><c d="2"/></a>`],
    ["이름 없는 태그", `<a>< b/></a>`],
    ["0 바이트", `<a>x\0y</a>`],
  ])("깨진 XML을 거절한다: %s", (_, xml) => {
    const bytes = encode(xml);
    expect(() => tokens(bytes, [])).toThrow(XmlError);
    expect(() => tokens(bytes, everyByte(bytes.length))).toThrow(XmlError);
  });

  it("UTF-16 문서를 거절한다", () => {
    const utf16 = new Uint8Array([0xff, 0xfe, ...[..."<a/>"].flatMap((c) => [c.charCodeAt(0), 0])]);
    expect(() => tokens(utf16, [])).toThrow(XmlError);
  });

  it("256겹까지 받는다", () => {
    const nested = (depth: number) => "<a>".repeat(depth) + "</a>".repeat(depth);
    expect(whole(nested(256))).toHaveLength(512);
    expect(() => whole(nested(257))).toThrow(XmlError);
  });

  it("끝나지 않는 토큰을 1MB에서 끊는다. 조각 크기와 무관하다", () => {
    const text = (length: number) => encode(`<a>${"x".repeat(length)}</a>`);
    const fits = text(1 << 20);
    const over = text((1 << 20) + 1);
    expect(tokens(fits, everyByte(fits.length, 65536))).toHaveLength(3);
    expect(tokens(fits, [])).toHaveLength(3);
    expect(() => tokens(over, [])).toThrow(XmlError);
    expect(() => tokens(over, everyByte(over.length, 65536))).toThrow(XmlError);
  });
});
