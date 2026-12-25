import { posix } from "node:path";
import { checkSheet } from "./check-sheet";
import { checkStyles } from "./check-styles";
import { type XmlElement, REL_NS, child, childrenOf, parseXml } from "./xml-tree";
import { type ZipItem, unzipFixture } from "./zip-fixture";

export type IssueCode =
  | "zip"
  | "xml"
  | "content-type"
  | "relationship"
  /** 쓰기의 허용 목록(계획 4.2)에 없는 부분·요소·속성. */
  | "not-allowed"
  | "workbook"
  | "sheet-name"
  | "sheet-id"
  | "tab-selected"
  | "order"
  | "row"
  | "col"
  | "cell"
  | "number"
  | "formula"
  | "style-index"
  | "string-index"
  | "merge"
  | "styles"
  | "styles-changed"
  | "shared-strings";

export interface Issue {
  code: IssueCode;
  message: string;
}
export type Report = (code: IssueCode, message: string) => void;

export const MAIN_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const PKG_NS = "http://schemas.openxmlformats.org/package/2006";
const SML = "application/vnd.openxmlformats-officedocument.spreadsheetml";
/** 관계 종류의 끝 이름 → 대상의 내용 종류. */
const TYPES: Record<string, string> = {
  officeDocument: `${SML}.sheet.main+xml`,
  worksheet: `${SML}.worksheet+xml`,
  styles: `${SML}.styles+xml`,
  sharedStrings: `${SML}.sharedStrings+xml`,
  theme: "application/vnd.openxmlformats-officedocument.theme+xml",
};
const ALLOWED_PART =
  /^(\[Content_Types\]\.xml|_rels\/\.rels|xl\/(workbook|styles|sharedStrings|theme\/theme1|worksheets\/sheet\d+)\.xml|xl\/_rels\/workbook\.xml\.rels)$/;

/** 자식의 순서와 허용 목록을 함께 본다. */
export function checkOrder(parent: XmlElement, order: string[], report: Report) {
  let last = 0;
  for (const { name } of parent.children) {
    const at = order.indexOf(name);
    if (at < 0) report("not-allowed", `<${parent.name}>에 <${name}>이 있다`);
    else if (at < last) report("order", `<${parent.name}>에서 <${name}>의 순서가 틀렸다`);
    last = Math.max(last, at);
  }
}

export function checkCount(list: XmlElement | undefined, actual: number, report: Report, code: IssueCode, attr = "count") {
  const count = list?.attrs[attr];
  if (count !== undefined && Number(count) !== actual) report(code, `${list!.name} ${attr}=${count}인데 실제 ${actual}`);
}

/**
 * `writeXlsx`가 만든 파일이 지켜야 할 규칙을 본다. 문제가 없으면 빈 배열이다. Excel의 대역은 아니다.
 * `sourceStyles`에 원본 styles.xml을 주면 기존 항목이 글자 그대로 남았는지도 본다.
 */
export function checkPackage(bytes: Uint8Array, options: { sourceStyles?: string } = {}): Issue[] {
  const issues: Issue[] = [];
  const report: Report = (code, message) => issues.push({ code, message });
  let items: ZipItem[];
  try {
    items = unzipFixture(bytes);
  } catch (error) {
    report("zip", (error as Error).message);
    return issues;
  }
  if (items[0]?.name !== "[Content_Types].xml") report("zip", "[Content_Types].xml이 첫 항목이 아니다");
  if (new Set(items.map(({ name }) => name.toLowerCase())).size !== items.length) report("zip", "이름이 겹친다");
  const parts = new Map<string, Uint8Array>();
  for (const { name, method, flags, data } of items) {
    parts.set(name, data);
    if (method !== 8 || flags !== 0) report("zip", `method ${method}, flags ${flags}: ${name}`);
    if (!ALLOWED_PART.test(name)) report("not-allowed", `쓰지 않기로 한 부분: ${name}`);
  }

  const read = (path: string, ns: string, take?: (element: XmlElement) => boolean) => {
    const data = parts.get(path);
    if (!data) return undefined;
    try {
      const source = new TextDecoder("utf-8", { fatal: true }).decode(data);
      const root = parseXml(source, take);
      if (root.ns !== ns) report("xml", `${path}: 네임스페이스가 ${root.ns}`);
      return { root, source };
    } catch (error) {
      report("xml", `${path}: ${(error as Error).message}`);
      return undefined;
    }
  };

  const types = read("[Content_Types].xml", `${PKG_NS}/content-types`)?.root;
  const typeMap = (name: string, key: string) =>
    new Map(childrenOf(types, name).map(({ attrs }) => [attrs[key]?.toLowerCase(), attrs.ContentType]));
  const defaults = typeMap("Default", "Extension");
  const overrides = typeMap("Override", "PartName");
  const typeOf = (path: string) =>
    overrides.get(`/${path}`.toLowerCase()) ?? defaults.get(path.slice(path.lastIndexOf(".") + 1).toLowerCase());
  for (const path of parts.keys())
    if (path !== "[Content_Types].xml" && !typeOf(path)) report("content-type", `등록되지 않은 부분: ${path}`);
  for (const { attrs } of childrenOf(types, "Override"))
    if (!parts.has(attrs.PartName!.slice(1))) report("content-type", `없는 부분을 가리키는 Override: ${attrs.PartName}`);

  const reached = new Set<string>();
  const relsOf = (path: string) => {
    const relsPath = posix.join(posix.dirname(path), "_rels", `${posix.basename(path)}.rels`);
    const map = new Map<string, { kind: string; target: string }>();
    for (const { attrs } of childrenOf(read(relsPath, `${PKG_NS}/relationships`)?.root, "Relationship")) {
      const { Id = "", Type = "", Target = "", TargetMode } = attrs;
      const target = posix.resolve("/", posix.dirname(path), Target).slice(1);
      const kind = Type.slice(Type.lastIndexOf("/") + 1);
      if (map.has(Id)) report("relationship", `${relsPath}: Id가 겹친다 ${Id}`);
      map.set(Id, { kind, target });
      if (TargetMode === "External") continue;
      reached.add(target);
      if (!parts.has(target)) report("relationship", `${relsPath}: 대상이 없다 ${Target}`);
      else if (TYPES[kind] && typeOf(target) !== TYPES[kind]) report("content-type", `${target}: ${typeOf(target)}`);
      if (TYPES[kind] && Type !== `${REL_NS}/${kind}`) report("relationship", `${relsPath}: 종류가 틀렸다 ${Type}`);
    }
    return map;
  };

  const workbookPath = [...relsOf("").values()].find(({ kind }) => kind === "officeDocument")?.target;
  const workbook = workbookPath ? read(workbookPath, MAIN_NS)?.root : undefined;
  if (!workbookPath || !workbook) {
    report("workbook", "통합 문서가 없다");
    return issues;
  }
  const rels = relsOf(workbookPath);
  for (const path of parts.keys()) if (path !== workbookPath) relsOf(path);
  const pathOf = (kind: string) => [...rels.values()].find((rel) => rel.kind === kind)?.target;
  for (const path of parts.keys())
    if (path !== "[Content_Types].xml" && !path.endsWith(".rels") && !reached.has(path))
      report("relationship", `아무 데서도 가리키지 않는 부분: ${path}`);

  checkOrder(workbook, ["workbookPr", "bookViews", "sheets"], report);
  const sheets = childrenOf(child(workbook, "sheets"), "sheet").map(({ attrs }) => attrs);
  if (!sheets.length) report("workbook", "시트가 없다");
  const seen = { name: new Set<string>(), sheetId: new Set<string>(), "r:id": new Set<string>() };
  for (const sheet of sheets) {
    const name = sheet.name ?? "";
    if (!name || name.length > 31 || /[:\\/?*[\]]|^'|'$/.test(name)) report("sheet-name", `이름 규칙에 어긋난다: ${name}`);
    if (seen.name.has(name.toLowerCase())) report("sheet-name", `이름이 겹친다: ${name}`);
    if (!/^[1-9]\d*$/.test(sheet.sheetId ?? "") || seen.sheetId.has(sheet.sheetId!))
      report("sheet-id", `sheetId가 틀렸거나 겹친다: ${sheet.sheetId}`);
    if (seen["r:id"].has(sheet["r:id"]!)) report("sheet-id", `r:id가 겹친다: ${sheet["r:id"]}`);
    if (sheet.state !== undefined) report("not-allowed", `시트의 state=${sheet.state}: ${name}`);
    seen.name.add(name.toLowerCase());
    seen.sheetId.add(sheet.sheetId!);
    seen["r:id"].add(sheet["r:id"]!);
  }

  const stylesPart = read(pathOf("styles") ?? "", MAIN_NS);
  if (!stylesPart) report("styles", "styles.xml이 없거나 읽을 수 없다");
  const formatCount = stylesPart ? checkStyles(stylesPart, options.sourceStyles, report) : 0;
  const themePath = pathOf("theme");
  if (themePath) read(themePath, "http://schemas.openxmlformats.org/drawingml/2006/main");

  const stringsPart = read(pathOf("sharedStrings") ?? "", MAIN_NS);
  const stringItems = childrenOf(stringsPart?.root, "si");
  const usedStrings = new Set<number>();
  let stringRefs = 0;
  const useString = (index: number) => {
    stringRefs++;
    usedStrings.add(index);
    return index < stringItems.length;
  };

  let selected = 0;
  sheets.forEach((sheet, i) => {
    const rel = rels.get(sheet["r:id"] ?? "");
    if (!rel) return report("relationship", `시트의 관계가 없다: ${sheet.name}`);
    if (rel.kind !== "worksheet") return report("not-allowed", `시트의 종류가 ${rel.kind}: ${sheet.name}`);
    const here: Report = (code, message) => report(code, `${sheet.name}: ${message}`);
    const isSelected = checkSheet((take) => read(rel.target, MAIN_NS, take)?.root, { formatCount, useString }, here);
    if (isSelected) selected++;
    if (isSelected && i > 0) here("tab-selected", "첫 시트가 아닌데 tabSelected다");
  });
  if (selected !== 1) report("tab-selected", `tabSelected가 ${selected}장이다`);

  if (stringsPart) {
    const { root, source } = stringsPart;
    checkCount(root, stringRefs, report, "shared-strings");
    checkCount(root, stringItems.length, report, "shared-strings", "uniqueCount");
    stringItems.forEach((item, i) => {
      if (source.slice(item.start, item.end).includes("\r")) report("shared-strings", `날것의 CR이 있다(읽을 때 LF가 된다): ${i}`);
      if (!usedStrings.has(i)) report("shared-strings", `아무 칸도 쓰지 않는 글자: ${i}`);
      const texts = [item, ...childrenOf(item, "r")].flatMap((e) => childrenOf(e, "t"));
      for (const { text, attrs } of texts)
        if (/^[ \t\n]|[ \t\n]$/.test(text) && attrs["xml:space"] !== "preserve")
          report("shared-strings", `앞뒤 공백에 xml:space가 없다: ${i}`);
      const plain = texts.map(({ text }) => text.replace(/_x[0-9a-f]{4}_/gi, "?")).join("");
      if (plain.length > 32767) report("shared-strings", `32,767자를 넘는다: ${i}`);
    });
  }
  return issues;
}

