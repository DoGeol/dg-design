import { MAIN, XML, book, worksheet } from "./base";

const items = [
  /* 0 */ `<si><t>합계</t></si>`,
  /* 1 평문은 0과 같지만 앞 글자만 굵다. 합치면 안 된다. */ `<si><r><rPr><b/><sz val="11"/><color rgb="FFFF0000"/><rFont val="Calibri"/><family val="2"/></rPr><t>합</t></r><r><t>계</t></r></si>`,
  /* 2 화면 글자는 "東京"뿐이다. */ `<si><t>東京</t><rPh sb="0" eb="2"><t>トウキョウ</t></rPh><phoneticPr fontId="0"/></si>`,
  /* 3 */ `<si><t xml:space="preserve">  앞뒤 공백 </t></si>`,
  /* 4 CR 하나와 줄바꿈 */ `<si><t>줄1_x000D_\n줄2</t></si>`,
  /* 5 글자 그대로의 "_x000D_" */ `<si><t>_x005F_x000D_</t></si>`,
  /* 6 빈 글자 */ `<si/>`,
  /* 7 `<b>&"한😀` */ `<si><t>&lt;b&gt;&amp;&quot;&#54620;&#x1F600;</t></si>`,
  /* 8 */ `<si><r><t xml:space="preserve">두 </t></r><r><rPr><i/></rPr><t>조각</t></r></si>`,
];

/** 견본 3. A1:A9가 공유 문자열 0~8이고, B1은 inlineStr, B2는 리치 inlineStr("안쪽 글자"), B3은 `t="str"`다. */
export const text = book({
  sheets: [
    [
      "글자",
      worksheet(
        `<sheetData>${items
          .map((_, i) => {
            const inline = [
              `<c r="B1" t="inlineStr"><is><t xml:space="preserve"> 안쪽</t></is></c>`,
              `<c r="B2" t="inlineStr"><is><r><rPr><b/></rPr><t xml:space="preserve">안쪽 </t></r><r><t>글자</t></r></is></c>`,
              `<c r="B3" t="str"><v>계산된 글자</v></c>`,
            ];
            return `<row r="${i + 1}"><c r="A${i + 1}" t="s"><v>${i}</v></c>${inline[i] ?? ""}</row>`;
          })
          .join("")}</sheetData>`,
      ),
    ],
  ],
  strings: `${XML}<sst ${MAIN} count="9" uniqueCount="9">${items.join("")}</sst>`,
});
