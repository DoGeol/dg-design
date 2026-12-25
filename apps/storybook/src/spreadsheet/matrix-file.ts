// 테두리와 글꼴을 넣는 공개 명령이 없어 파일로 만든다. 시험용 XML 껍데기와 zip 쓰기를 패키지에서 빌린다. 앱은 이 경로를 쓰지 않는다.
import { MAIN, XML, book, worksheet } from "../../../../packages/sheet/src/testing/fixtures/base";
import { THEME_XML } from "../../../../packages/sheet/src/testing/fixtures/theme";
import { createPace } from "../../../../packages/sheet/src/zip/pace";
import { writeZip } from "../../../../packages/sheet/src/zip/zip-write";

const line = (style: string, color = `auto="1"`) => `style="${style}"><color ${color}/>`;

const FONTS = [
  // Excel은 기본 글꼴에도 테마의 검정을 적는다.
  `<sz val="11"/><color theme="1"/><name val="Arial"/>`,
  `<b/><sz val="14"/><color rgb="FFFFFFFF"/><name val="Arial"/>`,
  `<b/><sz val="11"/><color rgb="FF1F3864"/><name val="Arial"/>`,
  `<i/><sz val="11"/><name val="Arial"/>`,
  `<u/><strike/><sz val="11"/><name val="Arial"/>`,
  `<b/><sz val="11"/><color rgb="FF9C0006"/><name val="Arial"/>`,
];
const FILLS = ["FF1F3864", "FFD9E2F3", "FFFFC7CE"];
const BORDERS = [
  `<left/><right/><top/><bottom/><diagonal/>`,
  `<left/><right/><top/><bottom ${line("medium")}</bottom><diagonal/>`,
  `<left/><right/><top ${line("double")}</top><bottom/><diagonal/>`,
  `<left ${line("thin")}</left><right ${line("thin")}</right><top ${line("thin")}</top><bottom ${line("dashed", `rgb="FFC00000"`)}</bottom><diagonal/>`,
];
/** `[글꼴, 채움, 테두리, 숫자 형식, 정렬]`. 차례가 칸의 `s` 번호다. 채움 2부터가 `FILLS`다. */
const FORMATS: [font: number, fill: number, border: number, numFmt: number, alignment?: string][] = [
  [0, 0, 0, 0],
  [1, 2, 0, 0, `horizontal="center" vertical="center"`],
  [2, 3, 1, 0, `horizontal="center"`],
  [0, 0, 0, 3],
  [0, 0, 0, 4],
  [0, 0, 0, 10],
  [0, 0, 0, 14],
  [3, 0, 0, 0, `vertical="center"`],
  [4, 0, 0, 0],
  [0, 3, 3, 0, `vertical="top" wrapText="1"`],
  [5, 4, 2, 3],
  [2, 3, 2, 0],
];

const styles = `${XML}<styleSheet ${MAIN}><fonts count="${FONTS.length}">${FONTS.map((font) => `<font>${font}</font>`).join("")}</fonts><fills count="${FILLS.length + 2}"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${FILLS.map((rgb) => `<fill><patternFill patternType="solid"><fgColor rgb="${rgb}"/></patternFill></fill>`).join("")}</fills><borders count="${BORDERS.length}">${BORDERS.map((border) => `<border>${border}</border>`).join("")}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${FORMATS.length}">${FORMATS.map(([font, fill, border, numFmt, alignment]) => `<xf numFmtId="${numFmt}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0">${alignment ? `<alignment ${alignment}/>` : ""}</xf>`).join("")}</cellXfs></styleSheet>`;

type Cell = [ref: string, format: number, value?: string | number | boolean];

const cellXml = ([ref, s, value]: Cell) => {
  if (value === undefined) return `<c r="${ref}" s="${s}"/>`;
  if (typeof value === "number") return `<c r="${ref}" s="${s}"><v>${value}</v></c>`;
  if (typeof value === "boolean") return `<c r="${ref}" s="${s}" t="b"><v>${Number(value)}</v></c>`;
  return `<c r="${ref}" s="${s}" t="inlineStr"><is><t>${value}</t></is></c>`;
};

const ROWS: [height: number, cells: Cell[]][] = [
  [24, [["A1", 1, "분기 매출"], ["B1", 1], ["C1", 1], ["D1", 1], ["E1", 1]]],
  [18, [["A2", 2, "지역"], ["B2", 2, "수량"], ["C2", 2, "단가"], ["D2", 2, "할인율"], ["E2", 2, "날짜"]]],
  [18, [["A3", 7, "서울"], ["B3", 3, 12500], ["C3", 4, 1980.5], ["D3", 5, 0.125], ["E3", 6, 46380]]],
  [18, [["B4", 3, 830], ["C4", 4, 12.3], ["D4", 5, 0.05], ["E4", 6, 46381.5]]],
  [18, [["A5", 8, "취소"], ["B5", 3, -40], ["C5", 4, 7], ["D5", 0, true], ["E5", 0, 0.1]]],
  [36, [["A6", 9, "줄을 바꾸는 긴 글자"], ["B6", 3, 0], ["C6", 4, 3]]],
  [18, [["A7", 11, "합계"], ["B7", 10, 13290], ["C7", 11], ["D7", 11], ["E7", 11]]],
];

const sheet = worksheet(
  `<sheetFormatPr defaultRowHeight="18"/><cols><col min="1" max="1" width="13" customWidth="1"/><col min="2" max="5" width="11" customWidth="1"/></cols><sheetData>${ROWS.map(([height, cells], i) => `<row r="${i + 1}" ht="${height}" customHeight="1">${cells.map(cellXml).join("")}</row>`).join("")}</sheetData><mergeCells count="2"><mergeCell ref="A1:E1"/><mergeCell ref="A3:A4"/></mergeCells>`,
);

/** 병합, 서식, 숫자 형식, 테두리를 한 벌 담은 작은 xlsx. */
export async function matrixFile(): Promise<Blob> {
  const pace = createPace();
  const parts = Object.entries(book({ sheets: [["매출", sheet]], styles, theme: THEME_XML.replace("101010", "000000") })) as [string, string][];
  const zip = await writeZip(
    parts.map(([name, xml]) => ({ name, pieces: [xml] })),
    pace,
  );
  pace.close();
  if (!zip.ok) throw new Error(zip.code);
  return zip.blob;
}
