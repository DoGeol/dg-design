import { expect, type Page, test } from "@playwright/test";

const open = async (page: Page, id: string) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
};
const group = (page: Page) => page.locator(".dds-skeleton-group");
const content = (page: Page) => page.locator(".dds-skeleton-group__content");

/** 저마다의 빛이 화면의 어디에 있는지. 한 줄기면 모두 같다. */
const lightAt = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((nodes) =>
    nodes.map((node) => {
      const after = getComputedStyle(node, "::after");
      return Math.round(node.getBoundingClientRect().left + parseFloat(after.left) + new DOMMatrix(after.transform).m41 + parseFloat(after.width) / 2);
    }),
  );

test("SkeletonText는 같은 글자 크기의 글과 높이가 같다", async ({ page }) => {
  await open(page, "skeleton--state-matrix");
  await expect(page.locator(".dds-skeleton-text")).toHaveCount(2);
  const gaps = await page.locator(".dds-skeleton-text").evaluateAll((nodes) =>
    nodes.map((node) => {
      const parent = node.parentElement!;
      const waiting = parent.offsetHeight;
      const lines = node.childElementCount;
      parent.innerHTML = Array(lines).fill("글자").join("<br>");
      return parent.offsetHeight - waiting;
    }),
  );
  for (const gap of gaps) expect(Math.abs(gap)).toBeLessThanOrEqual(1);
});

test("한 줄기 빛은 칸이 어디에 있든 화면의 같은 자리를 지나고, 칸마다는 저마다 지난다", async ({ page }) => {
  await open(page, "skeleton--loading");
  await page.getByRole("button", { name: "끝나지 않음" }).click();
  await expect(group(page)).toHaveAttribute("data-phase", "shown");
  await page.waitForTimeout(500);
  const wave = await lightAt(page, ".dds-skeleton");
  expect(wave.length).toBe(9);
  expect(Math.max(...wave) - Math.min(...wave)).toBeLessThanOrEqual(2);

  await page.getByText("칸마다").click();
  await expect.poll(async () => new Set(await lightAt(page, ".dds-skeleton")).size).toBeGreaterThan(2);
});

test("함께 숨쉬기는 빛 없이 모두 같이 옅어진다", async ({ page }) => {
  await open(page, "skeleton--loading");
  await page.getByText("함께 숨쉬기").click();
  await page.getByRole("button", { name: "끝나지 않음" }).click();
  await expect(group(page)).toHaveAttribute("data-phase", "shown");
  const look = await page.locator(".dds-skeleton").evaluateAll((nodes) => nodes.map((node) => [getComputedStyle(node).animationName, getComputedStyle(node, "::after").animationName].join()));
  expect(new Set(look)).toEqual(new Set(["dds-skeleton-breath,none"]));
});

test("금방 끝나면 앞의 내용이 그대로 이어지고, 오래 걸리면 자리가 나와 같은 높이로 바뀐다", async ({ page }) => {
  await open(page, "skeleton--loading");
  const height = await group(page).evaluate((node) => node.offsetHeight);
  // 화면에 자리가 한 번이라도 그려지면 남긴다.
  await group(page).evaluate((node) => {
    const seen: string[] = ((window as unknown as { seen: string[] }).seen = []);
    new MutationObserver(() => { if (node.querySelector(".dds-skeleton")) seen.push(`${(node as HTMLElement).offsetHeight}`); }).observe(node, { childList: true, subtree: true, attributes: true });
  });
  const seen = () => page.evaluate(() => (window as unknown as { seen: string[] }).seen);
  await page.getByRole("button", { name: "0.1초" }).click();
  await expect(content(page)).toContainText("1번째");
  expect(await seen()).toEqual([]);

  await page.getByRole("button", { name: "0.3초" }).click();
  await expect(content(page)).toContainText("2번째");
  await expect(group(page)).toHaveAttribute("data-phase", "idle");
  const heights = (await seen()).map(Number);
  expect(heights.length).toBeGreaterThan(0);
  for (const each of heights) expect(Math.abs(each - height)).toBeLessThanOrEqual(1);
});

test("움직임 줄이기에서는 빛도 숨쉬기도 멈춘다", async ({ page }) => {
  await open(page, "skeleton--loading");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "끝나지 않음" }).click();
  for (const name of ["한 줄기 빛", "함께 숨쉬기"]) {
    await page.getByText(name).click();
    const look = await page.locator(".dds-skeleton").first().evaluate((node) => [getComputedStyle(node).animationName, getComputedStyle(node, "::after").animationName]);
    expect(look).toEqual(["none", "none"]);
  }
});

test("차트의 자리는 값이 와도 높이가 바뀌지 않고, 빛은 차트의 폭을 함께 지난다", async ({ page }) => {
  await open(page, "chart--loading");
  await expect(page.getByRole("img", { name: "매출, 불러오는 중입니다" })).toBeVisible();
  const heights = () => page.locator("[data-testid]").evaluateAll((nodes) => Object.fromEntries(nodes.map((node) => [(node as HTMLElement).dataset.testid!, (node as HTMLElement).offsetHeight])));
  const before = await heights();
  const lights = await lightAt(page, '[data-testid="bars"] .dds-chart__place');
  expect(Math.max(...lights) - Math.min(...lights)).toBeLessThanOrEqual(2);
  await page.getByRole("button", { name: "값이 옴" }).click();
  await expect(page.locator(".dds-chart__waiting")).toHaveCount(0);
  const after = await heights();
  expect(Object.keys(after)).toHaveLength(6);
  for (const [name, height] of Object.entries(after)) expect.soft(Math.abs(height - before[name]!), name).toBeLessThanOrEqual(2);
});
