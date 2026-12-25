import { crc32 as nodeCrc32, deflateRawSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crc32 } from "./crc32";
import { createPace, type Pace } from "./pace";
import { findEntry, openZip, readEntry, readEntryBytes, type ZipArchive } from "./zip-read";

interface Item {
  name: string;
  data?: Uint8Array;
  method?: number;
  flags?: number;
  crc?: number;
  size?: number;
  compressedSize?: number;
  offset?: number;
  /** 로컬 머리글의 크기·CRC를 0으로 둔다(데이터 서술자를 쓰는 파일의 꼴). */
  descriptor?: boolean;
  extra?: number;
}

/** 우리 쓰기에 기대지 않는 zip. 항목 값을 마음대로 속일 수 있다. */
function makeZip(items: Item[], end: { count?: number; size?: number; offset?: number; comment?: string } = {}): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const item of items) {
    const data = item.data ?? Buffer.from(`내용 ${item.name}`);
    const method = item.method ?? 8;
    const body = method === 8 ? deflateRawSync(data) : Buffer.from(data);
    const name = Buffer.from(item.name);
    const flags = (item.flags ?? 0) | (item.descriptor ? 8 : 0);
    const crc = item.crc ?? nodeCrc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(flags, 6);
    local.writeUInt16LE(method, 8);
    if (!item.descriptor) {
      local.writeUInt32LE(crc, 14);
      local.writeUInt32LE(body.length, 18);
      local.writeUInt32LE(data.length, 22);
    }
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(item.extra ?? 0, 28);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(flags, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(item.compressedSize ?? body.length, 20);
    central.writeUInt32LE(item.size ?? data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(item.offset ?? offset, 42);
    centrals.push(central, name);
    const parts = [local, name, Buffer.alloc(item.extra ?? 0), body, Buffer.alloc(item.descriptor ? 16 : 0)];
    locals.push(...parts);
    offset += parts.reduce((sum, part) => sum + part.length, 0);
  }
  const directory = Buffer.concat(centrals);
  const comment = Buffer.from(end.comment ?? "");
  const tail = Buffer.alloc(22);
  tail.writeUInt32LE(0x06054b50, 0);
  tail.writeUInt16LE(end.count ?? items.length, 8);
  tail.writeUInt16LE(end.count ?? items.length, 10);
  tail.writeUInt32LE(end.size ?? directory.length, 12);
  tail.writeUInt32LE(end.offset ?? offset, 16);
  tail.writeUInt16LE(comment.length, 20);
  return Buffer.concat([...locals, directory, tail, comment]);
}

const MB = 1024 * 1024;
const blobOf = (bytes: Uint8Array) => new Blob([new Uint8Array(bytes)]);
const open = (bytes: Uint8Array, maxBytes = 256 * MB) => openZip(blobOf(bytes), maxBytes);
const noise = (length: number) => Uint8Array.from({ length }, (_, i) => (Math.imul(i, 2654435761) >>> 13) & 255);

async function mustOpen(bytes: Uint8Array, maxBytes?: number): Promise<ZipArchive> {
  const result = await open(bytes, maxBytes);
  if (!result.ok) throw new Error(JSON.stringify(result));
  return result.zip;
}

let pace: Pace;
beforeEach(() => void (pace = createPace()));
afterEach(() => {
  pace.close();
  vi.unstubAllGlobals();
});
const read = async (zip: ZipArchive, name: string) => readEntryBytes(zip, findEntry(zip, name)!, pace);
const fail = (code: string, reason: string) => ({ ok: false, code, detail: { reason } });

it("CRC32는 조각으로 나눠 이어도 node:zlib와 같다", () => {
  const bytes = noise(100_000);
  expect(crc32(0, bytes)).toBe(nodeCrc32(bytes));
  expect(crc32(crc32(0, bytes.subarray(0, 777)), bytes.subarray(777))).toBe(nodeCrc32(bytes));
  expect(crc32(0, new Uint8Array())).toBe(0);
});

describe("읽기", () => {
  it("압축한 항목, 그대로 담은 항목, 빈 항목을 읽는다. 이름의 대소문자는 가리지 않는다", async () => {
    const big = noise(300_000);
    const zip = await mustOpen(
      makeZip([{ name: "xl/" }, { name: "xl/Big.xml", data: big, extra: 9 }, { name: "raw", data: big, method: 0 }, { name: "empty", data: new Uint8Array() }]),
    );
    expect([...zip.entries.keys()]).toEqual(["xl/big.xml", "raw", "empty"]);
    for (const [name, data] of [["XL/big.xml", big], ["raw", big], ["empty", new Uint8Array()]] as const) {
      const result = await read(zip, name);
      expect(result.ok && Buffer.compare(result.bytes, data)).toBe(0);
    }
    expect(zip.inflatedBytes).toBe(600_000);
  });

  it("폴더를 역슬래시로 나눈 이름도 찾는다", async () => {
    const zip = await mustOpen(makeZip([{ name: "xl\\" }, { name: "xl\\Workbook.xml" }]));
    expect([...zip.entries.keys()]).toEqual(["xl/workbook.xml"]);
    expect(await read(zip, "xl/workbook.xml")).toMatchObject({ ok: true });
  });

  it("데이터 서술자를 쓴 파일과 끝에 설명이 붙은 파일은 정상이다", async () => {
    const zip = await mustOpen(makeZip([{ name: "a", descriptor: true }, { name: "b", descriptor: true }], { comment: "x".repeat(65535) }));
    expect(await read(zip, "a")).toMatchObject({ ok: true });
    expect(await read(zip, "b")).toMatchObject({ ok: true });
  });

  it("64KB 이하 조각으로 넘기고, false를 돌려주면 거기서 멈춘다", async () => {
    const zip = await mustOpen(makeZip([{ name: "a", data: noise(500_000), method: 0 }, { name: "z", data: Buffer.alloc(50 * MB) }]));
    const sizes: number[] = [];
    await readEntry(zip, findEntry(zip, "a")!, pace, (bytes) => void sizes.push(bytes.length));
    expect(Math.max(...sizes)).toBeLessThanOrEqual(65536);
    let calls = 0;
    expect(await readEntry(zip, findEntry(zip, "z")!, pace, () => ++calls < 3)).toEqual({ ok: true });
    expect(calls).toBe(3);
    expect(zip.inflatedBytes).toBeLessThan(18 * MB);
  });

  it("받는 쪽이 던진 것은 깨진 파일로 바꾸지 않는다", async () => {
    const zip = await mustOpen(makeZip([{ name: "a" }]));
    const bug = new Error("버그");
    await expect(
      readEntry(zip, findEntry(zip, "a")!, pace, () => {
        throw bug;
      }),
    ).rejects.toBe(bug);
  });
});

describe("풀린 크기 한계", () => {
  const tooLarge = { ok: false, code: "too-large", detail: { limit: "uncompressedBytes" } };
  const zeros = Buffer.alloc(100 * MB);

  it("표기된 합이 넘으면 풀지 않는다. 한계와 같으면 받는다", async () => {
    const bytes = makeZip([{ name: "a", data: Buffer.alloc(600) }, { name: "b", data: Buffer.alloc(400) }]);
    expect(await open(bytes, 999)).toEqual(tooLarge);
    const zip = await mustOpen(bytes, 1000);
    expect(await read(zip, "a")).toMatchObject({ ok: true });
    expect(await read(zip, "b")).toMatchObject({ ok: true });
  });

  it("크기를 속인 폭탄은 한계 + 한 조각 안에서 멈춘다", async () => {
    const zip = await mustOpen(makeZip([{ name: "a", data: zeros, size: 100 }]), 4 * MB);
    let passed = 0;
    expect(await readEntry(zip, findEntry(zip, "a")!, pace, (bytes) => void (passed += bytes.length))).toEqual(tooLarge);
    expect(passed).toBeLessThanOrEqual(4 * MB);
    expect(zip.inflatedBytes).toBeLessThan(4 * MB + 17 * MB);
  });

  it("압축 입력을 16KB보다 크게 넣지 않는다", { timeout: 30_000 }, async () => {
    const seen: number[] = [];
    const Real = DecompressionStream;
    vi.stubGlobal(
      "DecompressionStream",
      class {
        constructor(format: CompressionFormat) {
          const real = new Real(format);
          const spy = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
            transform(chunk, controller) {
              seen.push(chunk.length);
              controller.enqueue(chunk);
            },
          });
          return { writable: spy.writable, readable: spy.readable.pipeThrough(real) };
        }
      },
    );
    const zip = await mustOpen(makeZip([{ name: "a", data: noise(300_000) }, { name: "z", data: zeros }]));
    expect(await read(zip, "z")).toMatchObject({ ok: true });
    expect(seen.length).toBeGreaterThan(5);
    expect(Math.max(...seen)).toBeLessThanOrEqual(16384);
  });

  it("여러 항목이 같은 본문을 가리켜도 합계로 센다", async () => {
    const item = { name: "a", data: Buffer.alloc(3 * MB), size: 1 };
    const zip = await mustOpen(makeZip([item, { ...item, name: "b", offset: 0 }]), 4 * MB);
    expect(await readEntry(zip, findEntry(zip, "a")!, pace, () => {})).toEqual(fail("corrupt", "checksum"));
    expect(await readEntry(zip, findEntry(zip, "b")!, pace, () => {})).toEqual(tooLarge);
  });
});

describe("깨진 파일은 던지지 않고 까닭을 돌려준다", () => {
  const good = makeZip([{ name: "a", data: noise(50_000) }, { name: "b" }]);

  it("어디서 잘려도 corrupt다", async () => {
    const small = makeZip([{ name: "a" }, { name: "b" }]);
    for (let length = 0; length < small.length; length++) {
      expect(await open(small.subarray(0, length))).toMatchObject({ ok: false, code: "corrupt" });
    }
  });

  it("아무 바이트나 바꿔도 던지지 않고, 받은 내용은 원본과 같다", async () => {
    const small = makeZip([{ name: "a" }]);
    const original = Buffer.from("내용 a");
    for (let at = 0; at < small.length; at++) {
      for (const flip of [0x01, 0xff]) {
        const bytes = Buffer.from(small);
        bytes[at]! ^= flip;
        const opened = await open(bytes);
        if (!opened.ok) continue;
        for (const entry of opened.zip.entries.values()) {
          const result = await readEntryBytes(opened.zip, entry, pace);
          if (result.ok) expect(Buffer.compare(result.bytes, original)).toBe(0);
        }
      }
    }
  });

  it.each<[string, Uint8Array, unknown]>([
    ["zip 아님", Buffer.from("PK\u0003\u0004 그 밖의 글자가 이어지는 파일"), fail("corrupt", "no-directory")],
    ["이름 겹침", makeZip([{ name: "xl/a.xml" }, { name: "XL/A.xml" }]), fail("corrupt", "duplicate-name")],
    ["역슬래시만 다른 이름", makeZip([{ name: "xl/a.xml" }, { name: "xl\\a.xml" }]), fail("corrupt", "duplicate-name")],
    ["항목 위치가 범위 밖", makeZip([{ name: "a", offset: 0x7fffffff }]), fail("corrupt", "bad-range")],
    ["항목 길이가 범위 밖", makeZip([{ name: "a", compressedSize: 0x7fffffff }]), fail("corrupt", "bad-range")],
    ["목록 위치가 범위 밖", makeZip([{ name: "a" }], { offset: 0x7fffffff }), fail("corrupt", "bad-directory")],
    ["목록 수가 많음", makeZip([{ name: "a" }], { count: 2 }), fail("corrupt", "bad-directory")],
    ["목록 수가 적음", makeZip([{ name: "a" }, { name: "b" }], { count: 1 }), fail("corrupt", "bad-directory")],
    ["zip64 목록", makeZip([{ name: "a" }], { count: 0xffff }), fail("unsupported-format", "zip64")],
    ["zip64 항목", makeZip([{ name: "a", size: 0xffffffff }]), fail("unsupported-format", "zip64")],
    ["암호", makeZip([{ name: "a", flags: 1 }]), { ok: false, code: "encrypted" }],
  ])("%s", async (_, bytes, expected) => {
    expect(await open(bytes)).toEqual(expected);
  });

  it("본문: CRC, 크기 표기, 압축 길이, 로컬 머리글, 압축 방식", async () => {
    const cases: [Item, unknown][] = [
      [{ name: "a", crc: 1 }, fail("corrupt", "checksum")],
      [{ name: "a", size: 3 }, fail("corrupt", "checksum")],
      [{ name: "a", data: noise(50_000), compressedSize: 1000 }, fail("corrupt", "bad-data")],
      [{ name: "a", offset: 5 }, fail("corrupt", "bad-range")],
      [{ name: "a", method: 12 }, fail("unsupported-format", "compression-method")],
    ];
    for (const [item, expected] of cases) {
      const zip = await mustOpen(makeZip([item, { name: "b" }]));
      expect(await read(zip, "a")).toEqual(expected);
      expect(await read(zip, "b")).toMatchObject({ ok: true });
    }
  });

  it("고른 뒤에 파일을 읽을 수 없게 되면 corrupt다", async () => {
    const gone = Object.assign(blobOf(good), { slice: () => ({ arrayBuffer: () => Promise.reject(new DOMException("x", "NotReadableError")) }) });
    expect(await openZip(gone as unknown as Blob, MB)).toEqual(fail("corrupt", "unreadable"));
  });

  it("deflate-raw를 모르는 브라우저", async () => {
    const zip = await mustOpen(good);
    vi.stubGlobal("DecompressionStream", undefined);
    expect(await read(zip, "a")).toEqual({ ok: false, code: "unsupported-browser" });
  });
});
