import { type Report, checkCount, checkOrder } from "./check-package";
import { type XmlElement, child, childrenOf, parseXml } from "./xml-tree";

const ORDER = "numFmts fonts fills borders cellStyleXfs cellXfs cellStyles dxfs tableStyles colors extLst".split(" ");
/** 쓰기가 끝에 덧붙일 수 있는 묶음. 나머지는 원문 그대로여야 한다. */
const APPENDABLE = ["numFmts", "fonts", "fills", "cellXfs"];

interface Source {
  root: XmlElement;
  source: string;
}
const raw = ({ source }: Source, element: XmlElement) => source.slice(element.start, element.end);

/** 칸 서식의 수를 돌려준다. */
export function checkStyles(styles: Source, original: string | undefined, report: Report): number {
  const { root } = styles;
  checkOrder(root, ORDER, report);
  for (const list of root.children)
    if (list.name !== "extLst" && list.name !== "colors") checkCount(list, list.children.length, report, "styles");

  const size = (name: string) => child(root, name)?.children.length ?? 0;
  const formats = childrenOf(child(root, "numFmts"), "numFmt").map(({ attrs }) => Number(attrs.numFmtId));
  if (new Set(formats).size !== formats.length) report("styles", "numFmtId가 겹친다");
  const limits = { fontId: size("fonts"), fillId: size("fills"), borderId: size("borders") };
  for (const name of ["cellStyleXfs", "cellXfs"]) {
    childrenOf(child(root, name), "xf").forEach(({ attrs }, i) => {
      const bad = (key: string, limit: number) => {
        if (attrs[key] !== undefined && !(Number(attrs[key]) < limit)) report("styles", `${name}[${i}] ${key}=${attrs[key]} 범위 밖`);
      };
      for (const [key, limit] of Object.entries(limits)) bad(key, limit);
      if (name === "cellXfs") bad("xfId", size("cellStyleXfs"));
      const format = Number(attrs.numFmtId ?? 0);
      if (!(format < 164) && !formats.includes(format)) report("styles", `${name}[${i}] numFmtId=${attrs.numFmtId} 정의가 없다`);
    });
  }
  const patterns = childrenOf(child(root, "fills"), "fill").slice(0, 2);
  if (patterns.map((fill) => child(fill, "patternFill")?.attrs.patternType).join() !== "none,gray125")
    report("styles", "fills[0..1]이 none·gray125가 아니다");
  const count = size("cellXfs");
  if (count < 1 || count > 65535) report("styles", `칸 서식이 ${count}개다`);

  if (original !== undefined) {
    const before: Source = { source: original, root: parseXml(original) };
    for (const list of before.root.children) {
      const now = child(root, list.name);
      const kept = now
        ? APPENDABLE.includes(list.name)
          ? list.children.every((item, i) => now.children[i] && raw(styles, now.children[i]) === raw(before, item))
          : raw(styles, now) === raw(before, list)
        : false;
      if (!kept) report("styles-changed", `원본의 <${list.name}>이 바뀌었다`);
    }
  }
  return count;
}
