import type { DroppedItem, DroppedKind, Fail, Ok, ReadErrorCode, SheetId } from "../model/types";
import { MAX_SHEETS } from "../model/workbook";
import { type XmlElement, decodeUtf8, decodeXString, parseXml, readNumber } from "../xml/decode";
import { CLOSE, OPEN, XmlScanner, type XmlToken } from "../xml/scan";
import type { Pace } from "../zip/pace";
import { type ZipArchive, type ZipEntry, findEntry, readEntry, readEntryBytes } from "../zip/zip-read";

// 통째로 읽는 부분(관계·workbook·styles)은 요소마다 객체가 되어 원문의 수십 배를 쓴다. 작은 파일로 메모리를 터뜨리지 못하게 막는다.
// shortcut: 글꼴과 채움이 모두 다른 서식이 4만 개쯤이면 태그 수에 걸린다. 그런 파일이 나오면 styles.xml도 흘려 읽는다.
const MAX_SMALL_PART = 16 * 1024 * 1024;
const MAX_SMALL_TAGS = 500_000;

/** 훑는 콜백 깊은 곳에서 곧장 끊으려고 던진다. `readXlsx`가 받아 결과로 바꾸므로 밖으로 나가지 않는다. */
export class ReadError extends Error {
  readonly fail: Fail<ReadErrorCode>;
  constructor(code: ReadErrorCode, detail?: Record<string, string | number>) {
    super(code);
    this.fail = detail ? { ok: false, code, detail } : { ok: false, code };
  }
}

export const corrupt = (reason: string) => new ReadError("corrupt", { reason });
export const tooLarge = (limit: string) => new ReadError("too-large", { limit });
const unsupported = (reason: string) => new ReadError("unsupported-format", { reason });

/** 결과를 벗긴다. 실패면 던진다. */
export function unwrap<T>(result: Ok<T> | Fail<ReadErrorCode>): Ok<T> {
  if (result.ok) return result;
  throw new ReadError(result.code, result.detail);
}

export interface Source {
  zip: ZipArchive;
  pace: Pace;
  /** 읽을 부분의 푼 크기 합(파일의 표기). 진행 비율의 분모다. */
  total: number;
}

// ── 부분 읽기 ───────────────────────────────────────────

export async function readBytes({ zip, pace }: Source, entry: ZipEntry): Promise<Uint8Array<ArrayBuffer>> {
  if (entry.size > MAX_SMALL_PART) throw tooLarge("uncompressedBytes");
  const { bytes } = unwrap(await readEntryBytes(zip, entry, pace));
  // 크기만 보면 `<a/>`로 채운 18KB 파일이 1.8GB를 쓴다. 태그는 여는 것과 닫는 것을 모두 센다.
  let tags = 0;
  for (let at = bytes.indexOf(60); at >= 0; at = bytes.indexOf(60, at + 1)) if (++tags > MAX_SMALL_TAGS) throw tooLarge("uncompressedBytes");
  return bytes;
}

/** 작은 XML을 통째로 읽는다. 없는 부분이면 null. */
async function readXml(source: Source, path: string): Promise<XmlElement | null> {
  const entry = findEntry(source.zip, path);
  return entry ? parseXml(decodeUtf8(await readBytes(source, entry))) : null;
}

/** 큰 XML을 흘려 읽으며 토큰마다 `visit`를 부른다. */
export async function scanPart(
  { zip, pace, total }: Source,
  entry: ZipEntry,
  root: string,
  visit: (x: XmlScanner, token: XmlToken) => void,
): Promise<void> {
  const x = new XmlScanner();
  unwrap(
    await readEntry(zip, entry, pace, (bytes) => {
      x.push(bytes);
      for (let token; (token = x.next()); ) {
        if (x.depth === 1 && token === OPEN && !x.is(root)) throw corrupt("root-element");
        visit(x, token);
      }
      pace.fraction = zip.inflatedBytes / total;
    }),
  );
  x.finish();
}

/** OPEN의 숫자 속성. 없거나 숫자가 아니면 NaN. */
export function numberAttr(x: XmlScanner, name: string): number {
  return x.seekAttr(name) ? readNumber(x.buf, x.valueStart, x.valueEnd) : NaN;
}

const isTrue = (value: string | undefined) => value === "1" || value === "true";

export function booleanAttr(x: XmlScanner, name: string): boolean {
  return x.seekAttr(name) && isTrue(decodeUtf8(x.buf.subarray(x.valueStart, x.valueEnd)));
}

// ── 관계 ────────────────────────────────────────────────

interface Relation {
  id: string;
  /** 종류 주소의 끝 이름. 앞은 만든 곳과 Strict 여부에 따라 다르다. */
  kind: string;
  /** 꾸러미 안의 경로. */
  target: string;
}

function relationsPath(part: string): string {
  const name = part.lastIndexOf("/") + 1;
  return `${part.slice(0, name)}_rels/${part.slice(name)}.rels`;
}

function resolveTarget(part: string, target: string): string {
  const path = target.startsWith("/") ? [] : part.split("/").slice(0, -1);
  for (const step of target.split("/")) {
    if (step === "..") path.pop();
    else if (step && step !== ".") path.push(step);
  }
  return path.join("/");
}

/** 부분에 딸린 관계. 꾸러미 밖을 가리키는 것은 뺀다. `part`가 빈 글자면 꾸러미의 관계다. */
async function readRelations(source: Source, part: string): Promise<Relation[]> {
  const root = await readXml(source, relationsPath(part));
  return (root?.children ?? [])
    .filter(({ attrs }) => attrs.get("TargetMode") !== "External")
    .map(({ attrs }) => ({
      id: attrs.get("Id") ?? "",
      kind: (attrs.get("Type") ?? "").split("/").at(-1)!,
      target: resolveTarget(part, attrs.get("Target") ?? ""),
    }));
}

// ── 빠지는 것 ───────────────────────────────────────────

const MAX_NAMES = 1000;

/** 빠지는 것을 종류와 이름으로 모아 센다. */
export class Tally {
  readonly items: DroppedItem[] = [];
  private readonly known = new Map<string, DroppedItem>();
  constructor(private readonly sheetId?: SheetId) {}

  add(kind: DroppedKind, count = 1, name?: string): void {
    if (count === 0) return;
    // 이름을 끝없이 지어낸 파일이 목록으로 메모리를 채우지 못하게, 많아지면 이름 없이 모은다.
    if (this.items.length >= MAX_NAMES) name = undefined;
    const key = `${kind} ${name ?? ""}`;
    let item = this.known.get(key);
    if (!item) {
      item = { kind, count: 0, ...(this.sheetId !== undefined && { sheetId: this.sheetId }), ...(name !== undefined && { name }) };
      this.known.set(key, item);
      this.items.push(item);
    }
    item.count += count;
  }
}

// 읽는 것, 해가 없는 것(인쇄·계산 흔적), 요소나 다른 부분으로 이미 세는 것.
const QUIET_RELATIONS = new Set(
  (
    "worksheet chartsheet dialogsheet xlMacrosheet xlIntlMacrosheet styles theme sharedStrings calcChain printerSettings " +
    "hyperlink table image vmlDrawing threadedComment person pivotCacheDefinition oleObject package control ctrlProp"
  ).split(" "),
);

async function countDrawing(source: Source, entry: ZipEntry, tally: Tally): Promise<void> {
  const seen = { chart: 0, image: 0, shape: 0 };
  let skipped = 0;
  await scanPart(source, entry, "wsDr", (x, token) => {
    if (token === CLOSE && x.depth === skipped) skipped = 0;
    if (skipped || token !== OPEN) return;
    // 새 차트에는 옛 Excel용 안내 도형이 딸려 있다. 둘 다 세면 하나가 둘이 된다.
    if (x.is("Fallback")) skipped = x.depth;
    else if (x.is("pic")) seen.image++;
    else if (x.is("sp") || x.is("cxnSp") || x.is("contentPart")) seen.shape++;
    // 틀 안에 차트가 아닌 것(SmartArt, 슬라이서)이 들 수 있어 도형으로 세 두었다가 차트를 만나면 옮긴다.
    else if (x.is("graphicFrame")) seen.shape++;
    else if (x.is("chart")) {
      seen.chart++;
      seen.shape--;
    }
  });
  tally.add("chart", seen.chart);
  tally.add("image", seen.image);
  tally.add("shape", seen.shape);
}

async function countRelations(source: Source, relations: Relation[], tally: Tally): Promise<void> {
  for (const { kind, target } of relations) {
    const entry = findEntry(source.zip, target);
    if (kind === "drawing") {
      if (entry) await countDrawing(source, entry, tally);
    } else if (kind === "comments") {
      let comments = 0;
      if (entry) await scanPart(source, entry, "comments", (x, token) => void (token === OPEN && x.is("comment") && comments++));
      tally.add("comment", comments);
    } else if (kind === "pivotTable") tally.add("pivot");
    else if (kind === "vbaProject") tally.add("macro");
    else if (!QUIET_RELATIONS.has(kind)) tally.add("other", 1, kind);
  }
}

/** 시트의 관계로 찾는 빠지는 것(차트·그림·도형·메모·피벗). */
export async function countSheetRelations(source: Source, path: string, tally: Tally): Promise<void> {
  await countRelations(source, await readRelations(source, path), tally);
}

// ── 통합 문서 ───────────────────────────────────────────

export interface SheetPart {
  name: string;
  path: string;
  entry: ZipEntry;
  hidden: boolean;
}

export interface Book {
  sheets: SheetPart[];
  styles: ZipEntry | undefined;
  strings: ZipEntry | undefined;
  /** 관계(그림)가 딸린 테마는 그것까지 옮길 수 없어 받을 때 싣지 않는다. */
  theme: { entry: ZipEntry; standalone: boolean } | undefined;
  date1904: boolean;
  dropped: DroppedItem[];
}

/** Excel이 스스로 만드는 이름. 인쇄 설정이거나, 따로 세는 자동 필터의 범위다. */
const QUIET_NAMES = /^_xlnm\.(Print_Area|Print_Titles|_FilterDatabase)$/i;

/** 꾸러미의 목록과 workbook.xml. xlsx가 아니거나 받지 않는 꼴이면 여기서 끊는다. */
export async function readBook(source: Source): Promise<Book> {
  const { zip } = source;
  const types = await readXml(source, "[Content_Types].xml");
  if (!types) throw new ReadError("not-xlsx");
  const main = (await readRelations(source, "")).find(({ kind }) => kind === "officeDocument");
  if (!main) throw new ReadError("not-xlsx");
  // 확장자의 기본 종류(`<Default>`)는 보지 않는다. SheetJS는 .xlsx에도 bin의 기본 종류로 xlsb를 적는다.
  const isBinary = ({ attrs }: XmlElement) =>
    attrs.get("PartName")?.toLowerCase() === `/${main.target.toLowerCase()}` && attrs.get("ContentType")?.includes("sheet.binary");
  if (/\.bin$/i.test(main.target) || types.children.some(isBinary)) throw unsupported("xlsb");
  const root = await readXml(source, main.target);
  if (!root) throw corrupt("missing-part");
  if (root.name !== "workbook") throw new ReadError("not-xlsx");
  if ([...root.attrs.values()].some((value) => value.startsWith("http://purl.oclc.org/ooxml/"))) throw unsupported("strict");

  const relations = await readRelations(source, main.target);
  const tally = new Tally();
  const childrenOf = (name: string) => root.children.find((item) => item.name === name)?.children ?? [];
  const partOf = (kind: string) => {
    const path = relations.find((relation) => relation.kind === kind)?.target;
    const entry = path === undefined ? undefined : findEntry(zip, path);
    return entry && { path: path!, entry };
  };

  // 항목 하나를 여러 시트가 가리킬 수 있어, 아주 작은 파일로도 시트 수만 장을 만들 수 있다.
  if (childrenOf("sheets").length > MAX_SHEETS) throw tooLarge("sheets");
  const sheets: SheetPart[] = [];
  for (const { attrs } of childrenOf("sheets")) {
    const relation = relations.find(({ id }) => id === attrs.get("id"));
    if (!relation) throw corrupt("missing-part");
    if (relation.kind === "chartsheet") tally.add("chart-sheet");
    else if (/macrosheet$/i.test(relation.kind)) tally.add("macro");
    else if (relation.kind !== "worksheet") tally.add("other", 1, relation.kind);
    else {
      const entry = findEntry(zip, relation.target);
      if (!entry) throw corrupt("missing-part");
      const state = attrs.get("state");
      sheets.push({
        name: decodeXString(attrs.get("name") ?? ""),
        path: relation.target,
        entry,
        hidden: state === "hidden" || state === "veryHidden",
      });
    }
  }
  if (!sheets.length) throw unsupported("no-worksheet");

  for (const { attrs } of childrenOf("definedNames")) if (!QUIET_NAMES.test(attrs.get("name") ?? "")) tally.add("defined-name");
  // openpyxl은 보호하지 않은 파일에도 빈 `<workbookProtection/>`을 적는다.
  const protection = root.children.find(({ name }) => name === "workbookProtection")?.attrs;
  if (["lockStructure", "lockWindows", "lockRevision"].some((name) => isTrue(protection?.get(name)))) tally.add("protection");
  await countRelations(source, relations, tally);

  const theme = partOf("theme");
  const standalone = !!theme && !findEntry(zip, relationsPath(theme.path));
  if (theme && !standalone) tally.add("theme");
  return {
    sheets,
    styles: partOf("styles")?.entry,
    strings: partOf("sharedStrings")?.entry,
    theme: theme && { entry: theme.entry, standalone },
    date1904: isTrue(root.children.find(({ name }) => name === "workbookPr")?.attrs.get("date1904")),
    dropped: tally.items,
  };
}
