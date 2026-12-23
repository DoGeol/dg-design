import { expect, test, type Page } from "@playwright/test";

/** Tabs 리뷰 회귀 — 폭·hover 매체처럼 jsdom이 판정할 수 없는 것만 여기서 본다. */
const open = async (page: Page, id: string) => {
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await expect(page.locator("#storybook-root > *").first()).toBeVisible();
};

test("responsive: 끊을 수 없는 긴 값이 있어도 펼친 패널 폭이 같다", async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 700 });
  await open(page, "tabs--responsive");
  const panels = page.locator(".dds-tabs__content");
  await expect(panels).toHaveCount(3);
  await expect(panels.last()).toBeVisible();
  await panels.first().locator("p").evaluate((el) => (el.textContent = "a".repeat(80)));
  const widths = await panels.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
  for (const width of widths) expect(Math.abs(width - widths[0]!)).toBeLessThan(0.5);
});

test("responsive: 끊을 수 없는 pre가 옆 패널을 덮지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 700 });
  await open(page, "tabs--responsive");
  const panels = page.locator(".dds-tabs__content");
  await expect(panels).toHaveCount(3);
  await expect(panels.last()).toBeVisible();
  const right = await panels.first().evaluate((el) => {
    const pre = document.createElement("pre");
    pre.textContent = "x".repeat(40);
    el.append(pre);
    const range = document.createRange();
    range.selectNodeContents(pre);
    return range.getBoundingClientRect().right;
  });
  const next = await panels.nth(1).evaluate((el) => el.getBoundingClientRect().left);
  expect(right).toBeLessThanOrEqual(next);
});

test("좌우 키는 조상의 dir을 따라 보이는 방향으로 간다", async ({ page }) => {
  await open(page, "tabs--state-matrix");
  await page.locator("html").evaluate((el) => (el.dir = "rtl"));
  const tabs = page.getByRole("tablist").first().getByRole("tab");
  await tabs.first().click();
  await page.keyboard.press("ArrowLeft");
  await expect(tabs.nth(1)).toBeFocused();
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
});

test.describe("아랍어 브라우저", () => {
  test.use({ locale: "ar-EG" });

  test("LTR 화면에서는 좌우 키를 뒤집지 않는다", async ({ page }) => {
    await open(page, "tabs--state-matrix");
    const tabs = page.getByRole("tablist").first().getByRole("tab");
    await tabs.first().click();
    await page.keyboard.press("ArrowRight");
    await expect(tabs.nth(1)).toBeFocused();
  });
});

for (const width of [390, 768]) {
  test(`responsive 스토리: 폭 ${width}에서 문서가 가로로 넘치지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await open(page, "tabs--responsive");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}

test("마우스를 올리면 배경이 바뀐다", async ({ page }) => {
  await open(page, "tabs--state-matrix");
  const tab = page.getByRole("tab").nth(1);
  const rest = await tab.evaluate((el) => getComputedStyle(el).backgroundColor);
  await tab.hover();
  await expect(tab).not.toHaveCSS("background-color", rest);
});

test.describe("터치", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("누르고 난 자리에 :hover가 남아도 배경을 칠하지 않는다", async ({ page }) => {
    await open(page, "tabs--state-matrix");
    expect(await page.evaluate(() => matchMedia("(hover: hover)").matches)).toBe(false);
    const tab = page.getByRole("tab").nth(1);
    const rest = await tab.evaluate((el) => getComputedStyle(el).backgroundColor);
    // 탭한 뒤 :hover가 남는지는 에뮬레이션 플랫폼마다 달라 포인터를 직접 올린다.
    await tab.hover();
    expect(await tab.evaluate((el) => el.matches(":hover"))).toBe(true);
    // 색 전환이 막 시작된 값은 rest와 같다 — 전환이 끝난 값을 본다.
    const settled = await tab.evaluate(async (el) => {
      await Promise.allSettled(el.getAnimations().map((animation) => animation.finished));
      return getComputedStyle(el).backgroundColor;
    });
    expect(settled).toBe(rest);
  });
});
