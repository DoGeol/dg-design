import { expect, it } from "vitest";
import { type IssueCode, checkPackage } from "./check-package";
import { READABLE, REJECTED } from "./fixtures";
import { MAIN, XML, book, worksheet } from "./fixtures/base";
import { type Parts, zipFixture } from "./zip-fixture";

const codes = (parts: Parts, sourceStyles?: string) => [
  ...new Set(checkPackage(zipFixture(parts), { sourceStyles }).map(({ code }) => code)),
];

const SHEET = "xl/worksheets/sheet1.xml";
const STYLES = "xl/styles.xml";
const STRINGS = "xl/sharedStrings.xml";
const WORKBOOK = "xl/workbook.xml";
const RELS = "xl/_rels/workbook.xml.rels";
const TYPES = "[Content_Types].xml";

/** 우리 쓰기가 내야 할 꼴의 본보기. */
const good = book({
  sheets: [
    [
      "하나",
      worksheet(
        `<dimension ref="A1:D4"/><sheetViews><sheetView tabSelected="1" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols><col min="1" max="2" width="12.5" customWidth="1"/><col min="5" max="9" width="9" style="1"/></cols><sheetData><row r="1" ht="20" customHeight="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" s="1"><v>-1.5E-7</v></c></row><row r="3" s="1" customFormat="1"><c r="A3" t="b"><v>1</v></c><c r="B3" t="e"><v>#N/A</v></c><c r="D3" s="1"/></row><row r="4"><c r="A4" t="s"><v>0</v></c></row></sheetData><mergeCells count="2"><mergeCell ref="A1:A2"/><mergeCell ref="B1:B2"/></mergeCells>`,
      ),
    ],
    ["둘", worksheet("<sheetData/>")],
  ],
  styles: String(READABLE.colsRows[STYLES]),
  strings: `${XML}<sst ${MAIN} count="3" uniqueCount="2"><si><t>글자</t></si><si><t xml:space="preserve"> 공백</t></si></sst>`,
});

it("바르게 쓴 파일에는 문제가 없다", () => {
  expect(checkPackage(zipFixture(good), { sourceStyles: String(good[STYLES]) })).toEqual([]);
});

const mutations: [name: string, code: IssueCode, part: string, from: string | RegExp, to: string][] = [
  ["XML에 못 쓰는 글자", "xml", STRINGS, "글자", "글\x01자"],
  ["못 쓰는 글자의 참조", "xml", STRINGS, "글자", "&#11;"],
  ["이스케이프하지 않은 &", "xml", STRINGS, "글자", "A&B"],
  ["짝이 안 맞는 태그", "xml", SHEET, "</sheetData>", ""],
  ["선언하지 않은 접두사", "xml", SHEET, "<c r=", "<x:c r="],
  ["겹친 속성", "xml", SHEET, `<c r="A1"`, `<c r="A1" r="A1"`],
  ["틀린 네임스페이스", "xml", SHEET, "spreadsheetml/2006/main", "spreadsheetml/2007/main"],
  ["내용 종류 누락", "content-type", TYPES, /<Override PartName="\/xl\/styles.xml"[^>]*>/, ""],
  ["없는 부분을 가리키는 Override", "content-type", TYPES, "</Types>", `<Override PartName="/xl/calcChain.xml" ContentType="a/b"/></Types>`],
  ["매크로 통합 문서의 내용 종류", "content-type", TYPES, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml", "application/vnd.ms-excel.sheet.macroEnabled.main+xml"],
  ["관계 대상 없음", "relationship", RELS, "styles.xml", "style.xml"],
  ["관계 Id 겹침", "relationship", RELS, `Id="rId4"`, `Id="rId3"`],
  ["시트의 관계 없음", "relationship", WORKBOOK, `r:id="rId2"`, `r:id="rId9"`],
  ["시트 이름 겹침", "sheet-name", WORKBOOK, `name="둘"`, `name="하나"`],
  ["시트 이름의 금지 글자", "sheet-name", WORKBOOK, `name="둘"`, `name="a/b"`],
  ["긴 시트 이름", "sheet-name", WORKBOOK, `name="둘"`, `name="${"가".repeat(32)}"`],
  ["sheetId 겹침", "sheet-id", WORKBOOK, `sheetId="2"`, `sheetId="1"`],
  ["숨긴 시트", "not-allowed", WORKBOOK, `sheetId="2"`, `sheetId="2" state="hidden"`],
  ["저장한 폴더 경로", "not-allowed", WORKBOOK, "<sheets>", `<absPath url="C:\\"/><sheets>`],
  ["tabSelected 없음", "tab-selected", SHEET, ` tabSelected="1"`, ""],
  ["tabSelected 두 장", "tab-selected", "xl/worksheets/sheet2.xml", "<sheetData/>", `<sheetViews><sheetView tabSelected="1" workbookViewId="0"/></sheetViews><sheetData/>`],
  ["요소 순서", "order", SHEET, /(<sheetData>.*<\/sheetData>)(<mergeCells.*<\/mergeCells>)/, "$2$1"],
  ["모르는 요소", "not-allowed", SHEET, "</worksheet>", "<drawing/></worksheet>"],
  ["틀 고정", "not-allowed", SHEET, `workbookViewId="0"/>`, `workbookViewId="0"><pane ySplit="1"/></sheetView>`],
  ["행 번호 겹침", "row", SHEET, `<row r="3"`, `<row r="1"`],
  ["행 번호 한계", "row", SHEET, `<row r="4"`, `<row r="1048577"`],
  ["customFormat 없는 행 서식", "row", SHEET, ` customFormat="1"`, ""],
  ["숨긴 행", "not-allowed", SHEET, `<row r="4"`, `<row r="4" hidden="1"`],
  ["열 순서", "cell", SHEET, `r="B1"`, `r="D1"`],
  ["다른 행의 칸", "cell", SHEET, `r="A4"`, `r="A3"`],
  ["열 한계", "cell", SHEET, `r="D3"`, `r="XFE3"`],
  ["dimension 밖의 칸", "cell", SHEET, `ref="A1:D4"`, `ref="A1:C4"`],
  ["참·거짓 값", "cell", SHEET, `t="b"><v>1`, `t="b"><v>true`],
  ["오류 값", "cell", SHEET, "#N/A", "#NA"],
  ["모르는 칸 종류", "cell", SHEET, `t="b"`, `t="x"`],
  ["숫자가 아닌 숫자", "number", SHEET, "-1.5E-7", "NaN"],
  ["유한하지 않은 숫자", "number", SHEET, "-1.5E-7", "1E999"],
  ["수식", "formula", SHEET, "<v>-1.5E-7", "<f>1+1</f><v>-1.5E-7"],
  ["칸 서식 번호", "style-index", SHEET, `r="C1" s="1"`, `r="C1" s="2"`],
  ["행 서식 번호", "style-index", SHEET, `<row r="3" s="1"`, `<row r="3" s="2"`],
  ["열 서식 번호", "style-index", SHEET, `style="1"`, `style="2"`],
  ["문자열 번호", "string-index", SHEET, `t="s"><v>1`, `t="s"><v>2`],
  ["undefined인 문자열 번호", "string-index", SHEET, `t="s"><v>1`, `t="s"><v>undefined`],
  ["열 범위 겹침", "col", SHEET, `min="5"`, `min="2"`],
  ["열 범위 한계", "col", SHEET, `max="9"`, `max="16385"`],
  ["열 너비", "col", SHEET, `width="12.5"`, `width="NaN"`],
  ["병합 겹침", "merge", SHEET, `ref="B1:B2"`, `ref="A2:B2"`],
  ["뒤집힌 병합", "merge", SHEET, `ref="B1:B2"`, `ref="B2:B1"`],
  ["한 칸짜리 병합", "merge", SHEET, `ref="B1:B2"`, `ref="B1"`],
  ["병합 count", "merge", SHEET, `<mergeCells count="2"`, `<mergeCells count="3"`],
  ["서식 count", "styles", STYLES, `<cellXfs count="2"`, `<cellXfs count="5"`],
  ["서식 묶음 순서", "order", STYLES, /(<fonts.*<\/fonts>)(<fills.*<\/fills>)/, "$2$1"],
  ["글꼴 번호", "styles", STYLES, `fontId="1"`, `fontId="7"`],
  ["정의 없는 표시 형식", "styles", STYLES, `numFmtId="0" fontId="1"`, `numFmtId="170" fontId="1"`],
  ["예약된 채움", "styles", STYLES, "gray125", "solid"],
  ["글자의 count", "shared-strings", STRINGS, `count="3"`, `count="9"`],
  ["글자의 uniqueCount", "shared-strings", STRINGS, `uniqueCount="2"`, `uniqueCount="3"`],
  ["지운 줄의 글자가 남음", "shared-strings", STRINGS, "</sst>", "<si><t>남은 글자</t></si></sst>"],
  ["xml:space 빠짐", "shared-strings", STRINGS, ` xml:space="preserve"`, ""],
  ["날것의 CR", "shared-strings", STRINGS, "글자", "글\r자"],
  ["32,768자", "shared-strings", STRINGS, "글자", "가".repeat(32768)],
];

it.each(mutations)("망가뜨린 꾸러미를 잡는다: %s", (_, code, part, from, to) => {
  const before = String(good[part]);
  const after = before.replace(from, to);
  expect(after).not.toBe(before);
  expect(codes({ ...good, [part]: after })).toContain(code);
});

it("쓰지 않기로 한 부분, 가리키는 데가 없는 부분을 잡는다", () => {
  const found = codes({ ...good, "docProps/core.xml": `${XML}<coreProperties/>` });
  expect(found).toEqual(["not-allowed", "relationship"]);
});

it("원본 서식은 끝에 덧붙이는 것만 받는다", () => {
  const source = String(good[STYLES]);
  const withStyles = (xml: string) => ({ ...good, [STYLES]: xml });
  const added = source
    .replace(`<cellXfs count="2">`, `<cellXfs count="3">`)
    .replace("</cellXfs>", `<xf numFmtId="9" fontId="1" fillId="0" borderId="0" xfId="0"/></cellXfs>`);
  expect(codes(withStyles(added), source)).toEqual([]);
  expect(codes(withStyles(source.replace(`<sz val="11"/>`, `<sz val="12"/>`)), source)).toEqual(["styles-changed"]);
  expect(codes(withStyles(source.replace(`name="Normal"`, `name="표준"`)), source)).toEqual(["styles-changed"]);
});

it("깨진 zip을 잡는다", () => {
  const bytes = zipFixture(good);
  expect(checkPackage(bytes.slice(0, -30))[0]?.code).toBe("zip");
  // 압축된 바이트와 로컬 머리글의 CRC를 하나씩 뒤집는다.
  for (const at of [bytes.length >> 1, 15]) {
    const flipped = bytes.slice();
    flipped[at]! ^= 0xff;
    expect(checkPackage(flipped)[0]?.code).toBe("zip");
  }
  const [first, ...rest] = Object.entries(good);
  expect(codes(Object.fromEntries([...rest, first!]))).toEqual(["zip"]);
  expect(codes({ ...good, [STYLES]: { data: String(good[STYLES]), stored: true } })).toEqual(["zip"]);
  expect(codes({ ...good, [STYLES]: { data: String(good[STYLES]), descriptor: true } })).toEqual(["zip"]);
});

// 견본은 Excel이나 다른 도구가 쓴 꼴이라 우리 쓰기의 허용 목록에는 걸린다. 그 밖의 문제가 있으면 견본을 잘못 쓴 것이다.
const expected: Record<keyof typeof READABLE, IssueCode[]> = {
  excel2016: ["not-allowed"],
  formulas: ["cell", "formula", "not-allowed", "tab-selected"],
  text: ["cell", "tab-selected"],
  date1904: ["tab-selected"],
  colsRows: ["not-allowed", "tab-selected"],
  merges: ["tab-selected"],
  colors: ["tab-selected"],
  indexedColors: ["tab-selected"],
  dropped: ["cell", "content-type", "not-allowed"],
  harmless: ["not-allowed"],
  otherTool: ["cell", "not-allowed", "row", "tab-selected", "zip"],
};

it.each(Object.entries(expected))("견본에 뜻하지 않은 잘못이 없다: %s", (name, want) => {
  expect(codes(READABLE[name as keyof typeof READABLE]).sort()).toEqual(want);
});

it("거절할 견본은 검사기에도 걸린다", () => {
  for (const [name, { file }] of Object.entries(REJECTED)) {
    const found = checkPackage(file).filter(({ code }) => code !== "tab-selected");
    if (name === "압축 폭탄") expect(found).toEqual([]);
    else expect(found, name).not.toEqual([]);
  }
});
