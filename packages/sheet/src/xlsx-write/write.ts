import { MAX_COLS, MAX_ROWS } from "../model/address";
import { type DocumentProblem, checkWorkbook } from "../model/check";
import { contentSize } from "../model/sheet";
import type { Fail, Ok, Sheet, Workbook, WriteErrorCode } from "../model/types";
import { serializeStyles } from "../styles/serialize";
import { decodeUtf8 } from "../xml/decode";
import { createPace } from "../zip/pace";
import { type ZipPart, writeZip } from "../zip/zip-write";
import { type WorkbookPart, contentTypesXml, rootRelsXml, workbookRelsXml, workbookXml } from "./package";
import { type SheetCopy, sheetPieces } from "./sheet";
import { collectStrings, stringPieces } from "./strings";

function copySheet(sheet: Sheet): SheetCopy {
  const size = contentSize(sheet);
  return {
    name: sheet.name,
    size,
    cols: sheet.cols
      .slice(0, size.cols)
      .map((col) => col && { v: col.v.slice(0, size.rows), k: col.k.slice(0, size.rows), s: col.s.slice(0, size.rows) }),
    rowHeight: sheet.rowHeight.slice(0, Math.max(size.rows, sheet.rowCount)),
    rowFormat: sheet.rowFormat.slice(0, size.rows),
    colWidth: sheet.colWidth.slice(),
    colFormat: sheet.colFormat.slice(),
    defaultRowHeight: sheet.defaultRowHeight,
    isDefaultRowHeightCustom: sheet.isDefaultRowHeightCustom,
    defaultColWidth: sheet.defaultColWidth,
    baseColWidth: sheet.baseColWidth,
    merges: sheet.merges.map((merge) => ({ ...merge })),
  };
}

function findProblem(sheets: SheetCopy[], strings: string[]): DocumentProblem | "no-sheet" | "sheet-size" | null {
  if (!sheets.length) return "no-sheet";
  // 병합 겹침 검사는 한계 안의 병합만 볼 수 있어 크기를 먼저 본다.
  if (sheets.some(({ size }) => size.rows > MAX_ROWS || size.cols > MAX_COLS)) return "sheet-size";
  return checkWorkbook({ sheets, strings });
}

/** 문서를 xlsx로 쓴다. 부른 때의 문서를 쓰므로, 받는 도중에 고친 것은 들어가지 않는다. */
export async function writeXlsx(
  workbook: Workbook,
  options: { onProgress?: (fraction: number) => void } = {},
): Promise<Ok<{ blob: Blob }> | Fail<WriteErrorCode>> {
  const { onProgress } = options;
  const pace = createPace(onProgress);
  try {
    // 첫 await 앞에서 사본을 뜬다. 양보하는 사이에 편집이 문서를 제자리에서 고친다.
    // 문자열 표와 리치 원문은 덧붙이기만 하고 테마는 바뀌지 않아 참조로 든다.
    const sheets = workbook.sheets.map(copySheet);
    const stylesXml = serializeStyles(workbook.styles);
    const { strings, richStrings, themeXml, date1904 } = workbook;

    const reason = findProblem(sheets, strings);
    if (reason) return { ok: false, code: "invalid-document", detail: { reason } };
    await pace.tick();

    const used = await collectStrings(sheets, { strings, richStrings }, pace);
    await pace.tick();

    const total = sheets.reduce((sum, { size, rowHeight }) => sum + rowHeight.length * size.cols, used.tableIds.length);
    let done = 0;
    function* tracked(pieces: Iterable<string>, weight: number): Generator<string> {
      for (const piece of pieces) {
        yield piece;
        done += weight;
        pace.fraction = done / total;
      }
    }

    const sheetPaths = sheets.map((_, i) => `worksheets/sheet${i + 1}.xml`);
    const listed: WorkbookPart[] = sheetPaths.map((path) => ["worksheet", path]);
    listed.push(["styles", "styles.xml"]);
    if (themeXml) listed.push(["theme", "theme/theme1.xml"]);
    if (used.cells) listed.push(["sharedStrings", "sharedStrings.xml"]);

    // Excel은 [Content_Types].xml을 맨 앞에 둔다.
    const parts: ZipPart[] = [
      { name: "[Content_Types].xml", pieces: [contentTypesXml(listed)] },
      { name: "_rels/.rels", pieces: [rootRelsXml()] },
      { name: "xl/workbook.xml", pieces: [workbookXml(sheets.map(({ name }) => name), date1904)] },
      { name: "xl/_rels/workbook.xml.rels", pieces: [workbookRelsXml(listed)] },
      ...sheets.map((sheet, i) => ({
        name: `xl/${sheetPaths[i]}`,
        pieces: tracked(sheetPieces(sheet, used.fileIds, i === 0), sheet.size.cols),
      })),
      { name: "xl/styles.xml", pieces: [stylesXml] },
    ];
    if (themeXml) parts.push({ name: "xl/theme/theme1.xml", pieces: [decodeUtf8(themeXml)] });
    if (used.cells) parts.push({ name: "xl/sharedStrings.xml", pieces: tracked(stringPieces(used, { strings, richStrings }), 1) });

    const result = await writeZip(parts, pace);
    if (result.ok) onProgress?.(1);
    return result;
  } finally {
    pace.close();
  }
}
