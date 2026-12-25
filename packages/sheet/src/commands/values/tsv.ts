import { unixLines } from "./input";

/** 탭과 줄바꿈으로 나눈 글자. 탭·줄바꿈·따옴표가 든 칸은 Excel처럼 따옴표로 감싼다. */
export function formatTsv(rows: string[][]): string {
  const quote = (text: string) => (/[\t\n\r"]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text);
  return rows.map((cells) => cells.map(quote).join("\t")).join("\n");
}

/** 따옴표로 감싼 칸이 `start`에서 시작하면 닫는 따옴표의 자리, 아니면 -1. */
function closingQuote(text: string, start: number): number {
  if (text[start] !== '"') return -1;
  for (let at = text.indexOf('"', start + 1); at >= 0; at = text.indexOf('"', at + 2)) {
    if (text[at + 1] === '"') continue;
    // 닫은 뒤에 글자가 더 있으면 감싼 것이 아니라 따옴표로 시작하는 글자다.
    return at + 1 === text.length || text[at + 1] === "\t" || text[at + 1] === "\n" ? at : -1;
  }
  return -1;
}

/** `formatTsv`와 Excel이 싣는 글자를 읽는다. 줄마다 칸 수가 다를 수 있다. */
export function parseTsv(source: string): string[][] {
  // Excel은 끝에 줄바꿈 하나를 더 싣는다.
  const text = unixLines(source).replace(/\n$/, "");
  const delimiter = /[\t\n]/g;
  let cells: string[] = [];
  const rows = [cells];
  for (let at = 0; ; at++) {
    const close = closingQuote(text, at);
    delimiter.lastIndex = close < 0 ? at : close + 1;
    const end = delimiter.exec(text)?.index ?? text.length;
    cells.push(close < 0 ? text.slice(at, end) : text.slice(at + 1, close).replaceAll('""', '"'));
    if (end === text.length) return rows;
    if (text[end] === "\n") rows.push((cells = []));
    at = end;
  }
}
