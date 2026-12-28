import { expect, test, type Page } from "@playwright/test";

import { recordAnimations, takeAnimations } from "./motion-helpers";

const slides = async (page: Page) =>
  (await takeAnimations(page)).filter(({ target }) => target.includes("calendar__grid")).map(({ from, duration }) => [from.translate, duration]);
const button = (page: Page, name: string) => page.getByRole("application", { name: "쉬는 날" }).or(page.getByRole("group", { name: "쉬는 날" })).getByRole("button", { name });

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await recordAnimations(page);
});

test("다음 달은 오른쪽, 이전 달은 왼쪽에서 들어오고, 키보드로는 움직이지 않는다", async ({ page }) => {
  await page.goto("/iframe.html?id=calendar--functional-demo&viewMode=story");
  await button(page, "다음 달").click();
  expect((await slides(page))[0]).toEqual(["24px", 200]);
  await button(page, "이전 달").click();
  expect((await slides(page))[0]).toEqual(["-24px", 200]);
  await button(page, "다음 연도").click();
  expect((await slides(page))[0]).toEqual(["24px", 200]);

  await button(page, "다음 달").press("Enter");
  await button(page, "다음 달").press("Space");
  await page.locator('[data-date][tabindex="0"]').last().focus();
  await page.keyboard.press("PageDown");
  expect(await slides(page)).toEqual([]);
});

test("다섯 번 연달아 눌러도 마지막 달이 맞고, 가로 스크롤이 생기지 않는다", async ({ page }) => {
  await page.goto("/iframe.html?id=calendar--functional-demo&viewMode=story");
  const title = page.locator(".dds-date-picker-calendar__title").last();
  const month = async () => {
    const [, year, number] = (await title.textContent())!.match(/(\d+)년 (\d+)월/)!;
    return Number(year) * 12 + Number(number);
  };
  const before = await month();
  await button(page, "다음 달").click({ clickCount: 5, delay: 5 });
  expect(await month()).toBe(before + 5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("오른쪽에서 왼쪽으로 쓰는 화면은 반대로, 움직임 줄이기에서는 옅어지기만 한다", async ({ page }) => {
  await page.goto("/iframe.html?id=calendar--narrow-and-rtl&viewMode=story");
  const rtl = page.locator('#storybook-root [dir="rtl"]').first();
  await rtl.locator(".dds-date-picker-calendar__nav button").nth(2).click();
  expect((await slides(page))[0]).toEqual(["-24px", 200]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await rtl.locator(".dds-date-picker-calendar__nav button").nth(2).click();
  expect((await slides(page))[0]).toEqual([undefined, 200]);
});

test("두 달을 보이는 달력은 두 표가 함께 움직인다", async ({ page }) => {
  await page.goto("/iframe.html?id=daterangepicker--functional-demo&viewMode=story");
  await page.locator("#storybook-root").getByRole("button", { name: /여행 기간/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "다음 달" }).click();
  expect(await slides(page)).toEqual([["24px", 200], ["24px", 200]]);
});
