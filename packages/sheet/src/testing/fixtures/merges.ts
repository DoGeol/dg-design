import { PLAIN_STYLES, book, worksheet } from "./base";

/** 견본 6. A1:C2, D1:D3(위와 맞닿음), B5:C5. 덮인 칸은 값이 없고 테두리 서식(1)만 있다. */
export const merges = book({
  sheets: [
    [
      "병합",
      worksheet(
        `<sheetData><row r="1"><c r="A1" s="1"><v>1</v></c><c r="B1" s="1"/><c r="C1" s="1"/><c r="D1" s="1"><v>4</v></c></row><row r="2"><c r="A2" s="1"/><c r="B2" s="1"/><c r="C2" s="1"/><c r="D2" s="1"/></row><row r="3"><c r="A3"><v>3</v></c><c r="D3" s="1"/></row><row r="5"><c r="B5" t="b"><v>1</v></c></row></sheetData><mergeCells count="3"><mergeCell ref="A1:C2"/><mergeCell ref="D1:D3"/><mergeCell ref="B5:C5"/></mergeCells>`,
      ),
    ],
  ],
  styles: PLAIN_STYLES.replace(`<borders count="1">`, `<borders count="2">`)
    .replace(
      `</borders>`,
      `<border><left style="thin"><color auto="1"/></left><right style="thin"><color auto="1"/></right><top style="thin"><color auto="1"/></top><bottom style="thin"><color auto="1"/></bottom><diagonal/></border></borders>`,
    )
    .replace(
      /<cellXfs.*<\/cellXfs>/,
      `<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/></cellXfs>`,
    ),
});
