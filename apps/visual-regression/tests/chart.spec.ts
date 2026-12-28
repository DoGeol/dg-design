import { expect, test, type Page } from "@playwright/test";

/** 크기와 포인터가 있어야 보이는 것. 값과 낭독은 packages/chart의 단위 시험이 본다. */
const open = async (page: Page) => {
  await page.goto("/iframe.html?id=chart--functional-demo&viewMode=story");
  await expect(plot(page, "일별 매출").locator("svg")).toBeVisible();
};
const plot = (page: Page, name: string) => page.getByRole("group", { name, exact: true });
const tip = (page: Page) => page.locator(".dds-chart__tip");
const inside = async (page: Page, name: string) => {
  const [box, bubble] = [(await plot(page, name).boundingBox())!, (await tip(page).boundingBox())!];
  expect(bubble.x).toBeGreaterThanOrEqual(box.x - 1);
  expect(bubble.x + bubble.width).toBeLessThanOrEqual(box.x + box.width + 1);
};

test("선 차트: 양 끝에서도 값 풍선이 그림 안에 머물고, 떠나면 사라진다", async ({ page }) => {
  await open(page);
  const box = (await plot(page, "일별 매출").boundingBox())!;
  await page.mouse.move(box.x + 46, box.y + 80);
  await expect(tip(page)).toContainText("11월 28일 토요일");
  await inside(page, "일별 매출");
  await page.mouse.move(box.x + box.width - 14, box.y + 80);
  await expect(tip(page)).toContainText("12월 27일 일요일");
  await inside(page, "일별 매출");
  await page.mouse.move(box.x + 100, box.y - 40);
  await expect(tip(page)).toHaveCount(0);
});

test("막대·도넛·히트맵: 포인터가 있는 값을 짚고 나머지를 흐린다", async ({ page }) => {
  await open(page);
  const at = async (name: string, x: number, y: number) => {
    await plot(page, name).scrollIntoViewIfNeeded();
    const box = (await plot(page, name).boundingBox())!;
    await page.mouse.move(box.x + box.width * x, box.y + box.height * y);
  };
  await at("결제 수단별 주문", 0.97, 0.5);
  await expect(tip(page)).toContainText("12월 4주");
  await expect(tip(page)).toContainText("합계608건");
  const bars = plot(page, "결제 수단별 주문").locator(".dds-chart__bar");
  await expect(bars.first()).toHaveCSS("opacity", "0.35");
  await expect(bars.last()).toHaveCSS("opacity", "1");

  await at("등급별 회원", 0.5, 0.95);
  await expect(tip(page)).toContainText("일반");
  await expect(tip(page)).toContainText("비율47%");
  await at("등급별 회원", 0.5, 0.5);
  await expect(tip(page)).toHaveCount(0);

  await at("요일·시간대별 주문", 0.04, 0.02);
  await expect(tip(page)).toContainText("월요일 0시");
});

test("폭이 바뀌면 다시 그리고 페이지를 넘치지 않는다", async ({ page }) => {
  await open(page);
  for (const width of [1200, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => plot(page, "일별 매출").evaluate((box) => box.querySelector("svg")!.getBoundingClientRect().width - box.clientWidth)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  // 축 글자가 서로 겹치지 않는다.
  for (const name of ["일별 매출", "결제 수단별 주문"]) {
    const gaps = await plot(page, name).evaluate((box) => {
      const labels = [...box.querySelectorAll("svg text")].map((text) => text.getBoundingClientRect());
      const bottom = Math.max(...labels.map((label) => label.bottom));
      const row = labels.filter((label) => label.bottom === bottom).sort((a, b) => a.left - b.left);
      return row.slice(1).map((label, index) => label.left - row[index]!.right);
    });
    expect(gaps.length).toBeGreaterThan(0);
    expect(Math.min(...gaps)).toBeGreaterThan(4);
  }
});

test("좁은 화면의 히트맵은 키보드로 옮긴 칸을 따라 스크롤한다", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page);
  const heat = plot(page, "요일·시간대별 주문");
  await heat.focus();
  await page.keyboard.press("ArrowRight");
  for (let step = 0; step < 23; step++) await page.keyboard.press("ArrowRight");
  await expect(tip(page)).toContainText("월요일 23시");
  expect(await heat.evaluate((box) => box.scrollLeft)).toBeGreaterThan(0);
  await inside(page, "요일·시간대별 주문");
});

test("표로 바꿔도 초점이 버튼에 남고, 긴 표는 상자 안에서 스크롤한다", async ({ page }) => {
  await open(page);
  const frame = page.getByRole("region", { name: "일별 매출", exact: true }).first();
  const toggle = frame.getByRole("button");
  // Safari는 누른 버튼에 초점을 주지 않아 키보드로 누른다.
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveText("차트로 보기");
  await expect(toggle).toBeFocused();
  await expect(frame.getByRole("row")).toHaveCount(31);
  expect(await frame.locator(".dds-chart__table").evaluate((box) => box.clientHeight)).toBeLessThanOrEqual(320);
});

test("움직임을 줄이면 바로 그려진다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  expect(await page.locator(".dds-chart").evaluateAll((charts) => charts.flatMap((chart) => chart.getAnimations({ subtree: true })).length)).toBe(0);
});

test.describe("손가락", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 780 } });
  test("누르면 값이 남고, 바깥을 누르면 닫힌다", async ({ page }) => {
    await open(page);
    const box = (await plot(page, "일별 매출").boundingBox())!;
    await page.touchscreen.tap(box.x + 150, box.y + 90);
    await expect(tip(page)).toBeVisible();
    await page.waitForTimeout(300);
    await expect(tip(page)).toBeVisible();
    await inside(page, "일별 매출");
    await page.touchscreen.tap(box.x + 150, box.y - 40);
    await expect(tip(page)).toHaveCount(0);
  });
});
