import { checkWorkbook } from "../model/check";
import { createSheet } from "../model/sheet";
import type { DroppedItem, Fail, Limits, Ok, ReadErrorCode, Workbook } from "../model/types";
import { DEFAULT_LIMITS, MAX_FORMATS, emptyWorkbook } from "../model/workbook";
import { DEFAULT_STYLES, parseStyles } from "../styles/parse";
import { decodeUtf8 } from "../xml/decode";
import { XmlError } from "../xml/scan";
import { type Pace, createPace } from "../zip/pace";
import { openZip } from "../zip/zip-read";
import { ReadError, type Source, corrupt, readBook, readBytes, tooLarge, unwrap } from "./package";
import { clearCovered, readSheet } from "./sheet-meta";
import { readStrings } from "./strings";

interface ReadOptions {
  limits?: Partial<Limits>;
  onProgress?: (fraction: number) => void;
}

const ZIP = 0x504b0304;
const CFB = 0xd0cf11e0;
const SCAN_STEP = 1024 * 1024;

/** 고른 뒤에 파일이 지워지거나 바뀌면 브라우저가 읽기를 거절한다. */
async function readRange(file: Blob, from: number, to: number): Promise<ArrayBuffer> {
  return file
    .slice(from, to)
    .arrayBuffer()
    .catch(() => {
      throw corrupt("unreadable");
    });
}

/** 암호를 건 xlsx와 옛 xls는 둘 다 CFB 묶음이다. 묶음의 목록에 든 스트림 이름으로 가른다. */
async function isEncrypted(file: Blob): Promise<boolean> {
  // 목록은 구역이 흩어질 수 있어 따라가지 않고 이름을 찾는다. 이름은 짝수 자리에서 시작하고 구역을 넘지 않는다.
  const decoder = new TextDecoder("utf-16le");
  for (let at = 0; at < file.size; at += SCAN_STEP) {
    if (decoder.decode(await readRange(file, at, at + SCAN_STEP)).includes("EncryptedPackage")) return true;
  }
  return false;
}

async function read(file: Blob, { limits }: ReadOptions, pace: Pace): Promise<Workbook> {
  if (file.size > (limits?.maxFileBytes ?? DEFAULT_LIMITS.maxFileBytes)) throw tooLarge("fileBytes");
  const head = await readRange(file, 0, 4);
  const magic = head.byteLength === 4 ? new DataView(head).getUint32(0) : 0;
  if (magic === CFB && (await isEncrypted(file))) throw new ReadError("encrypted");
  if (magic !== ZIP) throw new ReadError("not-xlsx");

  const { zip } = unwrap(await openZip(file, limits?.maxUncompressedBytes ?? DEFAULT_LIMITS.maxUncompressedBytes));
  const source: Source = { zip, pace, total: Infinity };
  const book = await readBook(source);
  source.total = zip.inflatedBytes;
  for (const entry of [book.styles, book.theme?.entry, book.strings, ...book.sheets.map((sheet) => sheet.entry)])
    source.total += entry?.size ?? 0;

  const stylesXml = book.styles ? decodeUtf8(await readBytes(source, book.styles)) : DEFAULT_STYLES;
  const themeXml = book.theme ? await readBytes(source, book.theme.entry) : null;
  const styles = parseStyles(stylesXml, themeXml && decodeUtf8(themeXml));
  if (styles.cellXfs.length > MAX_FORMATS) throw tooLarge("formats");

  const workbook = emptyWorkbook(styles, limits);
  workbook.date1904 = book.date1904;
  workbook.dropped = book.dropped;
  if (book.theme?.standalone) workbook.themeXml = themeXml;
  if (book.strings) await readStrings(source, book.strings, workbook);

  let cells = 0;
  for (const part of book.sheets) {
    const sheet = createSheet(part.name);
    workbook.sheets.push(sheet);
    cells += await readSheet(source, part, sheet, workbook, workbook.limits.maxCells - cells);
  }

  const problem = checkWorkbook(workbook);
  if (problem) throw corrupt(problem);
  workbook.sheets.forEach(clearCovered);
  // 앱은 문서를 받자마자 그린다. 여기까지의 일과 한 덩어리가 되면 화면이 그만큼 길게 멈춘다.
  await pace.tick();
  return workbook;
}

/** xlsx 파일을 새 문서로 읽는다. 오류는 던지지 않고 코드로 돌려준다. */
export async function readXlsx(file: Blob, options: ReadOptions = {}): Promise<Ok<{ workbook: Workbook }> | Fail<ReadErrorCode>> {
  const pace = createPace(options.onProgress);
  let workbook: Workbook;
  try {
    workbook = await read(file, options, pace);
  } catch (error) {
    if (error instanceof ReadError) return error.fail;
    if (error instanceof XmlError) return { ok: false, code: "corrupt", detail: { reason: "xml" } };
    // 그 밖은 코드의 잘못이다. 깨진 파일로 바꾸면 버그가 숨는다.
    throw error;
  } finally {
    pace.close();
  }
  options.onProgress?.(1);
  return { ok: true, workbook };
}

/** 받을 때 빠지는 것. 읽을 때 한 번 센 수라, 그 뒤에 수식 칸을 지워도 줄지 않는다. */
export function getDropped(workbook: Workbook): DroppedItem[] {
  return [...workbook.dropped, ...workbook.sheets.flatMap((sheet) => sheet.dropped)];
}
