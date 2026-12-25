import { expect, it } from "vitest";
import { KIND, ensureRows, writeCell } from "../model/column-store";
import type { Workbook } from "../model/types";
import { addString } from "../model/workbook";
import { createWorkbook } from "../styles/create-workbook";
import { derive } from "../styles/derive";
import { open, save } from "./round-trip";
import { differences } from "./same-document";

const ROWS = 100_000;
// 1단계의 기준은 읽기 2초, 쓰기 3초다. CI는 느리고 다른 시험과 함께 돌아 다섯 배를 준다.
// 기준대로 재려면 다른 일이 없을 때 SHEET_PERF=1로 돌린다.
const slack = process.env.SHEET_PERF ? 1 : 5;

/** 업무 파일을 닮은 10만 행 × 20열: 숫자 10, 글자 8(되풀이 4), 날짜 1, 참거짓 1. */
function bigBook(): Workbook {
  const workbook = createWorkbook();
  const sheet = workbook.sheets[0]!;
  const date = derive(workbook.styles, 0, { numberFormat: { kind: "date" } })!;
  const money = derive(workbook.styles, 0, { numberFormat: { kind: "number", decimals: 2, comma: true } })!;
  const repeated = Array.from({ length: 50 }, (_, i) => addString(workbook, `분류-${i}`));
  ensureRows(sheet, ROWS);
  for (let r = 0; r < ROWS; r++) {
    writeCell(sheet, r, 0, KIND.number, 40_000 + (r % 6000), date);
    writeCell(sheet, r, 1, KIND.boolean, r % 3 ? 0 : 1, 0);
    for (let c = 2; c < 6; c++) writeCell(sheet, r, c, KIND.text, repeated[(r * c) % 50]!, 0);
    for (let c = 6; c < 10; c++) writeCell(sheet, r, c, KIND.text, addString(workbook, `고객 ${r}-${c} & 메모`), 0);
    for (let c = 10; c < 20; c++) writeCell(sheet, r, c, KIND.number, ((r * 7919 + c * 104_729) % 100_000_000) / 100, c % 2 ? money : 0);
  }
  for (let r = 0; r < ROWS; r += 20) sheet.merges.push({ r1: r, c1: 20, r2: r + 1, c2: 21 });
  return workbook;
}

it("10만 행 × 20열이 정한 시간 안에 왕복하고 같다", { timeout: 120_000 }, async () => {
  const workbook = bigBook();
  const start = performance.now();
  const file = await save(workbook);
  const written = performance.now();
  const again = await open(file);
  const readTime = performance.now() - written;
  expect(differences(workbook, again)).toEqual([]);
  if (process.env.SHEET_PERF) console.log(`쓰기 ${Math.round(written - start)}ms, 읽기 ${Math.round(readTime)}ms, ${file.length}바이트`);
  expect(written - start).toBeLessThan(3000 * slack);
  expect(readTime).toBeLessThan(2000 * slack);
});
