import { describe, expect, it, vi } from "vitest";
import type { DroppedKind, ReadErrorCode } from "../model/types";
import { READABLE, REJECTED } from "../testing/fixtures";
import { book, relationships, worksheet } from "../testing/fixtures/base";
import { strict } from "../testing/fixtures/rejected";
import { THEME_XML } from "../testing/fixtures/theme";
import { type Parts, zipFixture } from "../testing/zip-fixture";
import { getDropped, readXlsx } from "../xlsx-read/read";

const SHEET = "xl/worksheets/sheet1.xml";
const good = book({ sheets: [["시트", worksheet(`<sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData>`)]] });
const zipped = zipFixture(good);
/** 부분 하나의 글자를 바꾼 파일. */
const broken = (path: string, from: string, to: string) => {
  const xml = String(good[path]);
  expect(xml).toContain(from);
  return zipFixture({ ...good, [path]: xml.replace(from, to) });
};
/** 첫 항목의 "암호를 걸었다" 표시를 켠다. */
function lockedZip(): Uint8Array<ArrayBuffer> {
  const file = zipped.slice();
  const directory = new DataView(file.buffer).getUint32(file.length - 6, true);
  file[directory + 8]! |= 1;
  return file;
}
const sheetOf = (cells: string) => zipFixture({ ...good, [SHEET]: worksheet(`<sheetData>${cells}</sheetData>`) });
const MB = 1024 * 1024;

type Detail = Record<string, string>;
const CASES: [kind: string, file: () => Uint8Array<ArrayBuffer>, code: ReadErrorCode, detail?: Detail][] = [
  ["빈 파일", () => new Uint8Array(), "not-xlsx"],
  ["세 바이트", () => zipped.slice(0, 3), "not-xlsx"],
  ["글자 파일", () => new TextEncoder().encode("이름,금액\n사과,1000\n"), "not-xlsx"],
  ["옛 .xls", () => REJECTED["옛 xls"]!.file, "not-xlsx"],
  ["xlsx가 아닌 zip", () => zipFixture({ "메모.txt": "안녕" }), "not-xlsx"],
  ["암호를 건 xlsx", () => REJECTED["암호가 걸림"]!.file, "encrypted"],
  ["암호를 건 zip", lockedZip, "encrypted"],
  ["뒤가 잘린 zip", () => zipped.slice(0, -30), "corrupt", { reason: "no-directory" }],
  ["앞이 빠진 zip", () => new Uint8Array([...zipped.slice(0, 4), ...zipped.slice(40)]), "corrupt", { reason: "bad-directory" }],
  ["내용이 바뀐 zip", () => zipFixture({ ...good, [SHEET]: { data: String(good[SHEET]), crc: 1 } }), "corrupt", { reason: "checksum" }],
  ["닫는 태그가 틀린 시트", () => broken(SHEET, "</row>", "</rwo>"), "corrupt", { reason: "xml" }],
  ["끊긴 시트", () => broken(SHEET, "</sheetData></worksheet>", ""), "corrupt", { reason: "xml" }],
  ["끊긴 시트 목록", () => broken("xl/workbook.xml", "</workbook>", ""), "corrupt", { reason: "xml" }],
  ["끊긴 서식", () => broken("xl/styles.xml", "</styleSheet>", ""), "corrupt", { reason: "xml" }],
  ["겹친 병합", () => REJECTED["겹친 병합"]!.file, "corrupt", { reason: "merge-overlap" }],
  ["유한하지 않은 숫자", () => REJECTED["유한하지 않은 숫자"]!.file, "corrupt", { reason: "non-finite" }],
  ["32,767자를 넘는 글자", () => REJECTED["32,768자 글자"]!.file, "corrupt", { reason: "text-too-long" }],
  ["규칙 밖 시트 이름", () => REJECTED["금지 글자가 든 시트 이름"]!.file, "corrupt", { reason: "sheet-name" }],
  // 여기부터 셋은 옵션 없이 기본 한계에 걸린다.
  ["256MB를 넘게 풀린다고 적힌 파일", () => zipFixture({ ...good, [SHEET]: { data: "", size: 256 * MB } }), "too-large", { limit: "uncompressedBytes" }],
  ["400만 칸을 넘는 표", () => sheetOf(`<row r="1048576"><c r="D1048576"><v>1</v></c></row>`), "too-large", { limit: "cells" }],
  ["100MB를 넘는 파일", () => new Uint8Array(100 * MB + 1), "too-large", { limit: "fileBytes" }],
  ["Strict", () => zipFixture(strict), "unsupported-format", { reason: "strict" }],
];

describe("열 수 없는 파일은 종류를 가려 알린다", () => {
  it("바탕이 되는 파일은 열린다", async () => {
    expect(await readXlsx(new Blob([zipped]))).toMatchObject({ ok: true });
  });

  it.each(CASES)("%s", async (_, file, code, detail) => {
    expect(await readXlsx(new Blob([file()]))).toEqual({ ok: false, code, ...(detail && { detail }) });
  });

  it("압축을 풀 줄 모르는 브라우저", async () => {
    vi.stubGlobal("DecompressionStream", undefined);
    try {
      expect(await readXlsx(new Blob([zipped]))).toEqual({ ok: false, code: "unsupported-browser" });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

const { dropped, formulas, colsRows } = READABLE;
const related = (path: string, kind: string, extra: Parts = {}): Parts => ({
  ...good,
  ...extra,
  [path]: relationships([[kind, "../x/x.xml"]]),
});
/** 종류마다 그것이 든 파일. 종류를 새로 더하면 여기를 채우기 전에는 타입 검사가 막는다. */
const SOURCES: Record<DroppedKind, Parts> = {
  formula: formulas,
  "formula-without-value": formulas,
  chart: dropped,
  image: dropped,
  shape: dropped,
  "chart-sheet": dropped,
  "conditional-format": dropped,
  "data-validation": dropped,
  hyperlink: dropped,
  comment: dropped,
  table: dropped,
  pivot: related("xl/worksheets/_rels/sheet1.xml.rels", "pivotTable"),
  "defined-name": dropped,
  "frozen-pane": dropped,
  "auto-filter": dropped,
  macro: dropped,
  "hidden-sheet": dropped,
  "hidden-rows": colsRows,
  "hidden-columns": colsRows,
  grouping: colsRows,
  protection: dropped,
  theme: related("xl/theme/_rels/theme1.xml.rels", "image", book({ sheets: [["시트", worksheet("<sheetData/>")]], theme: THEME_XML })),
  other: related("xl/worksheets/_rels/sheet1.xml.rels", "slicer"),
};

it.each(Object.entries(SOURCES))("받기 전에 알 수 있다: %s", async (kind, parts) => {
  const result = await readXlsx(new Blob([zipFixture(parts)]));
  expect(result.ok && getDropped(result.workbook).map((item) => item.kind)).toContain(kind);
});
