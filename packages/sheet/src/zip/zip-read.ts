import type { Fail, Ok } from "../model/types";
import { crc32 } from "./crc32";
import type { Pace } from "./pace";

const END_LENGTH = 22;
const CENTRAL_LENGTH = 46;
const LOCAL_LENGTH = 30;
const NEED_ZIP64_16 = 0xffff;
const NEED_ZIP64_32 = 0xffffffff;

// DecompressionStream은 받은 조각 하나를 통째로 푼다. 넣는 조각의 크기가 한 번에 풀리는 양의 상한이 된다.
const INPUT_CHUNK = 16 * 1024;
// 풀린 조각이 2.8MB까지 오는 브라우저가 있어, 시계를 보는 간격을 따로 정한다.
const OUTPUT_CHUNK = 64 * 1024;

type Bytes = Uint8Array<ArrayBuffer>;

export type ZipErrorCode = "corrupt" | "encrypted" | "too-large" | "unsupported-format" | "unsupported-browser";
type Result<T = {}> = Ok<T> | Fail<ZipErrorCode>;

export interface ZipEntry {
  name: string;
  method: number;
  crc: number;
  compressedSize: number;
  /** 중앙 디렉터리에 적힌 값. 거짓일 수 있다. */
  size: number;
  offset: number;
}

export interface ZipArchive {
  blob: Blob;
  /** 열쇠는 소문자 이름이다. 꾸러미의 부분 이름은 대소문자를 가리지 않는다. 폴더 항목은 없다. */
  entries: Map<string, ZipEntry>;
  directoryOffset: number;
  maxBytes: number;
  /** 지금까지 모든 항목에서 실제로 풀린 바이트. */
  inflatedBytes: number;
}

const corrupt = (reason: string): Fail<ZipErrorCode> => ({ ok: false, code: "corrupt", detail: { reason } });
const unsupported = (reason: string): Fail<ZipErrorCode> => ({ ok: false, code: "unsupported-format", detail: { reason } });
const tooLarge = (): Fail<ZipErrorCode> => ({ ok: false, code: "too-large", detail: { limit: "uncompressedBytes" } });

/** 고른 뒤에 파일이 지워지거나 바뀌면 브라우저가 읽기를 거절한다. 그때 `null`이다. */
async function readRange(blob: Blob, from: number, to: number): Promise<DataView<ArrayBuffer> | null> {
  try {
    return new DataView(await blob.slice(from, to).arrayBuffer());
  } catch {
    return null;
  }
}

function findEnd(tail: DataView): number {
  for (let at = tail.byteLength - END_LENGTH; at >= 0; at--) {
    if (tail.getUint32(at, true) !== 0x06054b50) continue;
    if (at + END_LENGTH + tail.getUint16(at + 20, true) <= tail.byteLength) return at;
  }
  return -1;
}

/** 목록만 읽는다. `maxBytes`는 풀린 바이트 합계의 한계다. */
export async function openZip(blob: Blob, maxBytes: number): Promise<Result<{ zip: ZipArchive }>> {
  const tailStart = Math.max(0, blob.size - END_LENGTH - 0xffff);
  const tail = await readRange(blob, tailStart, blob.size);
  if (!tail) return corrupt("unreadable");
  const end = findEnd(tail);
  if (end < 0) return corrupt("no-directory");

  const count = tail.getUint16(end + 10, true);
  const directorySize = tail.getUint32(end + 12, true);
  const directoryOffset = tail.getUint32(end + 16, true);
  if (count === NEED_ZIP64_16 || directorySize === NEED_ZIP64_32 || directoryOffset === NEED_ZIP64_32) return unsupported("zip64");
  if (directoryOffset + directorySize > tailStart + end) return corrupt("bad-directory");

  const view = await readRange(blob, directoryOffset, directoryOffset + directorySize);
  if (!view) return corrupt("unreadable");

  const decoder = new TextDecoder();
  const entries = new Map<string, ZipEntry>();
  let declared = 0;
  let at = 0;
  for (let i = 0; i < count; i++) {
    if (at + CENTRAL_LENGTH > view.byteLength || view.getUint32(at, true) !== 0x02014b50) return corrupt("bad-directory");
    const nameLength = view.getUint16(at + 28, true);
    const next = at + CENTRAL_LENGTH + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    if (next > view.byteLength) return corrupt("bad-directory");
    // 데이터 서술자 비트(8)는 보지 않는다. 크기와 CRC를 중앙 디렉터리에서 읽으므로 상관없다.
    if (view.getUint16(at + 8, true) & 1) return { ok: false, code: "encrypted" };

    const entry: ZipEntry = {
      // 폴더를 `\`로 나누는 도구가 있다.
      name: decoder.decode(new Uint8Array(view.buffer, at + CENTRAL_LENGTH, nameLength)).replaceAll("\\", "/"),
      method: view.getUint16(at + 10, true),
      crc: view.getUint32(at + 16, true),
      compressedSize: view.getUint32(at + 20, true),
      size: view.getUint32(at + 24, true),
      offset: view.getUint32(at + 42, true),
    };
    at = next;
    if (entry.compressedSize === NEED_ZIP64_32 || entry.size === NEED_ZIP64_32 || entry.offset === NEED_ZIP64_32) return unsupported("zip64");
    if (entry.offset + LOCAL_LENGTH + entry.compressedSize > directoryOffset) return corrupt("bad-range");
    if (entry.name.endsWith("/")) continue;
    const key = entry.name.toLowerCase();
    if (entries.has(key)) return corrupt("duplicate-name");
    entries.set(key, entry);
    declared += entry.size;
  }
  if (at !== view.byteLength) return corrupt("bad-directory");
  if (declared > maxBytes) return tooLarge();
  return { ok: true, zip: { blob, entries, directoryOffset, maxBytes, inflatedBytes: 0 } };
}

export function findEntry(zip: ZipArchive, name: string): ZipEntry | undefined {
  return zip.entries.get(name.toLowerCase());
}

function rechunk(stream: ReadableStream<Bytes>): ReadableStream<Bytes> {
  const reader = stream.getReader();
  let chunk: Bytes | undefined;
  let at = 0;
  return new ReadableStream<Bytes>(
    {
      async pull(controller) {
        while (!chunk || at >= chunk.length) {
          const { done, value } = await reader.read();
          if (done) return controller.close();
          chunk = value;
          at = 0;
        }
        controller.enqueue(chunk.subarray(at, (at += INPUT_CHUNK)));
      },
      cancel: (reason) => reader.cancel(reason),
    },
    { highWaterMark: 0 },
  );
}

/**
 * 항목을 풀어 64KB 이하 조각으로 `onBytes`에 넘긴다. CRC는 끝에서야 맞춰 보므로 `ok`가 오기 전의 조각은 믿지 않는다.
 * `onBytes`가 `false`를 돌려주면 거기서 멈추고 `ok`로 끝낸다. 멈춘 까닭은 부르는 쪽이 안다.
 */
export async function readEntry(
  zip: ZipArchive,
  entry: ZipEntry,
  pace: Pace,
  onBytes: (bytes: Bytes) => boolean | void,
): Promise<Result> {
  if (entry.method !== 0 && entry.method !== 8) return unsupported("compression-method");
  const header = await readRange(zip.blob, entry.offset, entry.offset + LOCAL_LENGTH);
  if (!header) return corrupt("unreadable");
  if (header.getUint32(0, true) !== 0x04034b50) return corrupt("bad-range");
  const start = entry.offset + LOCAL_LENGTH + header.getUint16(26, true) + header.getUint16(28, true);
  if (start + entry.compressedSize > zip.directoryOffset) return corrupt("bad-range");

  let inflater: DecompressionStream | undefined;
  try {
    if (entry.method === 8) inflater = new DecompressionStream("deflate-raw");
  } catch {
    return { ok: false, code: "unsupported-browser" };
  }
  const input = rechunk(zip.blob.slice(start, start + entry.compressedSize).stream());
  const reader = (inflater ? input.pipeThrough(inflater) : input).getReader();

  let crc = 0;
  let size = 0;
  try {
    for (;;) {
      // 여기만 잡는다. onBytes나 진행 알림이 던진 것을 깨진 파일로 바꾸면 버그가 숨는다.
      const result = await reader.read().catch(() => null);
      if (!result) return corrupt("bad-data");
      if (result.done) break;
      const chunk = result.value as Bytes;
      size += chunk.length;
      zip.inflatedBytes += chunk.length;
      if (zip.inflatedBytes > zip.maxBytes) return tooLarge();
      for (let at = 0; at < chunk.length; at += OUTPUT_CHUNK) {
        const bytes = chunk.subarray(at, at + OUTPUT_CHUNK);
        crc = crc32(crc, bytes);
        if (onBytes(bytes) === false) return { ok: true };
        await pace.tick();
      }
    }
  } finally {
    // 다 읽었으면 아무 일도 하지 않는다.
    reader.cancel().catch(() => {});
  }
  // deflate-raw에는 검사합이 없어, 바이트가 뒤집혀도 오류 없이 다른 내용이 나온다.
  return size === entry.size && crc === entry.crc ? { ok: true } : corrupt("checksum");
}

/** 작은 부분(목록·관계·서식)을 한 덩어리로 읽는다. */
export async function readEntryBytes(zip: ZipArchive, entry: ZipEntry, pace: Pace): Promise<Result<{ bytes: Bytes }>> {
  const chunks: Bytes[] = [];
  const result = await readEntry(zip, entry, pace, (chunk) => void chunks.push(chunk));
  if (!result.ok) return result;
  const bytes = new Uint8Array(entry.size);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.length;
  }
  return { ok: true, bytes };
}
