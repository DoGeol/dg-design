import { expect, it } from "vitest";

const sources = import.meta.glob<string>(["./**/*.{ts,tsx}", "!./**/*.test.{ts,tsx}"], {
  query: "?raw",
  import: "default",
  eager: true,
});
const importsOf = (code: string) => [...code.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map(([, spec]) => spec!);

it("화면 밖의 코드는 React와 view를 import하지 않는다", () => {
  const leaks = Object.entries(sources)
    .filter(([path]) => !path.startsWith("./view/") && path !== "./index.ts")
    .flatMap(([path, code]) =>
      importsOf(code)
        .filter((spec) => /^react(-dom)?(\/|$)/.test(spec) || /(^|\/)view(\/|$)/.test(spec))
        .map((spec) => `${path} → ${spec}`),
    );
  expect(leaks).toEqual([]);
});

it("react 말고 다른 패키지를 import하지 않는다", () => {
  const packages = Object.entries(sources)
    .filter(([path]) => !path.startsWith("./testing/") && !path.startsWith("./roundtrip/") && path !== "./view/test-setup.ts")
    .flatMap(([path, code]) =>
      importsOf(code)
        .filter((spec) => !spec.startsWith(".") && spec !== "react")
        .map((spec) => `${path} → ${spec}`),
    );
  expect(packages).toEqual([]);
});
