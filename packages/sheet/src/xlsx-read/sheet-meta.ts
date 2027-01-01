import { MAX_COLS, MAX_ROWS, parseRange } from "../model/address";
import { fitTable } from "../model/sheet";
import { MAX_COL_WIDTH, MAX_ROW_HEIGHT, contentCells, exceedsPixels } from "../model/size";
import type { DroppedKind, Sheet, Workbook } from "../model/types";
import { decodeUtf8, readAttr } from "../xml/decode";
import { CLOSE, TEXT, type XmlScanner, type XmlToken } from "../xml/scan";
import { type SheetPart, type Source, Tally, booleanAttr, corrupt, countSheetRelations, numberAttr, scanPart, tooLarge } from "./package";
import { CellReader, checkFormat } from "./sheet-cells";

/** `<worksheet>` 바로 아래에서 세는 것. */
const SECTIONS = new Map<string, DroppedKind>([
  ["sheetProtection", "protection"],
  ["protectedRanges", "protection"],
  ["autoFilter", "auto-filter"],
  ["picture", "image"],
]);
/** 그 안에서 하나씩 세는 것. */
const ITEMS = new Map<string, DroppedKind>([
  ["cfRule", "conditional-format"],
  ["dataValidation", "data-validation"],
  ["hyperlink", "hyperlink"],
  ["tablePart", "table"],
]);
/** 읽는 것, 해가 없어 세지 않는 것(인쇄·발음·보기·계산 흔적), 안쪽이나 관계로 세는 것. */
const QUIET_SECTIONS = new Set(
  (
    "sheetPr dimension sheetViews sheetFormatPr cols mergeCells sheetCalcPr phoneticPr printOptions pageMargins pageSetup " +
    "headerFooter rowBreaks colBreaks conditionalFormatting dataValidations hyperlinks tableParts drawing drawingHF legacyDrawing legacyDrawingHF"
  ).split(" "),
);

/** `<sheetData>` 밖을 읽는다. 안쪽은 `CellReader`에 넘긴다. */
class SheetReader {
  readonly cells: CellReader;
  private inData = false;
  /** 시트 바로 아래 요소의 깊이. `AlternateContent`와 `Choice`는 없는 셈 치므로 그만큼 깊어진다. */
  private base = 2;
  /** 통째로 건너뛰는 요소의 깊이. */
  private skipped = 0;
  private section = "";
  private hiddenCols = 0;
  private groupedCols = 0;
  private rowsHidden = false;

  constructor(
    private readonly workbook: Workbook,
    private readonly sheet: Sheet,
    private readonly tally: Tally,
    private readonly maxCells: number,
  ) {
    this.cells = new CellReader(workbook, sheet, maxCells);
  }

  token(x: XmlScanner, token: XmlToken): void {
    const { depth } = x;
    if (this.inData) {
      if (depth > 2) this.cells.token(x, token);
      else if (token === CLOSE) this.inData = false;
    } else if (token === TEXT) return;
    else if (token === CLOSE) {
      if (depth === this.skipped) this.skipped = 0;
      else if (depth === this.base - 1 && depth > 1) this.base--;
    } else if (!this.skipped && depth >= this.base) this.open(x, depth - this.base);
  }

  private open(x: XmlScanner, level: number): void {
    const name = decodeUtf8(x.buf.subarray(x.start, x.end));
    if (level === 0) {
      this.section = name;
      if (name === "AlternateContent" || name === "Choice") this.base++;
      else if (name === "Fallback") this.skipped = x.depth;
      else if (name === "sheetData" && x.depth === 2) this.inData = true;
      // 끈 보호도 적어 두는 도구가 있다.
      else if (name === "sheetProtection" && !booleanAttr(x, "sheet")) return;
      else if (SECTIONS.has(name)) this.tally.add(SECTIONS.get(name)!);
      else if (!QUIET_SECTIONS.has(name)) this.tally.add("other", 1, name);
      if (name === "sheetFormatPr") this.readDefaults(x);
    } else if (level === 1) {
      if (this.section === "cols") this.readCol(x);
      else if (this.section === "mergeCells") this.readMerge(x);
      else if (ITEMS.has(name)) this.tally.add(ITEMS.get(name)!);
    } else if (level === 2 && this.section === "sheetViews" && name === "pane") {
      // 나누기만 한 창은 보기 설정이라 세지 않는다.
      if (readAttr(x, "state")?.startsWith("frozen")) this.tally.add("frozen-pane");
    }
  }

  private readDefaults(x: XmlScanner): void {
    const height = numberAttr(x, "defaultRowHeight");
    const width = numberAttr(x, "defaultColWidth");
    const base = numberAttr(x, "baseColWidth");
    if (height > 0) this.sheet.defaultRowHeight = Math.min(height, MAX_ROW_HEIGHT);
    this.sheet.isDefaultRowHeightCustom = booleanAttr(x, "customHeight");
    if (width > 0) this.sheet.defaultColWidth = Math.min(width, MAX_COL_WIDTH);
    if (Number.isInteger(base) && base > 0) this.sheet.baseColWidth = Math.min(base, MAX_COL_WIDTH);
    this.rowsHidden = booleanAttr(x, "zeroHeight");
  }

  private readCol(x: XmlScanner): void {
    const min = numberAttr(x, "min");
    const max = numberAttr(x, "max");
    if (!(Number.isInteger(min) && Number.isInteger(max) && min >= 1 && min <= max && max <= MAX_COLS)) throw corrupt("column-range");
    const width = numberAttr(x, "width");
    // 너비 0도 숨긴 것이다. 펼치면 기본 너비가 된다.
    this.sheet.colWidth.fill(width > 0 ? Math.min(width, MAX_COL_WIDTH) : NaN, min - 1, max);
    this.sheet.colFormat.fill(checkFormat(this.workbook, numberAttr(x, "style")), min - 1, max);
    if (width === 0 || booleanAttr(x, "hidden")) this.hiddenCols += max - min + 1;
    if (numberAttr(x, "outlineLevel") > 0) this.groupedCols += max - min + 1;
  }

  private readMerge(x: XmlScanner): void {
    const range = parseRange(readAttr(x, "ref") ?? "");
    if (!range) throw corrupt("merge-range");
    if (range.r1 === range.r2 && range.c1 === range.c2) return;
    // 병합마다 두 칸은 덮는다. 겹친 것은 다 읽은 뒤에야 걸러지므로 그 전에 끊는다.
    if (this.sheet.merges.push(range) * 2 > this.maxCells) throw tooLarge("cells");
  }

  /** 다 훑은 뒤에 센 것을 옮긴다. */
  finish(): void {
    const { cells, tally } = this;
    tally.add("formula", cells.formulas);
    tally.add("formula-without-value", cells.formulasWithoutValue);
    // `zeroHeight`면 파일에 적히지 않은 행이 모두 숨어 있다.
    tally.add("hidden-rows", cells.hiddenRows + (this.rowsHidden ? MAX_ROWS - cells.rows : 0));
    tally.add("hidden-columns", this.hiddenCols);
    tally.add("grouping", cells.groupedRows + this.groupedCols);
  }
}

/** 시트 하나를 읽어 채운다. 쓴 칸 수(행 × 열)를 돌려준다. */
export async function readSheet(
  source: Source,
  part: SheetPart,
  sheet: Sheet,
  workbook: Workbook,
  maxCells: number,
): Promise<number> {
  const tally = new Tally(sheet.id);
  if (part.hidden) tally.add("hidden-sheet");
  const reader = new SheetReader(workbook, sheet, tally, maxCells);
  await scanPart(source, part.entry, "worksheet", (x, token) => reader.token(x, token));
  reader.finish();
  await countSheetRelations(source, part.path, tally);
  sheet.dropped = tally.items;

  const cells = contentCells(sheet);
  if (cells > maxCells) throw tooLarge("cells");
  fitTable(sheet);
  for (const [row, height] of reader.cells.heights) if (row < sheet.rowCount) sheet.rowHeight[row] = height;
  if (exceedsPixels(sheet)) throw tooLarge("pixels");
  return cells;
}

/**
 * 병합에 덮인 칸의 값을 지운다. Excel에서도 보이지 않던 값이라, 병합을 풀 때 갑자기 나오지 않게 한다.
 * 겹친 병합을 걸러 낸 뒤에 부른다. 안 그러면 같은 칸을 병합 수만큼 다시 훑는다.
 */
export function clearCovered(sheet: Sheet): void {
  let count = 0;
  for (const { r1, c1, r2, c2 } of sheet.merges) {
    for (let c = c1; c <= c2; c++) {
      const col = sheet.cols[c];
      if (!col) continue;
      for (let r = c === c1 ? r1 + 1 : r1; r <= r2; r++) {
        if (!col.k[r]) continue;
        col.k[r] = 0;
        col.v[r] = 0;
        count++;
      }
    }
  }
  if (count) sheet.dropped.push({ kind: "other", count, sheetId: sheet.id, name: "mergeCell" });
}
