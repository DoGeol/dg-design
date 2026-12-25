import { PLAIN_STYLES, book, worksheet } from "./base";

/**
 * 견본 5. 서식 1은 굵게다.
 * - 첫 시트: A:C 너비 12.5, D는 숨김(너비 0), E는 숨김이 아닌 너비 0, F:G는 접힌 그룹, H부터 끝까지 서식 1.
 *   2행은 높이 33.75와 행 서식 1, 3행은 숨김, 4·5행은 접힌 그룹, 7행은 칸 없이 높이만 있다.
 * - 둘째 시트: `zeroHeight`라서 적히지 않은 행이 모두 숨는다. 기본 높이 21, 기본 너비 20.
 */
export const colsRows = book({
  sheets: [
    [
      "줄",
      worksheet(
        `<sheetFormatPr baseColWidth="10" defaultRowHeight="15" outlineLevelRow="1" outlineLevelCol="1"/><cols><col min="1" max="3" width="12.5" customWidth="1"/><col min="4" max="4" width="0" hidden="1" customWidth="1"/><col min="5" max="5" width="0" customWidth="1"/><col min="6" max="7" width="9.140625" hidden="1" outlineLevel="1"/><col min="8" max="16384" width="9.140625" style="1" collapsed="1"/></cols><sheetData><row r="1"><c r="A1"><v>1</v></c><c r="D1"><v>4</v></c><c r="H1" s="1"><v>8</v></c></row><row r="2" s="1" customFormat="1" ht="33.75" customHeight="1"><c r="A2" s="1"><v>2</v></c><c r="B2"><v>3</v></c></row><row r="3" hidden="1"><c r="A3"><v>3</v></c></row><row r="4" hidden="1" outlineLevel="1"><c r="A4"><v>4</v></c></row><row r="5" hidden="1" outlineLevel="1"><c r="A5"><v>5</v></c></row><row r="6" collapsed="1"><c r="A6"><v>6</v></c></row><row r="7" ht="50" customHeight="1"/></sheetData>`,
      ),
    ],
    [
      "숨긴 기본 행",
      worksheet(
        `<sheetFormatPr defaultColWidth="20" defaultRowHeight="21" customHeight="1" zeroHeight="1"/><sheetData><row r="1"><c r="A1"><v>1</v></c></row><row r="4"><c r="A4"><v>4</v></c></row></sheetData>`,
      ),
    ],
  ],
  styles: PLAIN_STYLES.replace(
    `<fonts count="1">`,
    `<fonts count="2">`,
  )
    .replace(`</fonts>`, `<font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font></fonts>`)
    .replace(
      /<cellXfs.*<\/cellXfs>/,
      `<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>`,
    ),
});
