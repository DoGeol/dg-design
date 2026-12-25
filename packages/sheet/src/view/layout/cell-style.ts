import { KIND } from "../../model/column-store";
import { formatIdAt } from "../../model/sheet";
import type { BorderLine, CellFormat, Sheet, StyleTable } from "../../model/types";
import { defaultFont, resolveFormat } from "../../styles/resolve";
import type { CellStyle, VisibleCell } from "./types";

const VERTICAL = { top: "flex-start", middle: "center", bottom: "flex-end" } as const;

/** 서식 번호 → 테두리를 뺀 스타일. 번호의 뜻은 바뀌지 않아 비울 일이 없다. */
const cache = new WeakMap<StyleTable, CellStyle[]>();

function baseStyle(format: CellFormat, baseSize: number): CellStyle {
  const { horizontal, fontName, fontSize } = format;
  const style: CellStyle = {
    textAlign: horizontal === "general" ? "left" : horizontal,
    justifyContent: VERTICAL[format.vertical],
  };
  if (format.wrap) {
    style.whiteSpace = "pre-wrap";
    style.overflowWrap = "anywhere";
  }
  if (format.bold) style.fontWeight = "bold";
  if (format.italic) style.fontStyle = "italic";
  if (format.underline || format.strike)
    style.textDecoration = [format.underline && "underline", format.strike && "line-through"].filter(Boolean).join(" ");
  // 이름은 파일에서 온 글자라 따옴표로 묶는다. 없는 글꼴이 브라우저의 명조로 떨어지지 않게 뒤를 받친다.
  // 한글 글꼴까지 적는 까닭은 `sheet.css`의 `--sheet-font`에 있다.
  if (fontName) style.fontFamily = `${JSON.stringify(fontName)}, sans-serif, "Apple SD Gothic Neo", "Malgun Gothic"`;
  // 앱이 `--sheet-font`의 크기를 바꿔도 비율이 남는다.
  if (fontSize) style.fontSize = `${fontSize / baseSize}em`;
  // Excel의 기본 글자색은 검정이고, 파일은 그것을 비워 두거나 검정으로 적는다. 채움이 없으면 앱이 정한 색을 따르고
  // (바탕이 어두운 표에서도 보인다), 채움이 있으면 파일이 전제한 검정으로 그린다.
  const color = format.color ?? "#000000";
  if (format.fill || color !== "#000000") style.color = color;
  if (format.fill) style.backgroundColor = format.fill;
  return style;
}

/** 맞닿은 두 칸이 같은 변에 선을 가지면 굵은 쪽. */
const heavier = (own: BorderLine | undefined, other: BorderLine | undefined) =>
  !own || (other && other.width > own.width) ? other : own;

const borderCss = ({ width, style, color }: BorderLine) => `${width}px ${style} ${color ?? "var(--sheet-fg)"}`;

/** 칸 하나의 인라인 스타일. 자리와 크기는 넣지 않는다. */
export function cellStyle(styles: StyleTable, sheet: Sheet, row: number, { col, rowSpan, colSpan }: VisibleCell): CellStyle {
  const id = formatIdAt(sheet, row, col);
  const format = resolveFormat(styles, id);
  let byId = cache.get(styles);
  if (!byId) cache.set(styles, (byId = []));
  const style = { ...(byId[id] ??= baseStyle(format, defaultFont(styles).size)) };

  if (format.horizontal === "general") {
    const kind = sheet.cols[col]?.k[row];
    if (kind === KIND.number) style.textAlign = "right";
    else if (kind === KIND.boolean || kind === KIND.error) style.textAlign = "center";
  }

  // 두 칸이 나눠 갖는 변은 왼쪽·위 칸이 한 번만 그린다. 둘 다 그리면 표의 모든 선이 두 배로 굵어진다.
  // 병합의 오른쪽·아래 선은 가려진 칸의 서식에 있다.
  // shortcut: 병합의 긴 변은 첫 칸의 선으로 통째로 그린다. 변 중간에서 선이 바뀌는 파일이 문제가 되면 나눠 그린다.
  const borderAt = (r: number, c: number) => resolveFormat(styles, formatIdAt(sheet, r, c)).border;
  const lastRow = row + rowSpan - 1;
  const lastCol = col + colSpan - 1;
  const right = heavier(borderAt(row, lastCol).right, borderAt(row, lastCol + 1).left);
  const bottom = heavier(borderAt(lastRow, col).bottom, borderAt(lastRow + 1, col).top);
  if (right) style.borderRight = borderCss(right);
  if (bottom) style.borderBottom = borderCss(bottom);
  if (row === 0 && format.border.top) style.borderTop = borderCss(format.border.top);
  if (col === 0 && format.border.left) style.borderLeft = borderCss(format.border.left);
  return style;
}
