import { crc32, deflateRawSync, inflateRawSync } from "node:zlib";

/** 꾸러미의 부분. 이름 → XML 글자나 바이트. 키 순서대로 묶는다. */
export type Parts = Record<string, string | Uint8Array | ZipPart>;

export interface ZipPart {
  data: string | Uint8Array;
  /** 압축하지 않고 넣는다(method 0). */
  stored?: boolean;
  /** 크기와 CRC를 로컬 머리글이 아니라 데이터 뒤에 적는다(스트림으로 쓰는 도구의 꼴). */
  descriptor?: boolean;
  /** 거짓으로 적을 값. */
  size?: number;
  crc?: number;
}

const encoder = new TextEncoder();
const DATE_1980 = (1 << 5) | 1;

/** 우리 zip 쓰기와 무관한 zip. 읽기 시험이 같은 실수를 나눠 갖지 않게 한다. */
export function zipFixture(parts: Parts): Uint8Array<ArrayBuffer> {
  const body: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [path, value] of Object.entries(parts)) {
    const part: ZipPart = typeof value === "string" || value instanceof Uint8Array ? { data: value } : value;
    const raw = typeof part.data === "string" ? encoder.encode(part.data) : part.data;
    const data = part.stored ? raw : deflateRawSync(raw);
    const name = encoder.encode(path);
    const flags = part.descriptor ? 8 : 0;
    const method = part.stored ? 0 : 8;
    const sums = [part.crc ?? crc32(raw), data.length, part.size ?? raw.length];

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(flags, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(DATE_1980, 12);
    if (!part.descriptor) sums.forEach((n, i) => local.writeUInt32LE(n, 14 + i * 4));
    local.writeUInt16LE(name.length, 26);

    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(20, 4);
    entry.writeUInt16LE(20, 6);
    entry.writeUInt16LE(flags, 8);
    entry.writeUInt16LE(method, 10);
    entry.writeUInt16LE(DATE_1980, 14);
    sums.forEach((n, i) => entry.writeUInt32LE(n, 16 + i * 4));
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(offset, 42);
    central.push(entry, name);

    const chunks: Uint8Array[] = [local, name, data];
    if (part.descriptor) {
      const tail = Buffer.alloc(16);
      tail.writeUInt32LE(0x08074b50, 0);
      sums.forEach((n, i) => tail.writeUInt32LE(n, 4 + i * 4));
      chunks.push(tail);
    }
    body.push(...chunks);
    offset += chunks.reduce((n, c) => n + c.length, 0);
  }
  const count = central.length / 2;
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(count, 8);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(central.reduce((n, c) => n + c.length, 0), 12);
  end.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...body, ...central, end]));
}

export interface ZipItem {
  name: string;
  method: number;
  flags: number;
  data: Uint8Array;
}

/** 엄한 zip 읽기. 머리글이 어긋나거나 CRC가 틀리면 던진다. zip 끝에 주석이 없다고 본다. */
export function unzipFixture(bytes: Uint8Array): ZipItem[] {
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const fail = (what: string): never => {
    throw new Error(`zip: ${what}`);
  };
  const end = buf.length - 22;
  if (end < 0 || buf.readUInt32LE(end) !== 0x06054b50) fail("꼬리가 없다");
  const count = buf.readUInt16LE(end + 10);
  let at = buf.readUInt32LE(end + 16);
  if (at + buf.readUInt32LE(end + 12) !== end || buf.readUInt16LE(end + 8) !== count) fail("꼬리의 수나 위치가 틀렸다");
  const start = at;
  let dataEnd = 0;
  const items: ZipItem[] = [];
  for (let i = 0; i < count; i++) {
    if (at + 46 > end || buf.readUInt32LE(at) !== 0x02014b50) fail("중앙 디렉터리가 깨졌다");
    const flags = buf.readUInt16LE(at + 8);
    const method = buf.readUInt16LE(at + 10);
    const packed = buf.readUInt32LE(at + 20);
    const nameEnd = at + 46 + buf.readUInt16LE(at + 28);
    const offset = buf.readUInt32LE(at + 42);
    const name = buf.toString("utf8", at + 46, nameEnd);
    if (offset !== dataEnd || buf.readUInt32LE(offset) !== 0x04034b50) fail(`로컬 머리글의 자리가 틀렸다: ${name}`);
    const sameSums = flags & 8 || buf.compare(buf, at + 16, at + 28, offset + 14, offset + 26) === 0;
    const sameKind = buf.compare(buf, at + 8, at + 12, offset + 6, offset + 10) === 0;
    const from = offset + 30 + buf.readUInt16LE(offset + 26) + buf.readUInt16LE(offset + 28);
    const sameName = buf.toString("utf8", offset + 30, offset + 30 + buf.readUInt16LE(offset + 26)) === name;
    if (!sameSums || !sameKind || !sameName) fail(`로컬 머리글과 중앙 디렉터리가 다르다: ${name}`);
    if (method !== 0 && method !== 8) fail(`압축 방식 ${method}: ${name}`);
    const raw = buf.subarray(from, from + packed);
    const data = method === 8 ? inflateRawSync(raw) : raw;
    if (data.length !== buf.readUInt32LE(at + 24)) fail(`푼 크기가 다르다: ${name}`);
    if (crc32(data) !== buf.readUInt32LE(at + 16)) fail(`CRC가 다르다: ${name}`);
    items.push({ name, method, flags, data });
    dataEnd = from + packed + (flags & 8 ? 16 : 0);
    at = nameEnd + buf.readUInt16LE(at + 30) + buf.readUInt16LE(at + 32);
  }
  if (at !== end || dataEnd !== start) fail("항목 사이에 남는 바이트가 있다");
  return items;
}
