import { crc32, inflateRawSync } from "node:zlib";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createPace, type Pace } from "./pace";
import { openZip, readEntryBytes } from "./zip-read";
import { writeZip, type ZipPart } from "./zip-write";

let pace: Pace;
beforeEach(() => void (pace = createPace()));
afterEach(() => {
  pace.close();
  vi.unstubAllGlobals();
});

async function write(parts: ZipPart[]): Promise<Blob> {
  const result = await writeZip(parts, pace);
  if (!result.ok) throw new Error(result.code);
  return result.blob;
}

function* rows(count: number) {
  for (let i = 0; i < count; i++) yield `<row r="${i + 1}"><c><v>${i * 7}</v></c><c t="s">한글😀</c></row>`;
}

it("머리글과 중앙 디렉터리의 값이 맞고, 차례와 내용이 그대로다", async () => {
  const parts = [
    { name: "[Content_Types].xml", text: "<Types/>" },
    { name: "xl/worksheets/sheet1.xml", text: [...rows(20_000)].join("") },
    { name: "empty.xml", text: "" },
  ];
  const blob = await write(parts.map(({ name, text }, i) => ({ name, pieces: i === 1 ? rows(20_000) : [text] })));
  expect(blob.type).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  const zip = Buffer.from(await blob.arrayBuffer());

  // 우리 읽기에 기대지 않고 바이트로 본다.
  const end = zip.length - 22;
  expect(zip.readUInt32LE(end)).toBe(0x06054b50);
  expect([zip.readUInt16LE(end + 8), zip.readUInt16LE(end + 10)]).toEqual([3, 3]);
  let central = zip.readUInt32LE(end + 16);
  expect(central + zip.readUInt32LE(end + 12)).toBe(end);
  let local = 0;
  for (const { name, text } of parts) {
    const content = Buffer.from(text);
    expect(zip.readUInt32LE(local)).toBe(0x04034b50);
    expect(zip.readUInt32LE(central)).toBe(0x02014b50);
    expect(zip.subarray(central + 6, central + 32)).toEqual(zip.subarray(local + 4, local + 30));
    expect(zip.readUInt32LE(central + 42)).toBe(local);
    // 버전 20, flags 0, method 8, 시각 0, 1980-01-01
    expect([0, 2, 4, 6, 8].map((at) => zip.readUInt16LE(local + 4 + at))).toEqual([20, 0, 8, 0, 0x21]);
    expect(zip.readUInt32LE(local + 14)).toBe(crc32(content));
    expect(zip.readUInt32LE(local + 22)).toBe(content.length);
    const nameEnd = local + 30 + name.length;
    expect(zip.toString("latin1", local + 30, nameEnd)).toBe(name);
    expect(zip.toString("latin1", central + 46, central + 46 + name.length)).toBe(name);
    const bodyEnd = nameEnd + zip.readUInt32LE(local + 18);
    expect(inflateRawSync(zip.subarray(nameEnd, bodyEnd)).equals(content)).toBe(true);
    local = bodyEnd;
    central += 46 + name.length;
  }
  expect(local).toBe(zip.readUInt32LE(end + 16));
});

it("쓴 파일을 우리 읽기로 다시 읽는다", async () => {
  const blob = await write([{ name: "a.xml", pieces: rows(5000) }]);
  const opened = await openZip(blob, 1e8);
  if (!opened.ok) throw new Error(opened.code);
  const result = await readEntryBytes(opened.zip, opened.zip.entries.get("a.xml")!, pace);
  expect(result.ok && new TextDecoder().decode(result.bytes)).toBe([...rows(5000)].join(""));
});

it("쓰는 도중에 다른 일감이 돌고 진행을 알린다", async () => {
  pace.close();
  const seen: number[] = [];
  pace = createPace((fraction) => seen.push(fraction));
  let turns = 0;
  const timer = setInterval(() => turns++, 1);
  function* pieces() {
    for (let i = 0; i < 100; i++) {
      pace.fraction = i / 100;
      yield [...rows(1000)].join("");
    }
  }
  await write([{ name: "a.xml", pieces: pieces() }]);
  clearInterval(timer);
  expect(turns).toBeGreaterThan(3);
  expect(seen.length).toBeGreaterThan(3);
  expect(seen).toEqual([...seen].sort((a, b) => a - b));
});

it("조각을 만들다 던진 것은 그대로 올라온다", async () => {
  const bug = new Error("버그");
  function* pieces(): Generator<string> {
    yield "a";
    throw bug;
  }
  await expect(writeZip([{ name: "a", pieces: pieces() }], pace)).rejects.toBe(bug);
});

it("deflate-raw를 모르는 브라우저", async () => {
  vi.stubGlobal("CompressionStream", undefined);
  expect(await writeZip([{ name: "a", pieces: [] }], pace)).toEqual({ ok: false, code: "unsupported-browser" });
});
