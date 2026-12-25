import { describe, expect, it } from "vitest";
import { KIND, writeCell } from "../model/column-store";
import type { Limits } from "../model/types";
import { READABLE } from "../testing/fixtures";
import { type Parts, unzipFixture, zipFixture } from "../testing/zip-fixture";
import { readXlsx } from "../xlsx-read/read";
import { open, roundTrip, save } from "./round-trip";
import { putText, sampleBook } from "./sample-book";
import { differences } from "./same-document";

const read = (file: Uint8Array<ArrayBuffer>, limits: Partial<Limits> = {}) => readXlsx(new Blob([file]), { limits });

/** 늘 같은 차례를 주는 난수. */
function random(seed: number) {
  return (limit: number) => {
    seed = (Math.imul(seed, 1_103_515_245) + 12_345) & 0x7fffffff;
    return (seed >>> 8) % limit;
  };
}

describe("깨진 파일", () => {
  it("어디서 잘려도 열리지 않고, 던지지도 않는다", async () => {
    const file = await save(sampleBook());
    const pick = random(1);
    const lengths = [...Array.from({ length: 200 }, () => pick(file.length)), 0, 3, 4, 22, file.length - 1];
    for (const length of lengths) expect(await read(file.slice(0, length)), String(length)).toMatchObject({ ok: false });
  });

  it("한 바이트가 바뀌면 거절하거나, 열었으면 원래 문서와 같다", { timeout: 30_000 }, async () => {
    const file = await save(await open(zipFixture(READABLE.excel2016)));
    const original = await open(file);
    const pick = random(2);
    // 압축된 바이트만 바꾼다. 목록의 부분 이름이 바뀌면 부분이 없는 다른 파일이 된다.
    const end = new DataView(file.buffer).getUint32(file.length - 6, true);
    let rejected = 0;
    for (let i = 0; i < 400; i++) {
      const broken = file.slice();
      const at = pick(end);
      broken[at]! ^= 1 << pick(8);
      const result = await read(broken);
      if (result.ok) expect(differences(original, result.workbook), String(at)).toEqual([]);
      else rejected++;
    }
    expect(rejected).toBeGreaterThan(200);
  });

  /** 뜻이 있을 만한 자리에 틀린 것을 넣는다. */
  function damage(xml: string, pick: (limit: number) => number): string {
    const at = pick(xml.length);
    const tokens = ["<", ">", "/>", "</c>", "&", '"', "<c/>", "<row/>", "0", "-1", "99999999999", "1E999", "\u0000", "가", ' r="A1"', ""];
    return xml.slice(0, at) + tokens[pick(tokens.length)] + xml.slice(at + pick(4));
  }

  it("XML이 어떻게 틀려도 결과를 돌려주고, 연 문서는 받을 수도 있다", { timeout: 30_000 }, async () => {
    const pick = random(3);
    let opened = 0;
    let rejected = 0;
    for (const source of Object.values<Parts>(READABLE)) {
      const names = Object.keys(source).filter((name) => typeof source[name] === "string");
      for (let i = 0; i < 60; i++) {
        const name = names[pick(names.length)]!;
        const parts = { ...source, [name]: damage(String(source[name]), pick) };
        const result = await read(zipFixture(parts));
        if (result.ok) {
          opened++;
          expect(differences(result.workbook, await open(await save(result.workbook))), `${name}\n${String(parts[name])}`).toEqual([]);
        } else rejected++;
      }
    }
    expect(Math.min(opened, rejected)).toBeGreaterThan(50);
  });
});

describe("한계", () => {
  /** 걸린 한계의 이름. */
  async function limited(file: Uint8Array<ArrayBuffer>, limits: Partial<Limits>): Promise<string | number | undefined> {
    const result = await read(file, limits);
    return result.ok ? "열림" : result.detail?.limit;
  }

  it("우리가 쓴 파일은 한계와 꼭 같으면 열리고 하나만 모자라도 거절한다", async () => {
    const file = await save(sampleBook());
    const bytes = unzipFixture(file).reduce((sum, { data }) => sum + data.length, 0);
    // 첫 시트 25행 × 31열(병합과 행 서식까지), 둘째 2 × 16,384, 셋째는 비었다
    const cells = 25 * 31 + 2 * 16_384;
    expect(await limited(file, { maxFileBytes: file.length, maxUncompressedBytes: bytes, maxCells: cells })).toBe("열림");
    expect(await limited(file, { maxFileBytes: file.length - 1 })).toBe("fileBytes");
    expect(await limited(file, { maxUncompressedBytes: bytes - 1 })).toBe("uncompressedBytes");
    expect(await limited(file, { maxCells: cells - 1 })).toBe("cells");
  });

  it("한계를 넘는 글자는 쓰지 않고, 하나 짧으면 왕복한다", async () => {
    const workbook = sampleBook();
    putText(workbook, 0, 0, 0, "😀".repeat(16_383) + "a");
    await roundTrip(workbook);
    putText(workbook, 0, 0, 0, "a".repeat(32_768));
    await expect(save(workbook)).rejects.toThrow("text-too-long");
  });

  it("문서가 거절된 뒤에도 고치면 받을 수 있다", async () => {
    const workbook = sampleBook();
    writeCell(workbook.sheets[0]!, 0, 0, KIND.number, NaN, 0);
    await expect(save(workbook)).rejects.toThrow("non-finite");
    writeCell(workbook.sheets[0]!, 0, 0, KIND.number, 1, 0);
    await roundTrip(workbook);
  });
});
