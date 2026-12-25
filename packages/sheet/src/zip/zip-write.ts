import type { Fail, Ok } from "../model/types";
import { crc32 } from "./crc32";
import type { Pace } from "./pace";

const BATCH_CHARS = 64 * 1024;
const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

type Bytes = Uint8Array<ArrayBuffer>;

export interface ZipPart {
  /** ASCII 이름. */
  name: string;
  /** 이어 붙이면 내용이 되는 글자 조각. 큰 부분은 생성기로 주고 조각을 64KB보다 작게 한다. 서로게이트 쌍을 조각 사이에서 가르지 않는다. */
  pieces: Iterable<string>;
}

function* batches(pieces: Iterable<string>): Generator<string> {
  let text = "";
  for (const piece of pieces) {
    text += piece;
    if (text.length < BATCH_CHARS) continue;
    yield text;
    text = "";
  }
  if (text) yield text;
}

/** 로컬 머리글과 중앙 디렉터리에 똑같이 들어가는 26바이트. */
function sharedFields(crc: number, compressedSize: number, size: number, nameLength: number): Bytes {
  const view = new DataView(new ArrayBuffer(26));
  view.setUint16(0, 20, true); // 필요한 버전 2.0
  view.setUint16(4, 8, true); // deflate
  view.setUint16(8, 0x21, true); // 1980-01-01
  view.setUint32(10, crc, true);
  view.setUint32(14, compressedSize, true);
  view.setUint32(18, size, true);
  view.setUint16(22, nameLength, true);
  return new Uint8Array(view.buffer);
}

/**
 * 부분을 받은 차례대로 묶는다.
 * shortcut: zip64를 쓰지 않아 4GB와 65,534개를 넘으면 깨진다. 문서 한계(400만 칸)를 그만큼 올릴 때 바꾼다.
 */
export async function writeZip(parts: Iterable<ZipPart>, pace: Pace): Promise<Ok<{ blob: Blob }> | Fail<"unsupported-browser">> {
  const encoder = new TextEncoder();
  const body: BlobPart[] = [];
  const directory: Bytes[] = [];
  let offset = 0;
  let directorySize = 0;
  let count = 0;

  for (const { name, pieces } of parts) {
    let deflater: CompressionStream;
    try {
      deflater = new CompressionStream("deflate-raw");
    } catch {
      return { ok: false, code: "unsupported-browser" };
    }
    // 읽는 쪽을 먼저 걸어 둔다. 안 그러면 버퍼가 차서 쓰기가 멈춘다.
    const compressing = new Response(deflater.readable).arrayBuffer();
    const writer = deflater.writable.getWriter();
    let crc = 0;
    let size = 0;
    for (const text of batches(pieces)) {
      const bytes = encoder.encode(text);
      crc = crc32(crc, bytes);
      size += bytes.length;
      await writer.write(bytes);
      await pace.tick();
    }
    await writer.close();
    const compressed = await compressing;

    const nameBytes = encoder.encode(name);
    const fields = sharedFields(crc, compressed.byteLength, size, nameBytes.length);
    body.push(new Uint8Array([0x50, 0x4b, 3, 4]), fields, nameBytes, compressed);

    const central = new Uint8Array(46 + nameBytes.length);
    central.set([0x50, 0x4b, 1, 2, 20, 0]);
    central.set(fields, 6);
    new DataView(central.buffer).setUint32(42, offset, true);
    central.set(nameBytes, 46);
    directory.push(central);

    offset += 30 + nameBytes.length + compressed.byteLength;
    directorySize += central.length;
    count++;
  }

  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, count, true);
  end.setUint16(10, count, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return { ok: true, blob: new Blob([...body, ...directory, end], { type: XLSX_TYPE }) };
}
