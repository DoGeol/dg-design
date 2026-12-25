import { expect, it } from "vitest";
import { unzipFixture, zipFixture } from "./zip-fixture";

it("묶은 것을 그대로 푼다", () => {
  const bytes = zipFixture({
    "가.txt": "한글",
    "b.bin": new Uint8Array([0, 255]),
    c: { data: "압축 안 함", stored: true },
    d: { data: "크기를 뒤에", descriptor: true },
    e: "",
  });
  const items = unzipFixture(bytes);
  expect(items.map(({ name, method, flags }) => [name, method, flags])).toEqual([
    ["가.txt", 8, 0],
    ["b.bin", 8, 0],
    ["c", 0, 0],
    ["d", 8, 8],
    ["e", 8, 0],
  ]);
  expect(items.map(({ data }) => Buffer.from(data).toString("latin1"))).toEqual(
    ["한글", null, "압축 안 함", "크기를 뒤에", ""].map((text) =>
      text === null ? "\x00\xff" : Buffer.from(text).toString("latin1"),
    ),
  );
});

it("압축하지 않은 항목의 바이트가 명세와 같다", () => {
  // "123456789"의 CRC32는 cbf43926이다.
  const hex = Buffer.from(zipFixture({ a: { data: "123456789", stored: true } })).toString("hex");
  expect(hex).toBe(
    "504b0304" + "1400" + "0000" + "0000" + "0000" + "2100" + "2639f4cb" + "09000000" + "09000000" + "0100" + "0000" + "61" +
      "313233343536373839" +
      "504b0102" + "1400" + "1400" + "0000" + "0000" + "0000" + "2100" + "2639f4cb" + "09000000" + "09000000" + "0100" +
      "0000" + "0000" + "0000" + "0000" + "00000000" + "00000000" + "61" +
      "504b0506" + "0000" + "0000" + "0100" + "0100" + "2f000000" + "28000000" + "0000",
  );
});

it("거짓으로 적은 크기와 CRC를 잡는다", () => {
  expect(() => unzipFixture(zipFixture({ a: { data: "가나다", size: 1 } }))).toThrow("푼 크기");
  expect(() => unzipFixture(zipFixture({ a: { data: "가나다", crc: 1 } }))).toThrow("CRC");
});
