/// <reference types="vite/client" />

import { expect, it } from "vitest";

// 명시도가 같은 규칙은 나중에 실린 CSS가 이긴다. 부품이 안에 쓴 부품의 모양을 덮어쓰려면 자기 CSS가 뒤에 실려야 한다.
// 그래서 자기 CSS는 그 파일의 마지막 import로 둔다. 여기서는 import를 따라가며 실리는 순서를 계산한다.
const sources = import.meta.glob<string>(["./**/*.{ts,tsx}", "!./**/*.test.*"], { query: "?raw", import: "default", eager: true });
// 창의 공용 CSS(panel-parts.css)가 dialog.css와 sheet.css를 덮어쓴다. 그래서 이 둘은 자기 CSS를 먼저 불러온다.
const EARLY = ["./dialog/Dialog.tsx", "./sheet/Sheet.tsx"];

const folderOf = (file: string) => file.slice(0, file.lastIndexOf("/") + 1);

function resolve(from: string, request: string): string {
  const base = `.${new URL(folderOf(from) + request, "file:///").pathname}`;
  return base.endsWith(".css") ? base : [`${base}.tsx`, `${base}.ts`, `${base}/index.ts`].find((file) => file in sources)!;
}

const importsOf = (file: string) =>
  [...sources[file]!.matchAll(/^(?:import|export)\s+(?!type\b)(?:[^"';]*?from\s+)?"(\.[^"]+)";/gms)].map((found) => resolve(file, found[1]!));

/** 모듈을 불러올 때 CSS가 실리는 순서. */
function cssOf(file: string, seen = new Set<string>()): string[] {
  if (seen.has(file)) return [];
  seen.add(file);
  return file.endsWith(".css") ? [file] : importsOf(file).flatMap((next) => cssOf(next, seen));
}

const ownCss = (file: string) => importsOf(file).filter((next) => next.endsWith(".css") && folderOf(next) === folderOf(file));
const parts = Object.keys(sources).filter((file) => !EARLY.includes(file) && ownCss(file).length > 0);

it.each([
  ["하위 경로", cssOf],
  ["배럴", () => cssOf("./index.ts")],
] as const)("%s로 불러도 부품의 CSS는 안에 쓴 부품의 CSS보다 뒤에 실린다", (_, load) => {
  expect(parts.length).toBeGreaterThan(40);
  const wrong = parts.flatMap((file) => {
    const order = load(file);
    const last = Math.max(...ownCss(file).map((css) => order.indexOf(css)));
    const late = cssOf(file).filter((css) => order.indexOf(css) > last);
    return late.length ? [`${file} 뒤에 ${late.join(", ")}`] : [];
  });
  expect(wrong).toEqual([]);
});
