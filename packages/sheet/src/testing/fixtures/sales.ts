import { PLAIN_STYLES, book, worksheet } from "./base";

/** 서식 번호: 1 날짜, 2 쉼표 숫자, 3 굵은 글자에 노란 채움과 가운데 정렬. */
const XF = `borderId="0" xfId="0"`;
const STYLES = PLAIN_STYLES.replace("</font></fonts>", `</font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>`)
  .replace("</fill></fills>", `</fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFFF00"/></patternFill></fill></fills>`)
  .replace(`<fonts count="1">`, `<fonts count="2">`)
  .replace(`<fills count="2">`, `<fills count="3">`)
  .replace(`<cellXfs count="1">`, `<cellXfs count="4">`)
  .replace(
    "</cellXfs>",
    `<xf numFmtId="14" fontId="0" fillId="0" ${XF}/><xf numFmtId="3" fontId="0" fillId="0" ${XF}/><xf numFmtId="0" fontId="1" fillId="2" ${XF}><alignment horizontal="center"/></xf></cellXfs>`,
  );

const text = (ref: string, value: string, s = 0) => `<c r="${ref}" s="${s}" t="inlineStr"><is><t>${value}</t></is></c>`;

/**
 * `판매`: A1:C1 병합 제목, 2행 머리말, 3~5행 자료(C4는 빈칸), E3은 17자리 소수, E4는 참. B열 너비 20자, 2행 30pt.
 * `메모`: A1 글자 하나.
 */
export const sales = book({
  styles: STYLES,
  sheets: [
    [
      "판매",
      worksheet(
        `<cols><col min="2" max="2" width="20" customWidth="1"/></cols><sheetData><row r="1">${text("A1", "판매 기록", 3)}</row><row r="2" ht="30" customHeight="1">${text("A2", "품목")}${text("B2", "금액")}${text("C2", "날짜")}</row><row r="3">${text("A3", "사과", 3)}<c r="B3" s="2"><v>12500</v></c><c r="C3" s="1"><v>46380</v></c><c r="E3"><v>0.30000000000000004</v></c></row><row r="4">${text("A4", "배")}<c r="B4" s="2"><v>830</v></c><c r="C4" s="1"/><c r="E4" t="b"><v>1</v></c></row><row r="5">${text("A5", "감")}<c r="B5" s="2"><v>-40</v></c><c r="C5" s="1"><v>46382.5</v></c></row></sheetData><mergeCells count="1"><mergeCell ref="A1:C1"/></mergeCells>`,
      ),
    ],
    ["메모", worksheet(`<sheetData><row r="1">${text("A1", "참고")}</row></sheetData>`)],
  ],
});
