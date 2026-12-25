import { expect, it } from "vitest";
import { collectStrings } from "./strings";

it("글자를 모으는 동안에도 양보한다. 안 그러면 느린 컴퓨터에서 받기를 누른 직후 화면이 멈춘다", async () => {
  const rows = 10_000;
  const column = { v: new Float64Array(rows), k: new Uint8Array(rows).fill(2), s: new Uint16Array(rows) };
  let ticks = 0;
  const pace = { tick: () => (ticks++, undefined) };
  const used = await collectStrings([{ cols: [column, undefined, column] }], { strings: ["가"], richStrings: new Map() }, pace);
  expect([used.cells, used.tableIds, ticks]).toEqual([20_000, [0], 6]);
});
