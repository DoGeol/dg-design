import { describe, expect, it } from "vitest";
import { KIND, readCell } from "../model/column-store";
import { formatIdAt } from "../model/sheet";
import type { Limits, Workbook } from "../model/types";
import { roundTrip } from "../roundtrip/round-trip";
import { resolveFormat } from "../styles/resolve";
import { PLAIN_STYLES, book, relationships, worksheet } from "../testing/fixtures/base";
import { cfbFixture } from "../testing/fixtures/cfb";
import { THEME_XML } from "../testing/fixtures/theme";
import { type Parts, zipFixture } from "../testing/zip-fixture";
import { getDropped, readXlsx } from "./read";

const one = (inner: string, extra: Partial<Parameters<typeof book>[0]> = {}) => book({ sheets: [["시트", worksheet(inner)]], ...extra });
const data = (rows: string) => one(`<sheetData>${rows}</sheetData>`);
const read = (parts: Parts, limits: Partial<Limits> = {}) => readXlsx(new Blob([zipFixture(parts)]), { limits });

async function open(parts: Parts, limits?: Partial<Limits>): Promise<Workbook> {
  const result = await read(parts, limits);
  if (!result.ok) throw new Error(JSON.stringify(result));
  return result.workbook;
}

const textAt = (workbook: Workbook, row: number, col: number) => {
  const { k, v } = readCell(workbook.sheets[0]!, row, col);
  return k === KIND.text ? workbook.strings[v] : undefined;
};

describe("칸", () => {
  it("행에 번호가 없으면 칸의 자리를 따르고, 다음 칸과 행은 그 뒤로 이어진다", async () => {
    const workbook = await open(data(`<row><c r="B3"><v>1</v></c><c><v>2</v></c></row><row><c><v>3</v></c></row>`));
    const sheet = workbook.sheets[0]!;
    expect([readCell(sheet, 2, 1).v, readCell(sheet, 2, 2).v, readCell(sheet, 3, 0).v]).toEqual([1, 2, 3]);
  });

  it("빈 <v>는 빈 칸이고, 빈 글자를 돌려준 수식은 빈 글자다", async () => {
    const workbook = await open(
      data(`<row r="1"><c r="A1"><v></v></c><c r="B1" t="s"><v/></c><c r="C1" t="str"><f>""</f><v></v></c><c r="D1" t="str"><f>x</f></c></row>`),
    );
    expect([0, 1, 2, 3].map((c) => readCell(workbook.sheets[0]!, 0, c).k)).toEqual([0, 0, KIND.text, 0]);
    expect(getDropped(workbook)).toMatchObject([{ kind: "formula", count: 2 }, { kind: "formula-without-value", count: 1 }]);
  });

  it("번호가 없는 오류 이름은 글자로 남는다", async () => {
    const workbook = await open(data(`<row r="1"><c r="A1" t="e"><v>#PYTHON!</v></c></row>`));
    expect(textAt(workbook, 0, 0)).toBe("#PYTHON!");
  });

  it("앞 칸의 종류와 서식이 다음 칸으로 새지 않는다", async () => {
    const workbook = await open(
      data(`<row r="1"><c r="A1" t="inlineStr"><is><r><rPr><b/></rPr><t>가</t></r></is></c><c r="B1"><f>1</f><v>5</v></c><c r="C1"/><c r="D1" t="inlineStr"><is><t>나</t></is></c></row>`),
    );
    expect(readCell(workbook.sheets[0]!, 0, 1)).toEqual({ k: KIND.number, v: 5, s: 0 });
    expect(readCell(workbook.sheets[0]!, 0, 2).k).toBe(0);
    expect(textAt(workbook, 0, 3)).toBe("나");
    expect(workbook.richStrings.size).toBe(1);
  });

  it.each([
    ["열 한계 밖", `<c r="XFE1"><v>1</v></c>`, "corrupt"],
    ["행 한계 밖", `<c r="A1048577"><v>1</v></c>`, "corrupt"],
    ["틀린 자리", `<c r="a1"><v>1</v></c>`, "corrupt"],
    ["숫자가 아닌 숫자", `<c r="A1"><v>12a</v></c>`, "corrupt"],
    ["틀린 참거짓", `<c r="A1" t="b"><v>2</v></c>`, "corrupt"],
    ["정수가 아닌 서식 번호", `<c r="A1" s="0.5"><v>1</v></c>`, "corrupt"],
    ["모르는 칸 종류", `<c r="A1" t="x"><v>1</v></c>`, "unsupported-format"],
  ])("거절: %s", async (_, cell, code) => {
    expect(await read(data(`<row r="1">${cell}</row>`))).toMatchObject({ ok: false, code });
  });

  it("<!DOCTYPE이 있으면 깨진 파일이다", async () => {
    const parts = data(`<row r="1"><c r="A1"><v>1</v></c></row>`);
    const path = "xl/worksheets/sheet1.xml";
    parts[path] = String(parts[path]).replace("<worksheet", `<!DOCTYPE a [<!ENTITY b "c">]><worksheet`);
    expect(await read(parts)).toEqual({ ok: false, code: "corrupt", detail: { reason: "xml" } });
  });
});

describe("글자", () => {
  it("접두사를 쓰는 리치 텍스트의 원문에서 접두사를 뗀다", async () => {
    const strings = `<x:sst xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:q="urn:q"><x:si><x:r><x:rPr><x:b/><x:rFont val="a:b"/></x:rPr><x:t xml:space="preserve" q:id="1">a:b </x:t></x:r><x:rPh sb="0" eb="1"><x:t>발음</x:t></x:rPh></x:si></x:sst>`;
    const workbook = await open(one(`<sheetData><row><c t="s"><v>0</v></c></row></sheetData>`, { strings }));
    expect(textAt(workbook, 0, 0)).toBe("a:b ");
    expect(workbook.richStrings.get(0)).toBe(
      `<r><rPr><b/><rFont val="a:b"/></rPr><t xml:space="preserve">a:b </t></r><rPh sb="0" eb="1"><t>발음</t></rPh>`,
    );
  });
});

describe("스키마에 어긋난 글자", () => {
  const withString = (si: string) => one(`<sheetData><row><c t="s"><v>0</v></c></row></sheetData>`, { strings: `<sst><si>${si}</si></sst>` });

  it("<t> 안에 요소가 있으면 글자를 잃지 않게 거절한다", async () => {
    const problem = { ok: false, code: "corrupt", detail: { reason: "string-item" } };
    expect(await read(withString(`<t><r><t>a</t></r>금액</t>`))).toEqual(problem);
    expect(await read(data(`<row><c t="inlineStr"><is><r><t>a<b/></t></r></is></c></row>`))).toEqual(problem);
  });

  it("바로 아래가 아닌 <r>은 리치 텍스트가 아니다", async () => {
    const workbook = await open(withString(`<x><r><t>가</t></r></x>`));
    expect([textAt(workbook, 0, 0), workbook.richStrings.size]).toEqual(["가", 0]);
    expect((await open(withString(`<r><t>가</t></r>`))).richStrings.size).toBe(1);
    expect((await open(data(`<row><c t="inlineStr"><is><r><t>가</t></r></is></c></row>`))).richStrings.size).toBe(1);
  });
});

describe("병합과 줄", () => {
  it("customFormat이 없는 행의 서식은 쓰지 않는다", async () => {
    const workbook = await open(data(`<row r="1" s="9" ht="20"><c r="A1"><v>1</v></c></row>`));
    expect([workbook.sheets[0]!.rowFormat[0], workbook.sheets[0]!.rowHeight[0]]).toEqual([0, 20]);
  });

  it("덮인 칸에 숨은 값은 지우고 알린다. 한 칸짜리 병합은 버린다", async () => {
    const workbook = await open(
      one(
        `<sheetData><row r="1"><c r="A1"><v>1</v></c><c r="B1"><v>2</v></c></row><row r="2"><c r="A2"><v>3</v></c></row></sheetData><mergeCells><mergeCell ref="A1:B2"/><mergeCell ref="D1"/></mergeCells>`,
      ),
    );
    const sheet = workbook.sheets[0]!;
    expect(sheet.merges).toHaveLength(1);
    expect([readCell(sheet, 0, 0).v, readCell(sheet, 0, 1).k, readCell(sheet, 1, 0).k]).toEqual([1, 0, 0]);
    expect(getDropped(workbook)).toEqual([{ kind: "other", count: 2, sheetId: sheet.id, name: "mergeCell" }]);
  });

  it.each(["true", "false"])("멀리 떨어진 빈 행의 높이는 버린다(customHeight=%s)", async (custom) => {
    // LibreOffice와 한셀은 마지막 행에 높이를 적는다
    const workbook = await open(
      data(`<row r="1"><c r="A1"><v>1</v></c><c r="E1"><v>5</v></c></row><row r="51" ht="30" customHeight="1"/><row r="1048576" customFormat="false" ht="12.8" customHeight="${custom}"/>`),
    );
    const sheet = workbook.sheets[0]!;
    // 표의 여유 안에 있는 것은 남는다
    expect([sheet.rowCount, sheet.rowHeight[50], sheet.rowCap < 1000]).toEqual([51, 30, true]);
  });

  it("Excel의 끝을 넘는 너비와 높이는 끝에 맞추고, 정수가 아닌 baseColWidth는 쓰지 않는다", async () => {
    const workbook = await open(
      one(
        `<sheetFormatPr baseColWidth="8.5" defaultColWidth="1E999" defaultRowHeight="500"/><cols><col min="1" max="1" width="300"/><col min="100" max="100" width="1E999"/></cols><sheetData><row r="1" ht="1E999"><c r="A1"><v>1</v></c></row></sheetData>`,
      ),
    );
    const sheet = workbook.sheets[0]!;
    expect([sheet.colWidth[0], sheet.colWidth[99], sheet.rowHeight[0]]).toEqual([255, 255, 409.5]);
    expect([sheet.baseColWidth, sheet.defaultColWidth, sheet.defaultRowHeight]).toEqual([8, 255, 409.5]);
  });

  it("서식이 걸린 행·열 안에 기본 서식으로 적힌 빈 칸은 그 서식을 물려받지 않는다", async () => {
    const styles = PLAIN_STYLES.replace(`xfId="0"/></cellXfs>`, `xfId="0"/><xf numFmtId="9"/></cellXfs>`);
    const cells = `<cols><col min="1" max="1" width="10" style="1"/></cols><sheetData><row r="1"><c r="A1"/><c r="B1"/></row><row r="2" s="1" customFormat="1"><c r="B2" s="0"/></row></sheetData>`;
    const workbook = await open(one(cells, { styles }));
    const sheet = workbook.sheets[0]!;
    const codeAt = (row: number, col: number) => resolveFormat(workbook.styles, formatIdAt(sheet, row, col)).numberFormat.code;
    expect([codeAt(0, 0), codeAt(1, 1), codeAt(1, 0), codeAt(2, 0), codeAt(1, 2)]).toEqual(["General", "General", "0%", "0%", "0%"]);
    expect(sheet.cols[1]!.s[0]).toBe(0);
    // 받아도 남는다
    const { again } = await roundTrip(workbook, styles);
    expect(formatIdAt(again.sheets[0]!, 0, 0)).toBe(formatIdAt(sheet, 0, 0));

    // 한계 밖의 것은 파일을 막지 않고 버린다
    const far = cells.replace("</sheetData>", `<row r="1048576"><c r="A1048576"/></row></sheetData>`);
    expect((await open(one(far, { styles }), { maxCells: 100 })).sheets[0]!.rowCount).toBe(52);

    // 읽는 동안 덧붙인 번호를 파일이 쓰면 없는 서식이다
    const second = worksheet(`<sheetData><row r="1"><c r="A1" s="2"><v>1</v></c></row></sheetData>`);
    expect(await read(book({ sheets: [["하나", worksheet(cells)], ["둘", second]], styles }))).toEqual({ ok: false, code: "corrupt", detail: { reason: "style-index" } });
  });

  it.each([
    ["범위가 뒤집힌 <col>", `<cols><col min="3" max="2"/></cols><sheetData/>`],
    ["한계를 넘는 <col>", `<cols><col min="1" max="16385"/></cols><sheetData/>`],
    ["없는 서식의 <col>", `<cols><col min="1" max="1" style="3"/></cols><sheetData/>`],
    ["주소가 아닌 병합", `<sheetData/><mergeCells><mergeCell ref="A1:"/></mergeCells>`],
  ])("거절: %s", async (_, inner) => {
    expect(await read(one(inner))).toMatchObject({ ok: false, code: "corrupt" });
  });
});

describe("빠지는 것", () => {
  it("모르는 요소와 관계는 이름과 함께 other로 센다. AlternateContent는 안을 보고 Fallback은 건너뛴다", async () => {
    const parts = one(
      `<sheetViews><sheetView workbookViewId="0"><pane xSplit="1000" state="split"/></sheetView></sheetViews><sheetData/><ignoredErrors><ignoredError sqref="A1"/></ignoredErrors><mc:AlternateContent xmlns:mc="m"><mc:Choice Requires="x14"><controls><hyperlink/></controls></mc:Choice><mc:Fallback><oleObjects/></mc:Fallback></mc:AlternateContent><extLst><ext uri="1"/><ext uri="2"/></extLst>`,
    );
    parts["xl/worksheets/_rels/sheet1.xml.rels"] = relationships([
      ["pivotTable", "../pivotTables/pivotTable1.xml"],
      ["slicer", "../slicers/slicer1.xml"],
      ["ctrlProp", "../ctrlProps/ctrlProp1.xml"],
    ]);
    const found = getDropped(await open(parts)).map(({ kind, count, name }) => [kind, count, name]);
    expect(found).toEqual([
      ["other", 1, "ignoredErrors"],
      ["other", 1, "controls"],
      ["hyperlink", 1, undefined],
      ["other", 1, "extLst"],
      ["pivot", 1, undefined],
      ["other", 1, "slicer"],
    ]);
  });

  it.each<[string, string, number]>([
    [`<workbookProtection/>`, `<sheetProtection sheet="false" objects="1"/>`, 0],
    [`<workbookProtection lockStructure="0" lockWindows="false"/>`, `<sheetProtection password="CC1A"/>`, 0],
    [`<workbookProtection lockStructure="1"/>`, `<sheetProtection sheet="true"/>`, 2],
    [`<workbookProtection lockWindows="true"/>`, "", 1],
  ])("보호는 켜진 것만 센다: %s %s", async (before, after, count) => {
    const found = getDropped(await open(one(`<sheetData/>${after}`, { before })));
    expect(found.map(({ kind }) => kind)).toEqual(Array(count).fill("protection"));
  });

  it("모르는 이름이 많으면 이름 없이 모으고 수는 잃지 않는다", async () => {
    const names = Array.from({ length: 3000 }, (_, i) => `<a${i}/>`).join("");
    const found = getDropped(await open(one(names + names + `<sheetData/>`)));
    expect(found.length).toBeLessThanOrEqual(1001);
    expect(found.reduce((sum, { count }) => sum + count, 0)).toBe(6000);
  });

  it("새 차트의 안내 도형은 세지 않고, 차트가 아닌 틀은 도형으로 센다", async () => {
    const parts = one(`<sheetData/><drawing/>`);
    parts["xl/worksheets/_rels/sheet1.xml.rels"] = relationships([["drawing", "../drawings/drawing1.xml"]]);
    parts["xl/drawings/drawing1.xml"] =
      `<d:wsDr xmlns:d="d" xmlns:m="m" xmlns:c="c"><d:a><m:AlternateContent><m:Choice><d:graphicFrame><c:chart/></d:graphicFrame></m:Choice><m:Fallback><d:sp/></m:Fallback></m:AlternateContent></d:a><d:a><d:graphicFrame><c:relIds/></d:graphicFrame></d:a><d:a><d:grpSp><d:sp/><d:pic/></d:grpSp></d:a></d:wsDr>`;
    expect(getDropped(await open(parts)).map(({ kind, count }) => [kind, count])).toEqual([["chart", 1], ["image", 1], ["shape", 2]]);
  });

  it("그림이 딸린 테마는 싣지 않고 알린다. 색은 풀어 둔다", async () => {
    const parts = one(`<sheetData/>`, { theme: THEME_XML });
    parts["xl/theme/_rels/theme1.xml.rels"] = relationships([["image", "../media/image1.png"]]);
    const workbook = await open(parts);
    expect(workbook.themeXml).toBeNull();
    expect(workbook.styles.themeColors[4]).toMatch(/^#/);
    expect(getDropped(workbook)).toEqual([{ kind: "theme", count: 1 }]);
  });
});

describe("꾸러미", () => {
  const change = (parts: Parts, path: string, from: string | RegExp, to: string): Parts => ({
    ...parts,
    [path]: String(parts[path]).replace(from, to),
  });
  const plain = data(`<row r="1"><c r="A1"><v>1</v></c></row>`);

  it("styles.xml이 없으면 기본 서식으로 연다", async () => {
    const { "xl/styles.xml": _, ...rest } = plain;
    expect((await open(rest)).styles.cellXfs).toHaveLength(1);
  });

  it("SheetJS는 xlsx에도 bin의 기본 종류로 xlsb를 적는다", async () => {
    const parts = change(plain, "[Content_Types].xml", "<Override", `<Default Extension="bin" ContentType="application/vnd.ms-excel.sheet.binary.macroEnabled.main"/><Override`);
    expect((await read(parts)).ok).toBe(true);
  });

  it("부분 이름을 역슬래시로 적은 파일도 연다", async () => {
    expect((await read(Object.fromEntries(Object.entries(plain).map(([path, xml]) => [path.replaceAll("/", "\\"), xml])))).ok).toBe(true);
  });

  it.each<[string, Parts, object]>([
    ["본문이 workbook.bin인 xlsb", change(plain, "_rels/.rels", "workbook.xml", "workbook.bin"), { code: "unsupported-format", detail: { reason: "xlsb" } }],
    ["xlsb", change(plain, "[Content_Types].xml", "openxmlformats-officedocument.spreadsheetml.sheet.main+xml", "ms-excel.sheet.binary.macroEnabled.main"), { code: "unsupported-format" }],
    ["docx", change(plain, "xl/workbook.xml", /workbook/g, "document"), { code: "not-xlsx" }],
    ["관계가 가리키는 시트가 없음", change(plain, "xl/_rels/workbook.xml.rels", "sheet1.xml", "sheet9.xml"), { code: "corrupt", detail: { reason: "missing-part" } }],
    ["시트가 없음", change(plain, "xl/workbook.xml", /<sheet .*?\/>/, ""), { code: "unsupported-format" }],
  ])("거절: %s", async (_, parts, expected) => {
    expect(await read(parts)).toMatchObject({ ok: false, ...expected });
  });

  it("목록이 뒤쪽에 있는 암호 파일도 알아본다", async () => {
    const cfb = cfbFixture(["EncryptedPackage"]);
    const file = new Blob([cfb.slice(0, 1024), new Uint8Array(3 << 20), cfb.slice(1024)]);
    expect(await readXlsx(file)).toEqual({ ok: false, code: "encrypted" });
  });

  it("못 읽는 파일 객체는 던지지 않고 알린다", async () => {
    const file = new Blob(["x"]);
    file.slice = () => ({ arrayBuffer: () => Promise.reject(new DOMException("gone", "NotReadableError")) }) as unknown as Blob;
    expect(await readXlsx(file)).toEqual({ ok: false, code: "corrupt", detail: { reason: "unreadable" } });
  });
});

describe("한계", () => {
  const tooLarge = (limit: string) => ({ ok: false, code: "too-large", detail: { limit } });
  const cell = (ref: string) => `<row><c r="${ref}"><v>1</v></c></row>`;

  it("파일 크기", async () => {
    expect(await read(data(cell("A1")), { maxFileBytes: 100 })).toEqual(tooLarge("fileBytes"));
  });

  it("행 × 열. 끝 칸 하나만 든 파일은 자리를 잡기 전에 끊는다", async () => {
    // 뒤의 틀린 자리까지 가지 않아야 한다
    expect(await read(data(cell("XFD1048576") + cell("?")))).toEqual(tooLarge("cells"));
    expect(await read(data(cell("B5")), { maxCells: 9 })).toEqual(tooLarge("cells"));
    expect((await read(data(cell("B5")), { maxCells: 10 })).ok).toBe(true);
  });

  it("행 × 열은 병합까지 치고, 모든 시트를 더한다", async () => {
    expect(await read(one(`<sheetData/><mergeCells><mergeCell ref="A1:XFD300"/></mergeCells>`))).toEqual(tooLarge("cells"));
    const two = book({ sheets: ["하나", "둘"].map((name): [string, string] => [name, worksheet(`<sheetData>${cell("B5")}</sheetData>`)]) });
    expect(await read(two, { maxCells: 19 })).toEqual(tooLarge("cells"));
    expect((await read(two, { maxCells: 20 })).ok).toBe(true);
  });

  it("전체 높이와 너비", async () => {
    expect(await read(data(cell("A1000000")))).toEqual(tooLarge("pixels"));
    expect(await read(one(`<cols><col min="1" max="16384" width="255"/></cols><sheetData>${cell("XFD1")}</sheetData>`))).toEqual(tooLarge("pixels"));
  });

  it("서식 수", async () => {
    const styles = PLAIN_STYLES.replace(/(<cellXfs[^>]*>)(.*)(<\/cellXfs>)/, (_, open: string, xf: string, close: string) => open + xf.repeat(65_536) + close);
    expect(await read(one(`<sheetData/>`, { styles }))).toEqual(tooLarge("formats"));
  });

  it("시트 수. 한 부분을 되풀이해 가리켜도 센다", async () => {
    const many = (count: number) => {
      const parts = one(`<sheetData/>`);
      const list = Array.from({ length: count }, (_, i) => `<sheet name="${i}" sheetId="${i + 1}" r:id="rId${i === 999 ? "없음" : 1}"/>`).join("");
      return { ...parts, "xl/workbook.xml": String(parts["xl/workbook.xml"]).replace(/<sheet .*?\/>/, list) };
    };
    expect(await read(many(1001))).toEqual(tooLarge("sheets"));
    // 1,000장은 수에 걸리지 않고 시트를 찾는 데까지 간다. 다 열면 시험이 무겁다
    expect(await read(many(1000))).toMatchObject({ code: "corrupt", detail: { reason: "missing-part" } });
  });

  it("통째로 읽는 부분의 요소 수", async () => {
    const junk = `<dxfs>${"<a/>".repeat(500_000)}</dxfs></styleSheet>`;
    expect(await read(one(`<sheetData/>`, { styles: PLAIN_STYLES.replace("</styleSheet>", junk) }))).toEqual(tooLarge("uncompressedBytes"));
  });

  it("글자와 병합의 수는 칸보다 많을 수 없다", async () => {
    const strings = (count: number) => `<sst>${"<si><t>가</t></si>".repeat(count)}</sst>`;
    expect(await read(one(`<sheetData/>`, { strings: strings(11) }), { maxCells: 10 })).toEqual(tooLarge("cells"));
    expect((await read(one(`<sheetData/>`, { strings: strings(10) }), { maxCells: 10 })).ok).toBe(true);
    // 다 읽고 겹침을 볼 때까지 가지 않는다
    const merges = `<sheetData/><mergeCells>${`<mergeCell ref="A1:B1"/>`.repeat(6)}</mergeCells>`;
    expect(await read(one(merges), { maxCells: 10 })).toEqual(tooLarge("cells"));
  });

  it("통째로 읽는 부분의 크기", async () => {
    const styles = PLAIN_STYLES.replace("<fonts", " ".repeat(17 << 20) + "<fonts");
    expect(await read(one(`<sheetData/>`, { styles }))).toEqual(tooLarge("uncompressedBytes"));
  });
});

it("진행은 늘기만 하고 1로 끝난다", async () => {
  const rows = Array.from({ length: 60_000 }, (_, r) => `<row r="${r + 1}"><c r="A${r + 1}"><v>${r}</v></c><c r="B${r + 1}"><v>0.5</v></c></row>`);
  const seen: number[] = [];
  await readXlsx(new Blob([zipFixture(data(rows.join("")))]), { onProgress: (fraction) => seen.push(fraction) });
  expect(seen.length).toBeGreaterThan(1);
  expect(seen).toEqual([...seen].sort((a, b) => a - b));
  expect(seen.at(-1)).toBe(1);
});
