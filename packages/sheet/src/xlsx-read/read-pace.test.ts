import { afterEach, expect, it, vi } from "vitest";
import type * as check from "../model/check";
import { READABLE } from "../testing/fixtures";
import { zipFixture } from "../testing/zip-fixture";
import { readXlsx } from "./read";

const onCheck = vi.hoisted(() => vi.fn());
vi.mock("../model/check", async (original) => {
  const real = await original<typeof check>();
  return { ...real, checkWorkbook: (...args: Parameters<typeof real.checkWorkbook>) => (onCheck(), real.checkWorkbook(...args)) };
});
afterEach(() => vi.restoreAllMocks());

it("마지막 검사가 길었으면 문서를 주기 전에 양보한다. 앱이 그리는 일과 한 덩어리가 되지 않는다", async () => {
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  const post = vi.spyOn(MessagePort.prototype, "postMessage");
  let before = -1;
  onCheck.mockImplementation(() => {
    now += 8;
    before = post.mock.calls.length;
  });
  expect(await readXlsx(new Blob([zipFixture(READABLE.text)]))).toMatchObject({ ok: true });
  expect(post.mock.calls.length).toBe(before + 1);
});
