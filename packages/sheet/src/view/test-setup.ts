import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// vitest는 globals가 꺼져 있어 testing-library의 자동 cleanup이 걸리지 않는다.
afterEach(cleanup);

// jsdom에는 ResizeObserver가 없다. 크기와 스크롤은 Playwright가 맡으므로 아무 일도 하지 않게 세운다.
class NoopObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= NoopObserver as typeof ResizeObserver;

// jsdom에는 포인터 잡기도 없다. 없으면 칸을 누르는 시험이 오류를 낸다.
Element.prototype.setPointerCapture ??= () => {};
