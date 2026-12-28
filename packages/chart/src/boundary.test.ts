import { expect, it } from "vitest";

const sources = import.meta.glob<string>(["./**/*.{ts,tsx}", "!./**/*.test.{ts,tsx}", "!./test-setup.ts"], { query: "?raw", import: "default", eager: true });

it("react 말고 다른 패키지를 import하지 않는다", () => {
  const packages = Object.entries(sources).flatMap(([path, code]) =>
    [...code.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map(([, spec]) => spec!).filter((spec) => !spec.startsWith(".") && spec !== "react").map((spec) => `${path} → ${spec}`),
  );
  expect(packages).toEqual([]);
});
