import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// vitest는 globals가 꺼져 있어 testing-library의 자동 cleanup이 걸리지 않는다.
afterEach(cleanup);

// jsdom은 크기를 재지 않는다. 폭이 없으면 차트가 그려지지 않으므로 600px로 정한다.
Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => 600 });
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as typeof ResizeObserver;
