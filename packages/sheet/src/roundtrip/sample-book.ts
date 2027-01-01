import { ERROR_NAMES, KIND, writeCell } from "../model/column-store";
import { createSheet } from "../model/sheet";
import type { Workbook } from "../model/types";
import { addString } from "../model/workbook";
import { createWorkbook } from "../styles/create-workbook";
import { derive } from "../styles/derive";

export function putText(workbook: Workbook, index: number, row: number, col: number, text: string, format = 0): number {
  const id = addString(workbook, text);
  writeCell(workbook.sheets[index]!, row, col, KIND.text, id, format);
  return id;
}

export const NUMBERS = [0, -1.5, 46380.75, 0.1 + 0.2, 1 / 3, 1e21, 1.25e-7, 2 ** 53, 123456789.123456789, Number.MAX_VALUE, 5e-324];
export const TEXTS = [
  "글자",
  "",
  " 앞뒤 ",
  "줄\n바꿈\t탭",
  "CR\r\nLF\r",
  "제어\u0000\u0001\u001f\uffff",
  "_x0041_ _x005F_ _x000d_",
  `<b>&"'</b> ]]>`,
  "한글 😀 e\u0301",
  "짝 없는 \ud83d",
  "=1+1",
  "가".repeat(32_767),
];

/** 문서가 담을 수 있는 것을 한 벌 담은 새 문서. 부를 때마다 같은 것을 새로 만든다. */
export function sampleBook(): Workbook {
  const workbook = createWorkbook();
  const sheet = workbook.sheets[0]!;
  const { styles } = workbook;
  const bold = derive(styles, 0, { bold: true, color: "#FF0000", fill: "#FFFF00", horizontal: "center", vertical: "top", wrap: true })!;
  const date = derive(styles, 0, { numberFormat: { kind: "date" } })!;
  const money = derive(styles, bold, { numberFormat: { kind: "number", decimals: 3, comma: true }, italic: true, underline: true, strike: true })!;

  NUMBERS.forEach((n, r) => writeCell(sheet, r, 0, KIND.number, n, r % 2 ? money : 0));
  TEXTS.forEach((text, r) => putText(workbook, 0, r, 1, text));
  ERROR_NAMES.forEach((_, r) => writeCell(sheet, r, 2, KIND.error, r, 0));
  writeCell(sheet, 0, 3, KIND.boolean, 1, 0);
  writeCell(sheet, 1, 3, KIND.boolean, 0, bold);
  writeCell(sheet, 2, 3, KIND.number, 46380, date);
  // 평문이 같은 리치 글자와 평문
  putText(workbook, 0, 3, 3, "굵은 글자");
  workbook.richStrings.set(putText(workbook, 0, 4, 3, "굵은 글자"), `<r><rPr><b/></rPr><t xml:space="preserve">굵은 </t></r><r><t>글자</t></r>`);

  sheet.merges.push({ r1: 20, c1: 0, r2: 22, c2: 2 }, { r1: 20, c1: 3, r2: 20, c2: 30 });
  putText(workbook, 0, 20, 0, "병합", bold);
  writeCell(sheet, 22, 2, KIND.empty, 0, bold);
  sheet.rowHeight[20] = 33.75;
  sheet.rowFormat[24] = bold;
  sheet.colWidth[1] = 40.5;
  sheet.colFormat[1] = date;
  // 너비 없이 서식만 있는 열이 끝까지 이어진다
  sheet.colFormat.fill(bold, 28);

  const second = createSheet("가".repeat(31));
  Object.assign(second, { defaultRowHeight: 21, isDefaultRowHeightCustom: true, defaultColWidth: 12.5, baseColWidth: 10 });
  // 마지막 열
  writeCell(second, 1, 16_383, KIND.number, 7, 0);
  workbook.sheets.push(second, createSheet(`값 & <1> "따옴표" it's`));
  workbook.date1904 = true;
  return workbook;
}
