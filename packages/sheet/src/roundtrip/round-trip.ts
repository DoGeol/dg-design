import { expect } from "vitest";
import type { Workbook } from "../model/types";
import { checkPackage } from "../testing/check-package";
import { getDropped, readXlsx } from "../xlsx-read/read";
import { writeXlsx } from "../xlsx-write/write";
import { differences } from "./same-document";

export async function open(file: Uint8Array<ArrayBuffer>): Promise<Workbook> {
  const result = await readXlsx(new Blob([file]));
  if (!result.ok) throw new Error(JSON.stringify(result));
  return result.workbook;
}

export async function save(workbook: Workbook, onProgress?: (fraction: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  const result = await writeXlsx(workbook, { onProgress });
  if (!result.ok) throw new Error(JSON.stringify(result));
  return new Uint8Array(await result.blob.arrayBuffer());
}

/**
 * 쓰고 다시 읽어 같은 문서인지 본다. 쓴 파일은 검사기에도 건다.
 * `sourceStyles`에 원본의 styles.xml을 주면 원본 서식이 글자 그대로 남았는지도 본다.
 */
export async function roundTrip(workbook: Workbook, sourceStyles?: string): Promise<{ file: Uint8Array<ArrayBuffer>; again: Workbook }> {
  const file = await save(workbook);
  expect(checkPackage(file, { sourceStyles })).toEqual([]);
  const again = await open(file);
  expect(differences(workbook, again)).toEqual([]);
  expect(getDropped(again)).toEqual([]);
  return { file, again };
}
