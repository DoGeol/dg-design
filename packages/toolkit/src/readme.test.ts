import { readFileSync } from "node:fs";

import { expect, it } from "vitest";

import * as hangul from "./hangul";

const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
const run = (code: string): unknown => new Function(...Object.keys(hangul), `return ${code}`)(...Object.values(hangul));

it("README의 예가 적힌 대로 나온다", () => {
  const examples = [...readme.matchAll(/^(\w+\(.+\)); \/\/ (true|false|".*?")/gm)];
  expect(examples.length).toBeGreaterThan(40);
  for (const [, code, expected] of examples) expect(`${code} // ${JSON.stringify(run(code!))}`).toBe(`${code} // ${expected}`);
});

it("README에 모든 함수가 있다", () => {
  expect(Object.keys(hangul).filter((name) => !readme.includes(`\`${name}\``))).toEqual([]);
});
