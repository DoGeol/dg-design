import { afterEach, describe, expect, it, vi } from "vitest";
import { MAX_COLS, MAX_ROWS } from "../model/address";
import { ERROR_NAMES, KIND, cutRows, putColumns, putRows, writeCell } from "../model/column-store";
import { createSheet } from "../model/sheet";
import type { Sheet, Workbook } from "../model/types";
import { addString, emptyWorkbook } from "../model/workbook";
import { createWorkbook } from "../styles/create-workbook";
import { derive } from "../styles/derive";
import { DEFAULT_STYLES, parseStyles } from "../styles/parse";
import { type Issue, checkPackage } from "../testing/check-package";
import { THEME_XML } from "../testing/fixtures/theme";
import { type XmlElement, child, childrenOf, parseXml } from "../testing/xml-tree";
import { unzipFixture } from "../testing/zip-fixture";
import { writeXlsx } from "./write";

afterEach(() => vi.unstubAllGlobals());

function newBook(): { workbook: Workbook; sheet: Sheet } {
  const workbook = createWorkbook();
  return { workbook, sheet: workbook.sheets[0]! };
}

const putText = (workbook: Workbook, sheet: Sheet, row: number, col: number, text: string) =>
  writeCell(sheet, row, col, KIND.text, addString(workbook, text), 0);

async function writeBytes(workbook: Workbook, onProgress?: (fraction: number) => void): Promise<Uint8Array> {
  const result = await writeXlsx(workbook, { onProgress });
  if (!result.ok) throw new Error(JSON.stringify(result));
  return new Uint8Array(await result.blob.arrayBuffer());
}

/** 쓴 파일을 검사기에 걸고, 부분 이름 → 글자로 푼다. */
async function writeParts(workbook: Workbook, sourceStyles?: string): Promise<Record<string, string>> {
  const bytes = await writeBytes(workbook);
  expect(checkPackage(bytes, { sourceStyles })).toEqual<Issue[]>([]);
  return Object.fromEntries(unzipFixture(bytes).map(({ name, data }) => [name, new TextDecoder().decode(data)]));
}

const sheetOf = (parts: Record<string, string>, number = 1) => parseXml(parts[`xl/worksheets/sheet${number}.xml`]!);
const rowsOf = (sheet: XmlElement) => childrenOf(child(sheet, "sheetData"), "row");
/** 주소 → `[t, 값, s]` */
const cellsOf = (sheet: XmlElement): Record<string, (string | undefined)[]> =>
  Object.fromEntries(
    rowsOf(sheet).flatMap((row) => row.children.map((c) => [c.attrs.r!, [c.attrs.t, child(c, "v")?.text, c.attrs.s]])),
  );
const stringsOf = (parts: Record<string, string>) => childrenOf(parseXml(parts["xl/sharedStrings.xml"]!), "si");

describe("빈 문서", () => {
  it("파일 없이 시작한 문서를 최소 구성으로 쓴다", async () => {
    const parts = await writeParts(createWorkbook());
    expect(Object.keys(parts)).toEqual([
      "[Content_Types].xml",
      "_rels/.rels",
      "xl/workbook.xml",
      "xl/_rels/workbook.xml.rels",
      "xl/worksheets/sheet1.xml",
      "xl/styles.xml",
    ]);
    expect(parts["xl/workbook.xml"]).toContain('<sheet name="Sheet1" sheetId="1" r:id="rId1"/>');
    expect(child(sheetOf(parts), "dimension")!.attrs.ref).toBe("A1");
    expect(rowsOf(sheetOf(parts))).toEqual([]);
  });
});

describe("칸", () => {
  it("값의 종류마다 정해진 꼴로 쓰고, 수식 없이 값만 남긴다", async () => {
    const { workbook, sheet } = newBook();
    const bold = derive(workbook.styles, 0, { bold: true })!;
    writeCell(sheet, 0, 0, KIND.number, 12.5, bold);
    putText(workbook, sheet, 0, 1, "글자");
    writeCell(sheet, 0, 27, KIND.boolean, 1, 0);
    writeCell(sheet, 2, 0, KIND.boolean, 0, 0);
    writeCell(sheet, 2, 1, KIND.error, ERROR_NAMES.indexOf("#DIV/0!"), 0);
    writeCell(sheet, 2, 2, KIND.empty, 0, bold);
    const parts = await writeParts(workbook);
    expect(cellsOf(sheetOf(parts))).toEqual({
      A1: [undefined, "12.5", "1"],
      B1: ["s", "0", undefined],
      AB1: ["b", "1", undefined],
      A3: ["b", "0", undefined],
      B3: ["e", "#DIV/0!", undefined],
      C3: [undefined, undefined, "1"],
    });
    expect(child(sheetOf(parts), "dimension")!.attrs.ref).toBe("A1:AB3");
    expect(parts["xl/worksheets/sheet1.xml"]).not.toContain("<f");
  });

  it("숫자를 비트까지 그대로 쓰고 지수는 대문자로 적는다", async () => {
    const { workbook, sheet } = newBook();
    const numbers = [0, -1.5, 0.1 + 0.2, 1e21, 1.25e-7, 5e-324, Number.MAX_VALUE, 2 ** 53, 123456789.123456789, 1 / 3];
    numbers.forEach((n, r) => writeCell(sheet, r, 0, KIND.number, n, 0));
    const texts = Object.values(cellsOf(sheetOf(await writeParts(workbook)))).map(([, v]) => v!);
    expect(texts.map(Number)).toEqual(numbers);
    expect(texts[3]).toBe("1E+21");
    expect(texts[4]).toBe("1.25E-7");
  });
});

describe("공유 문자열", () => {
  it("쓰이는 글자만 싣고, 같은 평문은 시트를 넘어 하나로 합친다", async () => {
    const { workbook, sheet } = newBook();
    const second = createSheet("둘째");
    workbook.sheets.push(second);
    putText(workbook, sheet, 0, 0, "지울 글자");
    putText(workbook, sheet, 1, 0, "같은 글자");
    putText(workbook, sheet, 2, 0, "다른 글자");
    putText(workbook, second, 0, 0, "같은 글자");
    cutRows(sheet, 0, 1);
    const parts = await writeParts(workbook);
    expect(stringsOf(parts).map((si) => child(si, "t")!.text)).toEqual(["같은 글자", "다른 글자"]);
    expect(parts["xl/sharedStrings.xml"]).toContain('count="3" uniqueCount="2"');
    expect(cellsOf(sheetOf(parts, 2)).A1).toEqual(["s", "0", undefined]);
  });

  it("리치 글자는 평문이 같아도 합치지 않고 원문 그대로 쓴다", async () => {
    const { workbook, sheet } = newBook();
    const rich = ["<r><rPr><b/></rPr><t>가</t></r><r><t>나</t></r>", "<r><t>가</t></r><r><rPr><i/></rPr><t>나</t></r>"];
    putText(workbook, sheet, 0, 0, "가나");
    rich.forEach((xml, i) => {
      putText(workbook, sheet, i + 1, 0, "가나");
      workbook.richStrings.set(workbook.strings.length - 1, xml);
    });
    putText(workbook, sheet, 3, 0, "가나");
    writeCell(sheet, 4, 0, KIND.text, 1, 0);
    const parts = await writeParts(workbook);
    expect(parts["xl/sharedStrings.xml"]).toContain(`<si><t>가나</t></si><si>${rich[0]}</si><si>${rich[1]}</si></sst>`);
    expect(Object.values(cellsOf(sheetOf(parts))).map(([, v]) => v)).toEqual(["0", "1", "2", "0", "1"]);
  });

  it("마크업, 앞뒤 빈칸, 못 쓰는 글자를 막아 쓴다", async () => {
    const { workbook, sheet } = newBook();
    [" <b>&", "a\r\u0001", "_x0041_", "", "😀"].forEach((text, r) => putText(workbook, sheet, r, 0, text));
    const xml = (await writeParts(workbook))["xl/sharedStrings.xml"]!;
    expect(xml).toContain(
      '<si><t xml:space="preserve"> &lt;b&gt;&amp;</t></si><si><t>a_x000D__x0001_</t></si><si><t>_x005F_x0041_</t></si><si><t></t></si><si><t>😀</t></si>',
    );
  });
});

describe("시트 구조", () => {
  it("칸이 없어도 높이나 서식이 있는 행은 쓰고, 빈 행은 쓰지 않는다", async () => {
    const { workbook, sheet } = newBook();
    const bold = derive(workbook.styles, 0, { bold: true })!;
    writeCell(sheet, 0, 0, KIND.number, 1, 0);
    sheet.rowHeight[2] = 33.75;
    sheet.rowFormat[4] = bold;
    sheet.rowHeight[60] = 20;
    const parts = await writeParts(workbook);
    expect(rowsOf(sheetOf(parts)).map(({ attrs }) => attrs)).toEqual([
      { r: "1" },
      { r: "3", ht: "33.75", customHeight: "1" },
      { r: "5", s: "1", customFormat: "1" },
      { r: "61", ht: "20", customHeight: "1" },
    ]);
  });

  it("너비와 서식이 같은 이웃 열을 묶고, 기본 열은 쓰지 않는다", async () => {
    const { workbook, sheet } = newBook();
    const bold = derive(workbook.styles, 0, { bold: true })!;
    sheet.colWidth.fill(12.5, 0, 3);
    sheet.colWidth[3] = 20;
    sheet.colFormat[3] = bold;
    sheet.colFormat.fill(bold, 7);
    const cols = childrenOf(child(sheetOf(await writeParts(workbook)), "cols"), "col").map(({ attrs }) => attrs);
    expect(cols).toEqual([
      { min: "1", max: "3", width: "12.5", customWidth: "1" },
      { min: "4", max: "4", width: "20", customWidth: "1", style: "1" },
      { min: "8", max: String(MAX_COLS), width: "9.140625", style: "1" },
    ]);
  });

  it("기본 높이와 너비를 남긴다", async () => {
    const { workbook, sheet } = newBook();
    Object.assign(sheet, { defaultRowHeight: 16.5, defaultColWidth: 11.5, baseColWidth: 10 });
    sheet.colFormat[1] = derive(workbook.styles, 0, { bold: true })!;
    const xml = sheetOf(await writeParts(workbook));
    expect(child(xml, "sheetFormatPr")!.attrs).toEqual({ baseColWidth: "10", defaultColWidth: "11.5", defaultRowHeight: "16.5" });
    sheet.isDefaultRowHeightCustom = true;
    expect(child(sheetOf(await writeParts(workbook)), "sheetFormatPr")!.attrs.customHeight).toBe("1");
    expect(child(xml, "cols")!.children[0]!.attrs.width).toBe("11.5");
  });

  it("병합과 덮인 칸의 서식을 쓴다", async () => {
    const { workbook, sheet } = newBook();
    writeCell(sheet, 0, 0, KIND.number, 1, 0);
    writeCell(sheet, 0, 1, KIND.empty, 0, derive(workbook.styles, 0, { fill: "#FFFF00" })!);
    sheet.merges.push({ r1: 0, c1: 0, r2: 1, c2: 1 }, { r1: 120, c1: 28, r2: 121, c2: 28 });
    const xml = sheetOf(await writeParts(workbook));
    expect(child(xml, "mergeCells")!.children.map(({ attrs }) => attrs.ref)).toEqual(["A1:B2", "AC121:AC122"]);
    expect(cellsOf(xml).B1).toEqual([undefined, undefined, "1"]);
    expect(child(xml, "dimension")!.attrs.ref).toBe("A1:AC122");
  });
});

describe("문서", () => {
  it("시트의 이름과 차례, 날짜 기준, 테마, 원본 서식을 남긴다", async () => {
    const source = DEFAULT_STYLES.replace("<fonts", '<numFmts count="1"><numFmt numFmtId="164" formatCode="[DBNum1]General"/></numFmts><fonts');
    const workbook = emptyWorkbook(parseStyles(source, THEME_XML));
    workbook.sheets.push(createSheet("나"), createSheet(`가 & <1> "따옴표"`), createSheet("다"));
    workbook.date1904 = true;
    workbook.themeXml = new TextEncoder().encode(`\uFEFF${THEME_XML}`);
    derive(workbook.styles, 0, { bold: true });
    const parts = await writeParts(workbook, source);
    const xml = parseXml(parts["xl/workbook.xml"]!);
    expect(child(xml, "workbookPr")!.attrs.date1904).toBe("1");
    expect(child(xml, "sheets")!.children.map(({ attrs }) => attrs.name)).toEqual(["나", `가 & <1> "따옴표"`, "다"]);
    expect(parts["xl/styles.xml"]).toContain('formatCode="[DBNum1]General"');
    const theme = unzipFixture(await writeBytes(workbook)).find(({ name }) => name === "xl/theme/theme1.xml")!;
    expect(Buffer.compare(theme.data, workbook.themeXml)).toBe(0);
  });
});

describe("쓸 수 없는 문서", () => {
  const broken: [reason: string, breakIt: (workbook: Workbook, sheet: Sheet) => void][] = [
    ["sheet-name", (_, sheet) => (sheet.name = "a/b")],
    ["sheet-name", (workbook) => workbook.sheets.push(createSheet("SHEET1"))],
    ["merge-overlap", (_, sheet) => sheet.merges.push({ r1: 0, c1: 0, r2: 1, c2: 1 }, { r1: 1, c1: 1, r2: 2, c2: 2 })],
    ["text-too-long", (workbook, sheet) => putText(workbook, sheet, 0, 0, "가".repeat(32_768))],
    ["non-finite", (_, sheet) => writeCell(sheet, 0, 0, KIND.number, Infinity, 0)],
    ["sheet-size", (_, sheet) => sheet.merges.push({ r1: MAX_ROWS - 1, c1: 0, r2: MAX_ROWS, c2: 0 })],
    ["sheet-size", (_, sheet) => writeCell(sheet, 0, MAX_COLS, KIND.number, 1, 0)],
    ["no-sheet", (workbook) => (workbook.sheets = [])],
  ];
  it.each(broken)("%s", async (reason, breakIt) => {
    const { workbook, sheet } = newBook();
    breakIt(workbook, sheet);
    expect(await writeXlsx(workbook)).toEqual({ ok: false, code: "invalid-document", detail: { reason } });
  });

  it("압축을 못 하는 브라우저면 알린다", async () => {
    vi.stubGlobal("CompressionStream", undefined);
    expect(await writeXlsx(createWorkbook())).toEqual({ ok: false, code: "unsupported-browser" });
  });
});

describe("받는 도중", () => {
  function bigBook() {
    const { workbook, sheet } = newBook();
    workbook.sheets.push(createSheet("둘째"));
    for (let r = 0; r < 30_000; r++) {
      writeCell(sheet, r, 0, KIND.number, r / 7, 0);
      putText(workbook, sheet, r, 1, `고객 ${r}`);
    }
    sheet.rowCount = 30_000;
    sheet.merges.push({ r1: 0, c1: 3, r2: 1, c2: 4 });
    return { workbook, sheet };
  }

  /** 사본이 담아야 할 것을 하나씩 모두 제자리에서 고친다. */
  function editEverything({ workbook, sheet }: ReturnType<typeof bigBook>) {
    const red = derive(workbook.styles, 0, { fill: "#FF0000" })!;
    sheet.name = "바뀐 이름";
    sheet.merges[0]!.r2 = 5;
    sheet.merges.push({ r1: 9, c1: 3, r2: 10, c2: 4 });
    cutRows(sheet, 100, 1000);
    putRows(sheet, 20_000, 3);
    putColumns(sheet, 1, 1);
    for (let r = 0; r < 29_000; r += 10) {
      putText(workbook, sheet, r, 2, `새 글자 ${r}`);
      writeCell(sheet, r, 0, KIND.number, -1, red);
    }
    sheet.rowHeight.fill(40);
    sheet.rowFormat.fill(red);
    sheet.colWidth.fill(33);
    sheet.colFormat.fill(red);
    sheet.defaultRowHeight = 50;
    workbook.sheets.reverse();
    workbook.sheets.push(createSheet("셋째"));
    workbook.date1904 = true;
  }

  it("문서를 고쳐도 받기를 부른 때의 문서를 쓴다", { timeout: 30_000 }, async () => {
    const before = await writeBytes(bigBook().workbook);

    const early = bigBook();
    const writing = writeBytes(early.workbook);
    editEverything(early);
    expect(Buffer.compare(await writing, before)).toBe(0);

    const late = bigBook();
    let edits = 0;
    const duringWrite = await writeBytes(late.workbook, (fraction) => {
      if (fraction < 1 && edits++ === 0) editEverything(late);
    });
    expect(edits).toBeGreaterThan(0);
    expect(Buffer.compare(duringWrite, before)).toBe(0);

    expect(checkPackage(await writeBytes(late.workbook))).toEqual([]);
  });

  it("진행을 늘어나는 값으로 알리고 1로 끝난다", async () => {
    const seen: number[] = [];
    await writeBytes(bigBook().workbook, (fraction) => seen.push(fraction));
    expect(seen.length).toBeGreaterThan(1);
    expect(seen.at(-1)).toBe(1);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
  });
});
