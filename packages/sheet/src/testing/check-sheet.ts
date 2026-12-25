import { type Report, checkCount, checkOrder } from "./check-package";
import { type XmlElement, child, childrenOf } from "./xml-tree";

const ORDER = ["dimension", "sheetViews", "sheetFormatPr", "cols", "sheetData", "mergeCells"];
const MAX_ROW = 1048576;
const MAX_COL = 16384;
const NUMBER = /^-?(\d+\.?\d*|\.\d+)(E[+-]?\d+)?$/i;
const ERROR = /^#(NULL!|DIV\/0!|VALUE!|REF!|NAME\?|NUM!|N\/A|GETTING_DATA|SPILL!|CALC!|FIELD!|BLOCKED!|CONNECT!|UNKNOWN!|BUSY!|PYTHON!|EXTERNAL!)$/;

/** 1부터 센 자리. 꼴이 틀리거나 한계를 넘으면 null. */
function parseRef(ref = ""): { row: number; col: number } | null {
  const [, letters = "", digits] = /^([A-Z]{1,3})([1-9]\d{0,6})$/.exec(ref) ?? [];
  const col = [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
  const row = Number(digits);
  return col >= 1 && col <= MAX_COL && row <= MAX_ROW ? { row, col } : null;
}

function parseRange(ref = "") {
  const [from, to = from, rest] = ref.split(":");
  const [a, b] = [parseRef(from), parseRef(to)];
  return a && b && rest === undefined && a.row <= b.row && a.col <= b.col
    ? { ref, r1: a.row, c1: a.col, r2: b.row, c2: b.col }
    : null;
}

interface Context {
  formatCount: number;
  /** 글자 칸이 가리킨 번호를 센다. 범위 밖이면 거짓. */
  useString: (index: number) => boolean;
}

/** `tabSelected`인지 돌려준다. `read`는 받은 함수를 요소마다 부르며 시트를 읽는다. */
export function checkSheet(
  read: (take: (element: XmlElement) => boolean) => XmlElement | undefined,
  { formatCount, useString }: Context,
  report: Report,
): boolean {
  const used = { r1: Infinity, c1: Infinity, r2: 0, c2: 0 };
  let lastRow = 0;
  const checkStyle = (value: string | undefined, where: string) => {
    if (value !== undefined && !(/^\d+$/.test(value) && Number(value) < formatCount))
      report("style-index", `${where}의 서식 번호 ${value}가 범위 밖이다(${formatCount}개)`);
  };
  const forbid = ({ name, attrs }: XmlElement, keys: string[]) => {
    for (const key of keys) if (attrs[key] !== undefined) report("not-allowed", `<${name}>에 ${key}가 있다`);
  };

  const checkCell = (cell: XmlElement, row: number, lastCol: number): number => {
    const { r: ref, s, t = "n" } = cell.attrs;
    const at = parseRef(ref);
    if (!at || at.row !== row || at.col <= lastCol) report("cell", `${row}행의 칸 주소 ${ref}가 틀렸다`);
    checkStyle(s, `${ref}`);
    if (child(cell, "f")) report("formula", `${ref}에 수식이 있다`);
    const value = child(cell, "v")?.text;
    if (value === undefined) {
      if (cell.attrs.t !== undefined) report("cell", `${ref}: t=${t}인데 값이 없다`);
    } else if (t === "n") {
      if (!NUMBER.test(value) || !Number.isFinite(Number(value))) report("number", `${ref}의 숫자 ${value}`);
    } else if (t === "s") {
      if (!/^\d+$/.test(value) || !useString(Number(value))) report("string-index", `${ref}의 문자열 번호 ${value}가 범위 밖이다`);
    } else if (!(t === "b" ? /^[01]$/.test(value) : t === "e" && ERROR.test(value))) {
      // 쓰기는 글자를 모두 공유 문자열에 넣는다. inlineStr와 str도 여기서 걸린다.
      report("cell", `${ref}: t=${t}의 값 ${value}`);
    }
    if (at) {
      used.r1 = Math.min(used.r1, at.row);
      used.r2 = Math.max(used.r2, at.row);
      used.c1 = Math.min(used.c1, at.col);
      used.c2 = Math.max(used.c2, at.col);
    }
    return at?.col ?? lastCol;
  };

  const sheet = read((element) => {
    if (element.name !== "row") return false;
    const { r, s, ht, customFormat, customHeight } = element.attrs;
    const row = Number(r);
    if (!(Number.isInteger(row) && row > lastRow && row <= MAX_ROW)) report("row", `행 번호 ${r}가 틀렸다(앞 행 ${lastRow})`);
    lastRow = row;
    checkStyle(s, `${r}행`);
    if (s !== undefined && customFormat !== "1") report("row", `${r}행: customFormat이 없으면 서식이 먹지 않는다`);
    if (ht !== undefined && !(Number(ht) >= 0 && Number(ht) <= 409.5 && customHeight === "1")) report("row", `${r}행의 높이 ${ht}`);
    forbid(element, ["hidden", "outlineLevel", "collapsed"]);
    let lastCol = 0;
    for (const cell of element.children) lastCol = checkCell(cell, row, lastCol);
    return true;
  });
  if (!sheet) return false;

  checkOrder(sheet, ORDER, report);
  if (!child(sheet, "sheetData")) report("order", "sheetData가 없다");
  const dimension = child(sheet, "dimension");
  if (dimension) {
    const range = parseRange(dimension.attrs.ref);
    if (!range || (used.r2 && (used.r1 < range.r1 || used.r2 > range.r2 || used.c1 < range.c1 || used.c2 > range.c2)))
      report("cell", `dimension ${dimension.attrs.ref} 밖에 칸이 있다`);
  }
  const format = child(sheet, "sheetFormatPr");
  if (format) forbid(format, ["zeroHeight", "outlineLevelRow", "outlineLevelCol"]);

  let lastCol = 0;
  for (const col of childrenOf(child(sheet, "cols"), "col")) {
    const { min, max, width, style } = col.attrs;
    const [from, to] = [Number(min), Number(max)];
    if (!(from > lastCol && to >= from && to <= MAX_COL)) report("col", `열 범위 ${min}~${max}가 틀렸다`);
    if (width !== undefined && !(Number(width) >= 0 && Number(width) <= 255)) report("col", `${min}열의 너비 ${width}`);
    checkStyle(style, `${min}열`);
    forbid(col, ["hidden", "outlineLevel", "collapsed"]);
    lastCol = to;
  }
  const cols = child(sheet, "cols");
  if (cols && !cols.children.length) report("col", "빈 <cols>");

  const mergeCells = child(sheet, "mergeCells");
  checkCount(mergeCells, mergeCells?.children.length ?? 0, report, "merge");
  if (mergeCells && !mergeCells.children.length) report("merge", "빈 <mergeCells>");
  const merges = childrenOf(mergeCells, "mergeCell").flatMap(({ attrs }) => {
    const range = parseRange(attrs.ref);
    if (range && (range.r1 !== range.r2 || range.c1 !== range.c2)) return [range];
    report("merge", `병합 범위 ${attrs.ref}가 틀렸다`);
    return [];
  });
  merges.sort((a, b) => a.r1 - b.r1);
  let open: typeof merges = [];
  for (const merge of merges) {
    open = open.filter(({ r2 }) => r2 >= merge.r1);
    for (const other of open)
      if (other.c1 <= merge.c2 && merge.c1 <= other.c2) report("merge", `병합이 겹친다: ${other.ref} ${merge.ref}`);
    open.push(merge);
  }

  const views = childrenOf(child(sheet, "sheetViews"), "sheetView");
  if (views.some((view) => child(view, "pane"))) report("not-allowed", "틀 고정이 있다");
  return views.some(({ attrs }) => attrs.tabSelected === "1");
}
