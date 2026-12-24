import { expect, test } from "@playwright/test";

/** Kbd 방향·좁은 버튼·고대비 — jsdom은 레이아웃과 forced-colors가 없어 여기서 잰다. */
const URL = "/iframe.html?id=kbd--state-matrix&viewMode=story";

test("RTL 문장에서도 키 순서를 지키고 이웃 Kbd 사이는 4px이다", async ({ page }) => {
  await page.goto(URL);
  const keys = page.locator('p[dir="rtl"] .dds-kbd');
  await expect(keys).toHaveCount(2);
  const first = (await keys.nth(0).boundingBox())!;
  const second = (await keys.nth(1).boundingBox())!;
  expect(first.x - (second.x + second.width)).toBeCloseTo(4, 0);
  // 기호로 시작하는 "⌘1"은 direction이 rtl이면 "1⌘"로 뒤집힌다.
  const order = await keys.nth(1).evaluate((el) => {
    const left = (i: number) => {
      const range = document.createRange();
      range.setStart(el.firstChild!, i);
      range.setEnd(el.firstChild!, i + 1);
      return range.getBoundingClientRect().left;
    };
    return left(0) < left(1);
  });
  expect(order).toBe(true);
});

test("좁은 버튼에서도 글자가 테두리 안에 남는다", async ({ page }) => {
  await page.goto(URL);
  const button = page.getByRole("button", { name: "찾기" }).first();
  await expect(button).toBeVisible();
  await button.evaluate((el) => (el.style.width = "80px"));
  const { box, text } = await button.locator(".dds-kbd").evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return { box: el.getBoundingClientRect().width, text: range.getBoundingClientRect().width };
  });
  expect(box).toBeGreaterThan(text);
});

test("고대비에서 테두리가 시스템 색으로 남는다", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "forced-colors 에뮬레이션은 Chromium만 된다");
  await page.emulateMedia({ forcedColors: "active", colorScheme: "light" });
  await page.goto(URL);
  const key = page.locator(".dds-kbd").first();
  await expect(key).toHaveCSS("border-top-width", "1px");
  const [border, text] = await key.evaluate((el) => {
    const s = getComputedStyle(el);
    return [s.borderTopColor, s.color];
  });
  expect(border).toBe(text);
});
