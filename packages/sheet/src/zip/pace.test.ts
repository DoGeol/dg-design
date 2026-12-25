import { afterEach, expect, it, vi } from "vitest";
import { createPace, type Pace } from "./pace";

let pace: Pace;
afterEach(() => {
  pace.close();
  vi.restoreAllMocks();
});

function clock() {
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  return (ms: number) => void (now += ms);
}

it("8ms가 지났을 때만 양보하고, 양보하면 다른 일감이 먼저 돈다", async () => {
  const pass = clock();
  pace = createPace();
  pass(7);
  expect(pace.tick()).toBeUndefined();
  pass(1);
  let other = false;
  setImmediate(() => (other = true));
  const wait = pace.tick();
  expect(wait).toBeInstanceOf(Promise);
  expect(pace.tick()).toBe(wait);
  await wait;
  while (!other) {
    pass(8);
    await pace.tick();
  }
  expect(pace.tick()).toBeUndefined();
});

it("진행은 양보할 때 알리고, 줄거나 1을 넘지 않는다", async () => {
  const pass = clock();
  const seen: number[] = [];
  pace = createPace((fraction) => seen.push(fraction));
  for (const fraction of [0, 0.2, 0.2, 0.1, 0.5, 1.3]) {
    pace.fraction = fraction;
    pass(8);
    await pace.tick();
  }
  pace.fraction = 0.9;
  pace.tick();
  expect(seen).toEqual([0.2, 0.5, 1]);
});
