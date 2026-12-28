import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page, story: string) => {
  await page.goto(`/iframe.html?id=calendar--${story}&viewMode=story`);
  await expect(page.getByRole("application").first()).toBeVisible();
};
const day = (page: Page, date: string, index = 0) => page.getByRole("application").nth(index).locator(`[data-date="${date}"]:not([data-outside])`);

test("누르면 고르고, 막힌 날과 한계 밖은 고르지 않으며, 포커스를 빼앗지 않는다", async ({ page }) => {
  await open(page, "functional-demo");
  expect(await page.evaluate(() => document.activeElement!.tagName)).toBe("BODY");
  // aria-disabled인 칸은 Playwright가 눌릴 때까지 기다린다. 실제로 눌러 본다.
  await day(page, "2026-09-15").click({ force: true });
  await day(page, "2026-09-04").click({ force: true });
  await expect(page.getByTestId("date")).toHaveText("null");
  await day(page, "2026-09-17").click();
  await expect(page.getByTestId("date")).toHaveText("2026-09-17");
  await expect(day(page, "2026-09-17")).toHaveAccessibleName(/일정 2건/);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("date")).toHaveText("2026-09-18");
});

test("기간은 두 번 눌러 고르거나 한 번에 끌어 고른다", async ({ page }) => {
  await open(page, "functional-demo");
  await day(page, "2026-09-10", 1).click();
  await expect(page.getByTestId("range")).toHaveText("2026-09-10~null");
  await day(page, "2026-09-08", 1).click();
  await expect(page.getByTestId("range")).toHaveText("2026-09-08~2026-09-10");
  await day(page, "2026-09-21", 1).hover();
  await page.mouse.down();
  await day(page, "2026-09-25", 1).hover();
  await page.mouse.up();
  await expect(page.getByTestId("range")).toHaveText("2026-09-21~2026-09-25");
});

test("칸은 마우스 32, 모바일 밀도 44다. 좁은 부모를 넘지 않는다", async ({ page }) => {
  await open(page, "state-matrix");
  const size = async (index: number) => { const box = (await day(page, "2026-09-10", index).boundingBox())!; return [Math.round(box.width), Math.round(box.height)]; };
  expect(await size(0)).toEqual([32, 32]);
  expect(await size(3)).toEqual([44, 44]);
  await open(page, "narrow-and-rtl");
  const narrow = page.getByTestId("narrow");
  expect(await narrow.evaluate((box) => box.scrollWidth)).toBe(240);
});

test("RTL에서 이동 버튼 그림은 바깥을 향하고 ←가 다음 날로 간다", async ({ page }) => {
  await open(page, "narrow-and-rtl");
  const rtl = page.getByTestId("rtl");
  const [previous, next] = await rtl.locator(".dds-date-picker-calendar__nav button").evaluateAll((buttons) => [buttons[0]!, buttons.at(-1)!].map((button) => button.getBoundingClientRect().x));
  expect(previous).toBeGreaterThan(next!);
  expect(await rtl.locator("svg").first().evaluate((svg) => getComputedStyle(svg).transform)).toBe("matrix(-1, 0, 0, 1, 0, 0)");
  await rtl.locator('[data-date="2026-09-24"]').focus();
  await page.keyboard.press("ArrowLeft");
  await expect(rtl.locator('[data-date="2026-09-25"]')).toBeFocused();
});
