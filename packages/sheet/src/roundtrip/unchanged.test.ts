import { describe, expect, it } from "vitest";
import { ERROR_NAMES, KIND, readCell } from "../model/column-store";
import { formatValue } from "../numfmt/format";
import { resolveFormat } from "../styles/resolve";
import { READABLE } from "../testing/fixtures";
import { sales } from "../testing/fixtures/sales";
import { type Parts, unzipFixture, zipFixture } from "../testing/zip-fixture";
import { open, roundTrip, save } from "./round-trip";
import { NUMBERS, TEXTS, sampleBook } from "./sample-book";

const textOf = (file: Uint8Array, path: string) =>
  new TextDecoder().decode(unzipFixture(file).find(({ name }) => name === path)!.data);

describe("고치지 않고 받은 파일을 다시 읽으면 같다", () => {
  it.each(Object.entries<Parts>({ ...READABLE, sales }))("견본 %s", async (_, parts) => {
    const workbook = await open(zipFixture(parts));
    const { file, again } = await roundTrip(workbook, String(parts["xl/styles.xml"]));
    const sizes = ({ sheets }: typeof workbook) => sheets.map(({ rowCount, colCount }) => [rowCount, colCount]);
    expect(sizes(again)).toEqual(sizes(workbook));
    // 두 번째부터는 바이트까지 같다
    expect(Buffer.compare(await save(again), file)).toBe(0);
  });

  it("값의 종류, 서식, 병합, 줄 크기를 한 벌 담은 새 문서", async () => {
    const { again } = await roundTrip(sampleBook());
    const sheet = again.sheets[0]!;
    expect(NUMBERS.map((_, r) => readCell(sheet, r, 0).v)).toEqual(NUMBERS);
    expect(TEXTS.map((_, r) => again.strings[readCell(sheet, r, 1).v])).toEqual(TEXTS);
    expect(ERROR_NAMES.map((_, r) => ERROR_NAMES[readCell(sheet, r, 2).v])).toEqual(ERROR_NAMES);
  });
});

it("수식 칸은 저장된 값으로 남고 수식은 없다", async () => {
  const { file, again } = await roundTrip(await open(zipFixture(READABLE.formulas)));
  for (const { name, data } of unzipFixture(file)) expect(new TextDecoder().decode(data), name).not.toMatch(/<f[\s/>]|calcChain/);
  const cells = [0, 1, 2, 3, 4, 5, 6].map((r) => readCell(again.sheets[0]!, r, 1));
  expect(cells.map(({ k }) => k)).toEqual([KIND.number, KIND.text, KIND.boolean, KIND.error, KIND.number, KIND.number, KIND.empty]);
  expect(cells.map(({ k, v }) => (k === KIND.text ? again.strings[v] : k === KIND.error ? ERROR_NAMES[v] : v))).toEqual([
    6,
    "합계",
    1,
    "#DIV/0!",
    2,
    4,
    0,
  ]);
});

it("해석하지 못하는 숫자 형식도 코드가 그대로 남는다", async () => {
  const code = `[DBNum1][$-412]General"원"`;
  const parts: Parts = {
    ...READABLE.excel2016,
    "xl/styles.xml": String(READABLE.excel2016["xl/styles.xml"]).replace("yyyy\\-mm\\-dd", code.replaceAll('"', "&quot;")),
  };
  const { file, again } = await roundTrip(await open(zipFixture(parts)), String(parts["xl/styles.xml"]));
  expect(textOf(file, "xl/styles.xml")).toContain(`formatCode="${code.replaceAll('"', "&quot;")}"`);
  expect(resolveFormat(again.styles, 1).numberFormat.code).toBe(code);
  expect(formatValue(46380, code, false)).toBe("46380");
});
