import { MAX_COLS, MAX_ROWS } from "../model/address";
import { ERROR_NAMES, KIND, ensureRows, writeCell } from "../model/column-store";
import { MAX_ROW_HEIGHT } from "../model/size";
import type { Sheet, Workbook } from "../model/types";
import { addString } from "../model/workbook";
import { ownFormat } from "../styles/derive";
import { decodeUtf8, decodeXString, readNumber, readText } from "../xml/decode";
import { CLOSE, OPEN, TEXT, type XmlScanner, type XmlToken } from "../xml/scan";
import { dateFormat, parseIsoDate } from "./iso-date";
import { ReadError, booleanAttr, corrupt, numberAttr, tooLarge } from "./package";
import { StringItem } from "./strings";

// worksheet 1 · sheetData 2
const ROW = 3;
const CELL = 4;
const FIELD = 5;

/** 서식 번호가 표 안에 있는지 본다. 없는 속성(NaN)은 0이다. */
export function checkFormat(workbook: Workbook, id: number): number {
  if (Number.isNaN(id)) return 0;
  // 읽는 동안 `ownFormat`이 덧붙인 번호는 파일이 쓸 수 있는 번호가 아니다. 목록이 빈 파일의 0번은 받는다.
  if (Number.isInteger(id) && id >= 0 && id < Math.max(workbook.styles.cellXfs.length, 1)) return id;
  throw corrupt("style-index");
}

/** `<sheetData>` 안쪽의 토큰을 받아 시트에 칸과 행을 채운다. */
export class CellReader {
  formulas = 0;
  formulasWithoutValue = 0;
  rows = 0;
  hiddenRows = 0;
  groupedRows = 0;
  /** 행 → 높이(pt). 표의 크기가 정해진 뒤에 표 안의 것만 옮긴다. */
  readonly heights = new Map<number, number>();

  // 지금까지 나온 가장 먼 행과 열의 수
  private rowEnd = 0;
  private colEnd = 1;

  private row = -1;
  private col = -1;
  private format = 0;
  private type = "n";
  private formula = false;
  /** `<v>`가 있다. */
  private hasValue = false;
  /** `<v>` 안에 글자가 있다. */
  private hasText = false;
  private inValue = false;
  private number = 0;
  private text = "";
  private inline = false;
  private readonly item = new StringItem(6);

  constructor(
    private readonly workbook: Workbook,
    private readonly sheet: Sheet,
    private readonly maxCells: number,
  ) {}

  token(x: XmlScanner, token: XmlToken): void {
    const { depth } = x;
    if (depth > FIELD) {
      if (this.inline) this.item.token(x, token);
    } else if (depth === FIELD) {
      if (token === TEXT) {
        if (this.inValue) this.readValue(x);
      } else if (token === OPEN) {
        if (x.is("v")) this.inValue = this.hasValue = true;
        else if (x.is("f")) this.formula = true;
        else if (x.is("is")) this.inline = true;
      } else this.inValue = false;
    } else if (depth === CELL) {
      if (token === OPEN) this.openCell(x);
      else if (token === CLOSE && x.is("c")) this.closeCell();
    } else if (depth === ROW && token === OPEN && x.is("row")) this.openRow(x);
  }

  private openRow(x: XmlScanner): void {
    this.row = x.seekAttr("r") ? readNumber(x.buf, x.valueStart, x.valueEnd) - 1 : this.row + 1;
    this.col = -1;
    if (!(Number.isInteger(this.row) && this.row >= 0 && this.row < MAX_ROWS)) throw corrupt("cell-ref");
    this.rows++;
    // 숨긴 행은 펼친다. 높이 0으로 숨긴 행은 기본 높이로 돌아간다.
    if (booleanAttr(x, "hidden")) this.hiddenRows++;
    if (numberAttr(x, "outlineLevel") > 0) this.groupedRows++;
    const height = numberAttr(x, "ht");
    if (height > 0) this.heights.set(this.row, Math.min(height, MAX_ROW_HEIGHT));
    const format = booleanAttr(x, "customFormat") ? checkFormat(this.workbook, numberAttr(x, "s")) : 0;
    if (format === 0) return;
    this.reach(this.row, 0);
    ensureRows(this.sheet, this.row + 1);
    this.sheet.rowFormat[this.row] = format;
  }

  private openCell(x: XmlScanner): void {
    if (x.seekAttr("r")) this.readRef(x.buf, x.valueStart, x.valueEnd);
    else if (++this.col >= MAX_COLS) throw corrupt("cell-ref");
    this.format = x.seekAttr("s") ? checkFormat(this.workbook, readNumber(x.buf, x.valueStart, x.valueEnd)) : 0;
    if (!x.seekAttr("t")) this.type = "n";
    // 칸마다 오는 곳이다. 한 글자는 풀지 않고 바로 만든다.
    else if (x.valueEnd - x.valueStart === 1) this.type = String.fromCharCode(x.buf[x.valueStart]!);
    else this.type = decodeUtf8(x.buf.subarray(x.valueStart, x.valueEnd));
    this.formula = this.hasValue = this.hasText = this.inline = false;
    this.text = "";
  }

  /** `B12` 꼴의 자리. 행에 적힌 번호보다 칸의 자리를 믿는다(행에 번호를 안 적는 도구가 있다). */
  private readRef(b: Uint8Array, start: number, end: number): void {
    let i = start;
    let col = 0;
    let row = 0;
    for (; i < end && b[i]! >= 65 && b[i]! <= 90; i++) col = col * 26 + b[i]! - 64;
    for (; i < end && b[i]! >= 48 && b[i]! <= 57; i++) row = row * 10 + b[i]! - 48;
    if (i < end || col < 1 || col > MAX_COLS || row < 1 || row > MAX_ROWS) throw corrupt("cell-ref");
    this.row = row - 1;
    this.col = col - 1;
  }

  private readValue(x: XmlScanner): void {
    if (this.type !== "n" && this.type !== "s") this.text += readText(x);
    // 숫자는 글자로 바꾸지 않고 바로 읽는다. 주석이 숫자를 가르는 파일은 받지 않는다.
    else if (this.hasText) throw corrupt("cell-value");
    else this.number = readNumber(x.buf, x.start, x.end);
    this.hasText = true;
  }

  private closeCell(): void {
    let kind: number = KIND.empty;
    let value = 0;
    const setText = (text: string) => {
      kind = KIND.text;
      value = addString(this.workbook, decodeXString(text));
    };
    if (this.inline) {
      kind = KIND.text;
      value = this.item.store(this.workbook);
    } else if (this.type === "str") {
      // 빈 글자를 돌려준 수식은 빈 칸이 아니라 빈 글자다.
      if (this.hasValue) setText(this.text);
    } else if (this.hasText) {
      value = this.number;
      if (this.type === "n") kind = KIND.number;
      else if (this.type === "s") {
        kind = KIND.text;
        if (!(Number.isInteger(value) && value >= 0 && value < this.workbook.strings.length)) throw corrupt("string-index");
      } else if (this.type === "b") {
        kind = KIND.boolean;
        value = ["0", "1", "false", "true"].indexOf(this.text.trim()) % 2;
        if (value < 0) throw corrupt("cell-value");
      } else if (this.type === "e") {
        kind = KIND.error;
        value = ERROR_NAMES.indexOf(this.text);
        // 번호가 없는 오류 이름은 보이는 글자라도 남긴다.
        if (value < 0) setText(this.text);
      } else if (this.type === "d") {
        const date = parseIsoDate(this.text, this.workbook.date1904);
        const format = date && dateFormat(this.workbook.styles, this.format, date.code);
        if (date && format !== null) {
          kind = KIND.number;
          value = date.serial;
          this.format = format;
        } else setText(this.text);
      } else throw new ReadError("unsupported-format", { reason: "cell-type" });
    }
    if (this.formula) {
      this.formulas++;
      if (kind === KIND.empty) this.formulasWithoutValue++;
    }
    const format = kind ? this.format : ownFormat(this.workbook.styles, this.sheet, this.row, this.col, this.format);
    if (kind === KIND.empty && format === 0) return;
    // 표의 끝 칸까지 기본 서식의 빈 칸을 적는 도구가 있다. 그 칸 때문에 파일을 거절하지는 않는다.
    if (kind === KIND.empty && this.format === 0 && !this.fits(this.row, this.col)) return;
    this.reach(this.row, this.col);
    writeCell(this.sheet, this.row, this.col, kind, value, format);
  }

  private fits(row: number, col: number): boolean {
    return Math.max(this.rowEnd, row + 1) * Math.max(this.colEnd, col + 1) <= this.maxCells;
  }

  /** 자리를 잡기 전에 본다. 끝 칸 하나만 든 작은 파일이 수십 GB를 잡지 못하게. */
  private reach(row: number, col: number): void {
    if (row < this.rowEnd && col < this.colEnd) return;
    if (!this.fits(row, col)) throw tooLarge("cells");
    this.rowEnd = Math.max(this.rowEnd, row + 1);
    this.colEnd = Math.max(this.colEnd, col + 1);
  }
}
