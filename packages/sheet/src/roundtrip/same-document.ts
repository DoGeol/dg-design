import { cellName, columnName, rangeName } from "../model/address";
import { ERROR_NAMES, KIND, readCell } from "../model/column-store";
import { defaultWidth } from "../model/size";
import type { Sheet, Workbook } from "../model/types";
import { resolveFormat } from "../styles/resolve";
import { serializeStyles } from "../styles/serialize";

/** 10만 행이 모두 다를 때 메시지로 메모리를 채우지 않게 한다. */
const MAX_FOUND = 20;

/** 칸의 값과 서식 번호. 글자는 리치 원문까지, 오류는 이름까지 적는다. */
function describeCell(workbook: Workbook, sheet: Sheet, row: number, col: number): string {
  const { k, v, s } = readCell(sheet, row, col);
  const kind = Object.keys(KIND).find((name) => KIND[name as keyof typeof KIND] === k);
  const value = k === KIND.text ? (workbook.richStrings.get(v) ?? JSON.stringify(workbook.strings[v])) : k === KIND.error ? ERROR_NAMES[v] : v;
  return `${kind} ${String(value).slice(0, 200)} 서식 ${s}`;
}

/**
 * 기본 너비인 열은 그 너비를 숫자로 적은 열과 같다. 서식만 있는 열은 파일에 너비를 적어서 다시 읽으면 숫자가 된다.
 */
function widthOf(sheet: Sheet, col: number): number {
  const width = sheet.colWidth[col]!;
  return Number.isNaN(width) ? defaultWidth(sheet) : width;
}

/**
 * 두 문서에서 다른 곳. 같으면 빈 배열이다.
 * 화면과 받은 파일에 나타나는 것을 모두 본다. 시트 번호, 문자열 번호, 표의 크기, 빠지는 것, 한계는 보지 않는다.
 */
export function differences(a: Workbook, b: Workbook): string[] {
  const found: string[] = [];
  const check = (where: string, x: unknown, y: unknown) => {
    if (!Object.is(x, y) && found.length < MAX_FOUND) found.push(`${where}: ${String(x).slice(0, 300)} ≠ ${String(y).slice(0, 300)}`);
  };

  check("날짜 기준", a.date1904, b.date1904);
  check("테마", a.themeXml?.join(), b.themeXml?.join());
  check("styles.xml", serializeStyles(a.styles), serializeStyles(b.styles));
  const formats = ({ styles }: Workbook) => styles.cellXfs.length + styles.added.cellXfs.length;
  // styles.xml이 같아도 테마가 다르면 보이는 색이 다르다.
  for (let id = 0; id < Math.min(formats(a), formats(b)); id++)
    check(`서식 ${id}`, JSON.stringify(resolveFormat(a.styles, id)), JSON.stringify(resolveFormat(b.styles, id)));

  check("시트", JSON.stringify(a.sheets.map(({ name }) => name)), JSON.stringify(b.sheets.map(({ name }) => name)));
  a.sheets.forEach((one, i) => {
    const two = b.sheets[i];
    if (!two) return;
    const at = (place: string) => `${one.name}!${place}`;
    for (const key of ["defaultRowHeight", "isDefaultRowHeightCustom", "defaultColWidth", "baseColWidth"] as const) check(at(key), one[key], two[key]);
    const merges = (sheet: Sheet) => sheet.merges.map(rangeName).sort().join();
    check(at("병합"), merges(one), merges(two));

    for (let c = 0; c < one.colWidth.length; c++) {
      if (widthOf(one, c) !== widthOf(two, c)) check(at(`${columnName(c)}열 너비`), one.colWidth[c], two.colWidth[c]);
      if (one.colFormat[c] !== two.colFormat[c]) check(at(`${columnName(c)}열 서식`), one.colFormat[c], two.colFormat[c]);
    }
    const rows = Math.max(one.rowCap, two.rowCap);
    for (let r = 0; r < rows; r++) {
      if ((one.rowHeight[r] ?? 0) !== (two.rowHeight[r] ?? 0)) check(at(`${r + 1}행 높이`), one.rowHeight[r], two.rowHeight[r]);
      if ((one.rowFormat[r] ?? 0) !== (two.rowFormat[r] ?? 0)) check(at(`${r + 1}행 서식`), one.rowFormat[r], two.rowFormat[r]);
    }
    for (let c = 0; c < Math.max(one.cols.length, two.cols.length); c++) {
      const [x, y] = [one.cols[c], two.cols[c]];
      if (!x && !y) continue;
      for (let r = 0; r < rows; r++) {
        const [kind, v, w] = [x?.k[r] ?? 0, x?.v[r] ?? 0, y?.v[r] ?? 0];
        const isSame =
          kind === (y?.k[r] ?? 0) &&
          (x?.s[r] ?? 0) === (y?.s[r] ?? 0) &&
          (kind === KIND.empty ||
            (kind === KIND.text ? a.strings[v] === b.strings[w] && a.richStrings.get(v) === b.richStrings.get(w) : v === w));
        if (!isSame) check(at(cellName({ row: r, col: c })), describeCell(a, one, r, c), describeCell(b, two, r, c));
      }
    }
  });
  return found;
}
