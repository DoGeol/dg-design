import { KIND } from "../model/column-store";
import type { Sheet, Workbook } from "../model/types";
import { textElement } from "../xml/encode";
import type { Pace } from "../zip/pace";
import { MAIN_NS, XML_HEAD } from "./package";

type StringTable = Pick<Workbook, "strings" | "richStrings">;

export interface UsedStrings {
  /** 문자열 표의 번호 → 파일의 번호. 쓰이지 않으면 -1. */
  fileIds: Int32Array;
  /** 파일의 번호 → 문자열 표의 번호. */
  tableIds: number[];
  /** 글자 칸의 수. */
  cells: number;
}

/** 칸이 가리키는 글자만 새로 번호를 매긴다. 지운 칸의 글자가 파일에 남지 않게 쓸 때마다 다시 한다. */
export async function collectStrings(
  sheets: readonly Pick<Sheet, "cols">[],
  { strings, richStrings }: StringTable,
  pace: Pick<Pace, "tick">,
): Promise<UsedStrings> {
  const fileIds = new Int32Array(strings.length).fill(-1);
  const tableIds: number[] = [];
  const byText = new Map<string, number>();
  let cells = 0;
  for (const { cols } of sheets) {
    for (const col of cols) {
      if (!col) continue;
      const { k, v } = col;
      for (let r = 0; r < k.length; r++) {
        if (r % 4096 === 0) await pace.tick();
        if (k[r] !== KIND.text) continue;
        cells++;
        const id = v[r]!;
        if (fileIds[id]! >= 0) continue;
        // 리치 글자는 합치지 않는다. 평문이 같은 칸과 합치면 부분 서식이 사라진다.
        const text = strings[id]!;
        const isRich = richStrings.has(id);
        let fileId = isRich ? undefined : byText.get(text);
        if (fileId === undefined) {
          fileId = tableIds.push(id) - 1;
          if (!isRich) byText.set(text, fileId);
        }
        fileIds[id] = fileId;
      }
    }
  }
  return { fileIds, tableIds, cells };
}

/** sharedStrings.xml */
export function* stringPieces({ tableIds, cells }: UsedStrings, { strings, richStrings }: StringTable): Generator<string> {
  yield `${XML_HEAD}<sst xmlns="${MAIN_NS}" count="${cells}" uniqueCount="${tableIds.length}">`;
  for (const id of tableIds) yield `<si>${richStrings.get(id) ?? textElement(strings[id]!)}</si>`;
  yield "</sst>";
}
