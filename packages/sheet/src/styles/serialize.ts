import type { StyleTable } from "../model/types";
import { escapeAttr } from "../xml/encode";
import { append, withAttr } from "./edit";
import { SECTIONS, indexOf } from "./parse";

/** 서식 표 → styles.xml의 글자. 원문을 두고 덧붙인 것만 묶음의 끝에 끼운다. */
export function serializeStyles(table: StyleTable): string {
  const { sourceXml, added } = table;
  const { prefix, sections } = indexOf(table);
  const items = {
    ...added,
    numFmts: added.numFmts.map(([id, code]) => `<${prefix}numFmt numFmtId="${id}" formatCode="${escapeAttr(code)}"/>`),
  };
  const edits = SECTIONS.filter((name) => items[name].length)
    .map((name) => ({ name, ...sections[name] }))
    // 스키마를 어긴 차례로 적힌 파일도 있다. 같은 자리에 끼우는 것끼리는 SECTIONS의 차례가 남는다.
    .sort((a, b) => a.start - b.start);
  let xml = "";
  let from = 0;
  for (const { name, start, end, count } of edits) {
    const section = sourceXml.slice(start, end) || `<${prefix}${name}/>`;
    xml += sourceXml.slice(from, start) + append(withAttr(section, "count", count + items[name].length), items[name].join(""));
    from = end;
  }
  return xml + sourceXml.slice(from);
}
