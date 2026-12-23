import { expect, it, vi } from "vitest";

// .dds-property-field(grid)와 .dds-field(flex)는 명시도가 같아 나중에 실린 CSS가 이긴다.
// jsdom은 import한 CSS를 적용하지 않으므로 모듈이 CSS를 싣는 순서를 잰다.
it.each([
  ["하위 경로", () => import("./PropertyField")],
  ["배럴", () => import("../index")],
])("%s로 import해도 property-field.css가 field.css 뒤에 실린다", async (_, load) => {
  const loaded: string[] = [];
  vi.resetModules();
  vi.doMock("../field/field.css", () => {
    loaded.push("field");
    return {};
  });
  vi.doMock("./property-field.css", () => {
    loaded.push("property-field");
    return {};
  });

  await load();
  expect(loaded).toEqual(["field", "property-field"]);
});
