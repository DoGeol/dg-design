import { PLAIN_STYLES, book, worksheet } from "./base";

/** 견본 4. A1 = 2026-12-24(44918), B1 = 같은 날 18:00, A2 = 1904-01-01(0). 1900 기준으로 읽으면 4년 하루 어긋난다. */
export const date1904 = book({
  before: `<workbookPr date1904="1"/>`,
  sheets: [
    [
      "날짜",
      worksheet(
        `<sheetData><row r="1"><c r="A1" s="1"><v>44918</v></c><c r="B1" s="2"><v>44918.75</v></c></row><row r="2"><c r="A2" s="1"><v>0</v></c></row></sheetData>`,
      ),
    ],
  ],
  styles: PLAIN_STYLES.replace(
    /<cellXfs.*<\/cellXfs>/,
    `<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="22" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>`,
  ),
});
