import { describe, expect, it } from "vitest";
import { decodeXString, parseXml } from "./decode";
import { escapeAttr, escapeText, textElement } from "./encode";

const SAMPLES = [
  "",
  "보통 글자 😀",
  ` 앞뒤 빈칸 `,
  "줄\n바꿈\t탭",
  "\n",
  "a\rb\r\nc",
  `& < > " ' ]]>`,
  "&amp; &#10;",
  "\0\x01\x08\x0B\x0C\x0E\x1F",
  "\uFFFE\uFFFF",
  "\uFEFF가",
  "짝 없는 \uD83D 서러게이트 \uDE00",
  "_x0041_ 글자 그대로",
  "_x005F_x0041_",
  "__x000D_x000D_",
  "_x00g0_ _x41_",
];

describe("encode", () => {
  it("쓰는 꼴", () => {
    expect(escapeText("a<b>&\r\x01\uFFFF_x0041_")).toBe("a&lt;b&gt;&amp;_x000D__x0001__xFFFF__x005F_x0041_");
    expect(escapeAttr(`"a"\n\t<`)).toBe("&quot;a&quot;&#10;&#9;&lt;");
    expect(textElement("a b")).toBe("<t>a b</t>");
    expect(textElement(" a")).toBe(`<t xml:space="preserve"> a</t>`);
    expect(textElement("a\n")).toBe(`<t xml:space="preserve">a\n</t>`);
  });

  it.each(SAMPLES)("읽으면 처음 글자다: %j", (sample) => {
    expect(decodeXString(parseXml(textElement(sample)).text)).toBe(sample);
    expect(decodeXString(parseXml(`<a b="${escapeAttr(sample)}"/>`).attrs.get("b")!)).toBe(sample);
  });
});
