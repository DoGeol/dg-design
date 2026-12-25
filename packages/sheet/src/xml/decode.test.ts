import { describe, expect, it } from "vitest";
import { decodeUtf8, decodeXString, parseXml, readAttr, readNumber, readText } from "./decode";
import { TEXT, XmlError, XmlScanner } from "./scan";

const encode = (text: string) => new TextEncoder().encode(text);
const number = (text: string) => {
  const bytes = encode(`<v>${text}</v>`); // 구간 밖을 읽지 않는지도 본다
  return readNumber(bytes, 3, bytes.length - 4);
};

describe("글자", () => {
  const text = (xml: string) => parseXml(`<t>${xml}</t>`).text;

  it("엔티티와 글자 번호를 푼다", () => {
    expect(text("&lt;&gt;&amp;&quot;&apos;")).toBe(`<>&"'`);
    expect(text("&#65;&#x1F600;&#xac00;&#10;")).toBe("A😀가\n");
    expect(text("&amp;lt;")).toBe("&lt;"); // 두 번 풀지 않는다
    expect(text("<![CDATA[&lt;]]>")).toBe("&lt;");
  });

  it.each(["&nbsp;", "&", "a & b", "&amp", "&#0;", "&#x110000;", "&#x;", "&constructor;"])("모르는 엔티티를 거절한다: %s", (xml) => {
    expect(() => text(xml)).toThrow(XmlError);
  });

  it("줄 끝은 LF로 맞추고, 번호로 적은 CR은 남긴다", () => {
    expect(text("a\r\nb\rc\n&#13;<![CDATA[d\r\n]]>")).toBe("a\nb\nc\n\rd\n");
  });

  it("속성 안의 줄바꿈과 탭은 빈칸이고, 번호로 적은 것은 남긴다", () => {
    const x = new XmlScanner();
    x.push(encode(`<a n="a\r\nb\tc&#10;d&quot;" e=""/>`));
    x.next();
    expect([readAttr(x, "n"), readAttr(x, "e"), readAttr(x, "없음")]).toEqual([`a b c\nd"`, "", null]);
  });

  it("구간 첫 글자가 U+FEFF여도 버리지 않는다", () => {
    const x = new XmlScanner();
    x.push(encode("<t>\uFEFF가</t>"));
    x.next();
    expect(x.next()).toBe(TEXT);
    expect(readText(x)).toBe("\uFEFF가");
  });

  it("UTF-8이 아니면 거절한다", () => {
    expect(() => decodeUtf8(new Uint8Array([0xb0, 0xa1]))).toThrow(XmlError); // EUC-KR의 "가"
  });

  it("_xHHHH_를 한 번만 푼다", () => {
    expect(decodeXString("a_x000D_b_x000a_")).toBe("a\rb\n");
    expect(decodeXString("_x005F_x0041_")).toBe("_x0041_");
    expect(decodeXString("_xD83D__xDE00_")).toBe("😀");
    expect(decodeXString("_x41_ _X0041_ _x0041 x")).toBe("_x41_ _X0041_ _x0041 x");
  });
});

describe("readNumber", () => {
  it("Number()와 끝자리까지 같다", () => {
    const samples = ["0", "-0", "1", "-12.5", "0.1", "45678.123456789", "9007199254740991", "9007199254740993", "0.30000000000000004"];
    samples.push("1E-3", "1.5e+300", "5e-324", "1.7976931348623157E308", "123456789012345678901234567890", "0.00000000000000000000001", "+5", ".5", "5.", " 7\n");
    // 고정된 씨앗으로 만든 값: 자릿수와 크기를 흩는다
    for (let i = 1, seed = 1; i <= 5000; i++) {
      seed = (seed * 48271) % 2147483647;
      samples.push(String((seed - 2 ** 30) / 10 ** (i % 18)), (seed / 7).toFixed(i % 20));
    }
    for (const sample of samples) expect(Object.is(number(sample), Number(sample)), sample).toBe(true);
  });

  it("너무 큰 수는 Infinity다", () => {
    expect(number("1E999")).toBe(Infinity);
    expect(number("9".repeat(400))).toBe(Infinity);
  });

  it.each(["", " ", "-", ".", "1.2.3", "0x10", "1e", "Infinity", "NaN", "1 2", "1,000", "abc", "--1"])("숫자가 아니면 NaN: %j", (text) => {
    expect(number(text)).toBeNaN();
  });

  it("긴 쓰레기 글자에 멈추지 않는다", () => {
    const started = performance.now();
    expect(number(`${"1".repeat(1_000_000)}x`)).toBeNaN();
    expect(performance.now() - started).toBeLessThan(10_000);
  });
});

describe("parseXml", () => {
  const source = `\uFEFF<?xml version="1.0"?>\n<x:styleSheet xmlns:x="u" 글꼴="😀">
  <x:fonts count="9"><x:font><x:b/><x:name val="맑은 고딕 &amp; 😀"/></x:font><x:font/></x:fonts>
  <x:fills/>
</x:styleSheet>`;

  it("요소 나무를 만든다", () => {
    const root = parseXml(source);
    expect(root.name).toBe("styleSheet");
    expect([...root.attrs]).toEqual([["xmlns:x", "u"], ["글꼴", "😀"]]);
    expect(root.children.map((child) => child.name)).toEqual(["fonts", "fills"]);
    expect(root.children[0]!.children).toHaveLength(2);
    expect(root.children[0]!.children[0]!.children[1]!.attrs.get("val")).toBe("맑은 고딕 & 😀");
  });

  it("원문의 글자 자리를 준다", () => {
    const root = parseXml(source);
    const [fonts, fills] = root.children;
    const [first, second] = fonts!.children;
    expect(source.slice(first!.start, first!.end)).toBe(`<x:font><x:b/><x:name val="맑은 고딕 &amp; 😀"/></x:font>`);
    expect(source.slice(second!.start, second!.end)).toBe("<x:font/>");
    expect(source.slice(fonts!.start, fonts!.innerStart)).toBe(`<x:fonts count="9">`);
    expect(source.slice(fonts!.innerEnd, fonts!.end)).toBe("</x:fonts>");
    expect([fills!.innerStart, fills!.innerEnd]).toEqual([fills!.end, fills!.end]);
    expect(source.slice(root.end)).toBe("");
  });

  it("짝 없는 서러게이트가 있어도 자리가 밀리지 않는다", () => {
    const broken = `<a>\uD83D<b/></a>`;
    const [b] = parseXml(broken).children;
    expect(broken.slice(b!.start, b!.end)).toBe("<b/>");
  });

  it("깨진 XML은 던진다", () => {
    for (const xml of ["", "<a>", "<a/><b/>", "<!DOCTYPE a><a/>"]) expect(() => parseXml(xml)).toThrow(XmlError);
  });
});
