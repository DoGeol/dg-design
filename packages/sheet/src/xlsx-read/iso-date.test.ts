import { describe, expect, it } from "vitest";
import { KIND, readCell } from "../model/column-store";
import type { Workbook } from "../model/types";
import { MAX_FORMATS } from "../model/workbook";
import { formatValue } from "../numfmt/format";
import { roundTrip } from "../roundtrip/round-trip";
import { parseStyles } from "../styles/parse";
import { resolveFormat } from "../styles/resolve";
import { PLAIN_STYLES, book, worksheet } from "../testing/fixtures/base";
import { zipFixture } from "../testing/zip-fixture";
import { dateFormat, parseIsoDate } from "./iso-date";
import { getDropped, readXlsx } from "./read";

const serial = (text: string, date1904 = false) => parseIsoDate(text, date1904)?.serial;

/** 1번부터 차례로 `codes`를 쓰는 서식. */
const stylesOf = (codes: string[]) =>
  PLAIN_STYLES.replace(
    "<fonts",
    `<numFmts>${codes.map((code, i) => `<numFmt numFmtId="${164 + i}" formatCode="${code}"/>`).join("")}</numFmts><fonts`,
  ).replace("</cellXfs>", `${codes.map((_, i) => `<xf numFmtId="${164 + i}" fontId="0" fillId="1" borderId="0"/>`).join("")}</cellXfs>`);

async function open(cells: string, styles = PLAIN_STYLES, before = ""): Promise<Workbook> {
  const parts = book({ sheets: [["시트", worksheet(`<sheetData><row>${cells}</row></sheetData>`)]], styles, before });
  const result = await readXlsx(new Blob([zipFixture(parts)]));
  if (!result.ok) throw new Error(JSON.stringify(result));
  return result.workbook;
}

/** 표에 보일 글자. */
function shown(workbook: Workbook, col: number): string {
  const { k, v, s } = readCell(workbook.sheets[0]!, 0, col);
  const value = k === KIND.text ? workbook.strings[v]! : v;
  return formatValue(value, resolveFormat(workbook.styles, s).numberFormat.code, workbook.date1904);
}

describe("일련번호", () => {
  it.each([
    ["2026-12-24", 46380, 44918],
    ["2026-12-24Z", 46380, 44918],
    ["2026-12-24T18:00", 46380.75, 44918.75],
    ["2026-12-24T18:00:00Z", 46380.75, 44918.75],
    ["2026-12-24T00:00:00.000", 46380, 44918],
    ["2026-12-24T12:00:00.5", 46380 + 43200.5 / 86400, 44918 + 43200.5 / 86400],
    ["18:00:00", 0.75, 0.75],
    ["T06:00Z", 0.25, 0.25],
    ["00:00:00", 0, 0],
    ["1904-01-01", 1462, 0],
    ["1900-03-01", 61, undefined],
    ["1900-02-28", 59, undefined],
    ["1900-01-01", 1, undefined],
    ["1899-12-31", undefined, undefined],
    ["9999-12-31", 2958465, 2957003],
  ])("%s", (text, from1900, from1904) => {
    expect([serial(text), serial(text, true)]).toEqual([from1900, from1904]);
  });

  it.each([
    "2026-02-30", "2026-13-01", "2026-1-2", "2026-12", "0026-12-24", "20261224", "2026-12-24T", "2026-12-2418:00",
    "2026-12-24T24:00:00", "2026-12-24T18:60", "2026-12-24T18", "2026-12-24T18:00:00+09:00", "T", "Z", "46380", "어제",
  ])("해석하지 않는다: %s", (text) => {
    expect(parseIsoDate(text, false)).toBeNull();
  });
});

describe("t=\"d\" 칸", () => {
  const cell = (text: string, format = 0) => `<c s="${format}" t="d"><v>${text}</v></c>`;

  it.each([
    ["1900", ""],
    ["1904", `<workbookPr date1904="1"/>`],
  ])("날짜 서식이 없으면 적힌 만큼 보이는 형식을 준다(%s)", async (_, before) => {
    const workbook = await open(cell("2026-12-24") + cell("2026-12-24T18:05:09Z") + cell("18:05:09") + cell("2026-12-24"), undefined, before);
    expect([0, 1, 2, 3].map((c) => shown(workbook, c))).toEqual(["2026-12-24", "2026-12-24 18:05:09", "18:05:09", "2026-12-24"]);
    // 같은 형식은 한 번만 만든다
    expect(workbook.styles.added.cellXfs).toHaveLength(3);
    const { again } = await roundTrip(workbook, PLAIN_STYLES);
    expect(shown(again, 1)).toBe("2026-12-24 18:05:09");
  });

  it("날짜로 보이는 서식은 그대로, 숫자·글자 서식은 숫자 형식만 바꾼다", async () => {
    const styles = stylesOf(["yy/m/d", "#,##0.00", "@"]);
    const workbook = await open(cell("2026-12-24", 1) + cell("2026-12-24", 2) + cell("2026-12-24", 3), styles);
    expect([0, 1, 2].map((c) => shown(workbook, c))).toEqual(["26/12/24", "2026-12-24", "2026-12-24"]);
    expect(readCell(workbook.sheets[0]!, 0, 0).s).toBe(1);
    const changed = workbook.styles.added.cellXfs;
    expect(changed).toEqual([`<xf numFmtId="167" fontId="0" fillId="1" borderId="0" applyNumberFormat="1"/>`]);
    await roundTrip(workbook, styles);
  });

  it("해석하지 못하는 형식은 바꾸지 않는다", async () => {
    const workbook = await open(cell("2026-12-24", 1), stylesOf(["ggge.m.d"]));
    expect(readCell(workbook.sheets[0]!, 0, 0)).toEqual({ k: KIND.number, v: 46380, s: 1 });
  });

  it("해석하지 못하는 값은 글자로 남고 서식도 그대로다. 빈 값은 빈 칸이다", async () => {
    const workbook = await open(cell("2026-02-30", 1) + cell("1899-12-31") + `<c t="d"><v/></c><c t="d"/>`, stylesOf(["yyyy"]));
    expect([0, 1].map((c) => shown(workbook, c))).toEqual(["2026-02-30", "1899-12-31"]);
    expect([0, 1, 2, 3].map((c) => readCell(workbook.sheets[0]!, 0, c))).toMatchObject([{ k: KIND.text, s: 1 }, { k: KIND.text }, { k: 0 }, { k: 0 }]);
    expect(workbook.styles.added).toMatchObject({ cellXfs: [], numFmts: [] });
  });

  it("수식의 결과이면 값으로 남고 수식을 센다", async () => {
    const workbook = await open(`<c t="d"><f>TODAY()</f><v>2026-12-24</v></c>`);
    expect(shown(workbook, 0)).toBe("2026-12-24");
    expect(getDropped(workbook)).toMatchObject([{ kind: "formula", count: 1 }]);
  });

  it("서식 자리가 없으면 형식을 만들지 않는다", () => {
    const table = parseStyles(PLAIN_STYLES, null);
    table.cellXfs = Array.from({ length: MAX_FORMATS }, () => table.cellXfs[0]!);
    expect(dateFormat(table, 0, "yyyy-mm-dd")).toBeNull();
  });
});
