import { MAIN, SML, XML, book, contentTypes, relationships, worksheet } from "./base";

/**
 * 견본 2. 수식 6종: B1 보통(6) · B2 `str`("합계") · B3 `b`(참) · B4 `e`(#DIV/0!) · B5:B6 공유(2, 4) · B7 저장된 값 없음.
 * 수식 칸은 7개고 그 가운데 1개에 값이 없다.
 */
const base = book({
  sheets: [
    [
      "수식",
      worksheet(
        `<sheetData><row r="1"><c r="A1"><v>1</v></c><c r="B1"><f>SUM(A1:A3)</f><v>6</v></c></row><row r="2"><c r="A2"><v>2</v></c><c r="B2" t="str"><f>"합"&amp;"계"</f><v>합계</v></c></row><row r="3"><c r="A3"><v>3</v></c><c r="B3" t="b"><f>A1&lt;A2</f><v>1</v></c></row><row r="4"><c r="B4" t="e"><f>A1/0</f><v>#DIV/0!</v></c></row><row r="5"><c r="B5"><f t="shared" ref="B5:B6" si="0">A1*2</f><v>2</v></c></row><row r="6"><c r="B6"><f t="shared" si="0"/><v>4</v></c></row><row r="7"><c r="B7"><f>A3+1</f></c></row></sheetData>`,
      ),
    ],
  ],
});

export const formulas = {
  ...base,
  "[Content_Types].xml": contentTypes([
    ["xl/workbook.xml", `${SML}.sheet.main+xml`],
    ["xl/worksheets/sheet1.xml", `${SML}.worksheet+xml`],
    ["xl/styles.xml", `${SML}.styles+xml`],
    ["xl/calcChain.xml", `${SML}.calcChain+xml`],
  ]),
  "xl/_rels/workbook.xml.rels": relationships([
    ["worksheet", "worksheets/sheet1.xml"],
    ["styles", "styles.xml"],
    ["calcChain", "calcChain.xml"],
  ]),
  "xl/calcChain.xml": `${XML}<calcChain ${MAIN}><c r="B1" i="1"/><c r="B2"/><c r="B3"/><c r="B4"/><c r="B5"/><c r="B6"/><c r="B7"/></calcChain>`,
};
