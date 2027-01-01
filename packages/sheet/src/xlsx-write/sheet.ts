import { columnName, rangeName } from "../model/address";
import { ERROR_NAMES, KIND } from "../model/column-store";
import { defaultWidth } from "../model/size";
import type { Sheet } from "../model/types";
import { MAIN_NS, XML_HEAD } from "./package";

/** 받기를 부른 때의 시트. `cols`와 `rowFormat`은 내용이 있는 행까지, `rowHeight`는 표 끝까지 담는다. */
export interface SheetCopy
  extends Pick<
    Sheet,
    | "name"
    | "cols"
    | "rowHeight"
    | "rowFormat"
    | "colWidth"
    | "colFormat"
    | "defaultRowHeight" | "isDefaultRowHeightCustom"
    | "defaultColWidth"
    | "baseColWidth"
    | "merges"
  > {
  /** 내용의 크기. 병합까지 담아 `cols`보다 클 수 있다. */
  size: { rows: number; cols: number };
}

/** 너비와 서식이 같은 이웃 열을 한 범위로 묶는다. */
function colsXml(sheet: SheetCopy): string {
  const { colWidth, colFormat } = sheet;
  let xml = "";
  for (let from = 0, to = 0; from < colWidth.length; from = to) {
    const width = colWidth[from]!;
    const format = colFormat[from]!;
    // NaN(기본 너비)끼리도 같다고 보려면 Object.is여야 한다.
    for (to = from + 1; to < colWidth.length && Object.is(colWidth[to], width) && colFormat[to] === format; ) to++;
    const isDefault = Number.isNaN(width);
    if (isDefault && !format) continue;
    // 서식만 있는 열에도 너비를 적는다. Excel이 쓴 파일이 모두 그렇고, 빠지면 0으로 읽는 프로그램이 있을 수 있다.
    xml += `<col min="${from + 1}" max="${to}" width="${isDefault ? defaultWidth(sheet) : width}"${isDefault ? "" : ' customWidth="1"'}${format ? ` style="${format}"` : ""}/>`;
  }
  return xml && `<cols>${xml}</cols>`;
}

function valueXml(kind: number, value: number, fileIds: Int32Array): string {
  switch (kind) {
    case KIND.number:
      return `><v>${String(value).replace("e", "E")}</v></c>`;
    case KIND.text:
      return ` t="s"><v>${fileIds[value]}</v></c>`;
    case KIND.boolean:
      return ` t="b"><v>${value}</v></c>`;
    case KIND.error:
      return ` t="e"><v>${ERROR_NAMES[value]}</v></c>`;
    default:
      return "/>";
  }
}

/** 시트 XML. 줄마다 한 조각이다. `fileIds`는 문자열 표의 번호 → 파일의 번호. */
export function* sheetPieces(sheet: SheetCopy, fileIds: Int32Array, isFirst: boolean): Generator<string> {
  const { size, rowHeight, rowFormat, merges, defaultColWidth, baseColWidth } = sheet;
  const dimension = rangeName({ r1: 0, c1: 0, r2: Math.max(size.rows, 1) - 1, c2: Math.max(size.cols, 1) - 1 });
  yield `${XML_HEAD}<worksheet xmlns="${MAIN_NS}"><dimension ref="${dimension}"/><sheetViews><sheetView${isFirst ? ' tabSelected="1"' : ""} workbookViewId="0"/></sheetViews><sheetFormatPr baseColWidth="${baseColWidth}"${defaultColWidth === null ? "" : ` defaultColWidth="${defaultColWidth}"`} defaultRowHeight="${sheet.defaultRowHeight}"${sheet.isDefaultRowHeightCustom ? ' customHeight="1"' : ""}/>${colsXml(sheet)}<sheetData>`;

  const cols = sheet.cols.flatMap((col, c) => (col ? [{ ...col, name: columnName(c) }] : []));
  for (let r = 0; r < rowHeight.length; r++) {
    let cells = "";
    for (const { name, k, v, s } of cols) {
      const kind = k[r]!;
      const format = s[r]!;
      if (!kind && !format) continue;
      cells += `<c r="${name}${r + 1}"${format ? ` s="${format}"` : ""}${valueXml(kind, v[r]!, fileIds)}`;
    }
    const height = rowHeight[r];
    const format = rowFormat[r];
    if (!cells && !height && !format) continue;
    yield `<row r="${r + 1}"${format ? ` s="${format}" customFormat="1"` : ""}${height ? ` ht="${height}" customHeight="1"` : ""}>${cells}</row>`;
  }
  yield "</sheetData>";

  if (merges.length) {
    yield `<mergeCells count="${merges.length}">`;
    for (const merge of merges) yield `<mergeCell ref="${rangeName(merge)}"/>`;
    yield "</mergeCells>";
  }
  yield "</worksheet>";
}
