import { expect, test } from "@playwright/test";

/** 한 줄에 놓이는 조작 부품은 크기 이름이 같으면 높이도 같다(docs/plans/2026-12-27-new-look.md 크기 표). */
const HEIGHTS = { xsmall: 28, small: 32, medium: 40, large: 48 } as const;
const CONTROLS =
  ".dds-button:not(.dds-date-picker__trigger), .dds-text-field, .dds-select__trigger, .dds-date-picker__trigger, .dds-text-area, .dds-radio-group--variant_segmented, .dds-toggle-group-item";

test("데스크톱: 같은 크기 이름의 조작 부품은 높이가 모두 같다", async ({ page }) => {
  await page.goto("/iframe.html?id=control-sizes--state-matrix&viewMode=story");
  const desktop = page.locator("#storybook-root > * > *").first();
  for (const [size, height] of Object.entries(HEIGHTS)) {
    const controls = desktop.locator(`[data-size="${size}"]`).locator(CONTROLS);
    await expect(controls.first()).toBeVisible();
    const found = await controls.evaluateAll((els) =>
      els.map((el) => `${el.className.split(" ").slice(0, 2).join(".")} ${el.getBoundingClientRect().height}`),
    );
    expect(found.length, size).toBeGreaterThanOrEqual(11);
    expect(found.filter((entry) => !entry.endsWith(` ${height}`)), size).toEqual([]);
  }
});

test("모바일 밀도: medium 입력과 조작 부품은 44, large 입력과 버튼은 52로 나란하다", async ({ page }) => {
  await page.goto("/iframe.html?id=control-sizes--state-matrix&viewMode=story");
  const mobile = page.locator('[data-dds-density="mobile"]').first();
  const height = (size: string, selector: string) =>
    mobile.locator(`[data-size="${size}"]`).locator(selector).first().evaluate((el) => el.getBoundingClientRect().height);
  for (const [size, want] of [["xsmall", 44], ["small", 44], ["medium", 44], ["large", 52]] as const)
    for (const input of [".dds-text-field", ".dds-select__trigger", ".dds-date-picker__trigger"])
      expect(await height(size, input), `${size} ${input}`).toBe(want);
  for (const control of [".dds-radio-group--variant_segmented", ".dds-toggle-group-item", ".dds-text-area"])
    expect(await height("medium", control), control).toBe(44);
  for (const [size, want] of [["xsmall", 28], ["small", 36], ["medium", 44], ["large", 52]] as const)
    expect(await height(size, ".dds-button--variant_solid"), size).toBe(want);
  // 옆으로 넘치면 스크롤하는 묶음이라, 28 위아래로 나온 44 조작 영역이 잘리지 않아야 한다.
  const item = mobile.locator('[data-size="xsmall"] .dds-toggle-group-item').first();
  const box = (await item.boundingBox())!;
  expect(box.height).toBe(28);
  for (const y of [box.y - 7, box.y + box.height + 7])
    expect(await item.evaluate((el, at) => el.contains(document.elementFromPoint(at.x, at.y)), { x: box.x + box.width / 2, y })).toBe(true);
});
