import { KIND } from "./column-store";
import { hasOverlap } from "./merges";
import type { CommandErrorCode, Sheet, Workbook } from "./types";

/** 칸 하나의 글자 수 한계(UTF-16 단위). Excel과 같고 옵션으로 바꿀 수 없다. */
export const MAX_TEXT_LENGTH = 32_767;

/** 읽기가 `corrupt`의 `detail.reason`에 싣는 값이다. */
export type DocumentProblem = "sheet-name" | "merge-overlap" | "text-too-long" | "non-finite";

/** Excel은 대소문자만 다른 이름도 같은 이름으로 본다. */
const nameKey = (name: string) => name.toLowerCase();

const isAllowedName = (name: string) =>
  name.length >= 1 && name.length <= 31 && !/[:\\/?*[\]]/.test(name) && !/^'|'$/.test(name);

/** 시트에 붙일 수 있는 이름인지 본다. `others`는 이 시트를 뺀 나머지의 이름이다. */
export function sheetNameError(
  name: string,
  others: readonly string[],
): Extract<CommandErrorCode, "invalid-sheet-name" | "duplicate-sheet-name"> | null {
  if (!isAllowedName(name)) return "invalid-sheet-name";
  return others.some((other) => nameKey(other) === nameKey(name)) ? "duplicate-sheet-name" : null;
}

/**
 * 문서가 지켜야 할 것을 보고 처음 걸린 규칙을 준다. 읽기 끝과 쓰기 앞이 같이 쓴다.
 * 그래서 읽기가 받은 문서는 고치지 않으면 쓰기도 받는다. 쓰기의 사본도 넘길 수 있게 필요한 면만 받는다.
 */
export function checkWorkbook(
  workbook: Pick<Workbook, "strings"> & { sheets: readonly Pick<Sheet, "name" | "cols" | "merges">[] },
): DocumentProblem | null {
  const { sheets, strings } = workbook;
  if (!sheets.every((sheet) => isAllowedName(sheet.name))) return "sheet-name";
  if (new Set(sheets.map((sheet) => nameKey(sheet.name))).size < sheets.length) return "sheet-name";
  if (sheets.some((sheet) => hasOverlap(sheet.merges))) return "merge-overlap";
  if (strings.some((text) => text.length > MAX_TEXT_LENGTH)) return "text-too-long";
  for (const sheet of sheets) {
    for (const col of sheet.cols) {
      if (!col) continue;
      for (let r = 0; r < col.k.length; r++) if (col.k[r] === KIND.number && !Number.isFinite(col.v[r])) return "non-finite";
    }
  }
  return null;
}
