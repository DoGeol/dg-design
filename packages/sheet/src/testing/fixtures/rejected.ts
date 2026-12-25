import { type Parts, zipFixture } from "../zip-fixture";
import { book, worksheet } from "./base";
import { cfbFixture } from "./cfb";

export interface Rejected {
  file: Uint8Array<ArrayBuffer>;
  /** `ReadErrorCode` */
  code: "not-xlsx" | "encrypted" | "corrupt" | "too-large" | "unsupported-format";
  /** 읽기 끝 문서 검사가 걸러야 할 때의 `detail.reason`. */
  reason?: "sheet-name" | "merge-overlap" | "text-too-long" | "non-finite";
  /** 이 한계로 읽어야 걸린다. 기본 한계로 걸리는 견본은 너무 커서 넣지 않는다. */
  maxUncompressedBytes?: number;
}

const SHEET = "xl/worksheets/sheet1.xml";
const cell = (xml: string) => worksheet(`<sheetData><row r="1">${xml}</row></sheetData>`);
const one = (xml: string, name = "시트") => book({ sheets: [[name, xml]] });
const good = one(cell(`<c r="A1"><v>1</v></c>`));

/** 견본 10. Strict 네임스페이스와 ISO 날짜 칸. */
export const strict: Parts = Object.fromEntries(
  Object.entries(one(cell(`<c r="A1"><v>1</v></c><c r="B1" t="d"><v>2026-12-24T00:00:00</v></c>`))).map(([path, xml]) => [
    path,
    String(xml)
      .replaceAll("http://schemas.openxmlformats.org/spreadsheetml/2006/main", "http://purl.oclc.org/ooxml/spreadsheetml/main")
      .replaceAll(
        "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
        "http://purl.oclc.org/ooxml/officeDocument/relationships",
      )
      .replace("<workbook ", `<workbook conformance="strict" `),
  ]),
);

const { "[Content_Types].xml": _types, ...withoutTypes } = good;
const zipped = zipFixture(good);
const bomb = cell(`<c r="A1"><v>1</v></c>`).replace("<sheetData>", `<sheetData>${" ".repeat(8 << 20)}`);

/** 견본 10과 11. 이름 → 파일과 나와야 할 오류. */
export const REJECTED: Record<string, Rejected> = {
  strict: { file: zipFixture(strict), code: "unsupported-format" },
  "빈 파일": { file: new Uint8Array(), code: "not-xlsx" },
  "zip이 아님": { file: new TextEncoder().encode("이름,금액\n사과,1000\n"), code: "not-xlsx" },
  "옛 xls": { file: cfbFixture(["Workbook"]), code: "not-xlsx" },
  "암호가 걸림": { file: cfbFixture(["EncryptionInfo", "EncryptedPackage"]), code: "encrypted" },
  "[Content_Types].xml 없음": { file: zipFixture(withoutTypes), code: "not-xlsx" },
  "잘린 zip": { file: zipped.slice(0, zipped.length >> 1), code: "corrupt" },
  "서식 번호가 범위 밖": { file: zipFixture(one(cell(`<c r="A1" s="9"><v>1</v></c>`))), code: "corrupt" },
  "문자열 번호가 범위 밖": { file: zipFixture(one(cell(`<c r="A1" t="s"><v>0</v></c>`))), code: "corrupt" },
  "압축 폭탄": { file: zipFixture({ ...good, [SHEET]: bomb }), code: "too-large", maxUncompressedBytes: 1 << 20 },
  "푼 크기를 속인 압축 폭탄": {
    file: zipFixture({ ...good, [SHEET]: { data: bomb, size: 100 } }),
    code: "too-large",
    maxUncompressedBytes: 1 << 20,
  },
  "CRC가 틀림": { file: zipFixture({ ...good, [SHEET]: { data: String(good[SHEET]), crc: 1 } }), code: "corrupt" },
  "겹친 병합": {
    file: zipFixture(
      one(worksheet(`<sheetData/><mergeCells count="2"><mergeCell ref="A1:B2"/><mergeCell ref="B2:C3"/></mergeCells>`)),
    ),
    code: "corrupt",
    reason: "merge-overlap",
  },
  "유한하지 않은 숫자": {
    file: zipFixture(one(cell(`<c r="A1"><v>1E999</v></c>`))),
    code: "corrupt",
    reason: "non-finite",
  },
  "32,768자 글자": {
    file: zipFixture(one(cell(`<c r="A1" t="inlineStr"><is><t>${"가".repeat(32768)}</t></is></c>`))),
    code: "corrupt",
    reason: "text-too-long",
  },
  "금지 글자가 든 시트 이름": {
    file: zipFixture(one(cell(`<c r="A1"><v>1</v></c>`), "2026/12")),
    code: "corrupt",
    reason: "sheet-name",
  },
};
