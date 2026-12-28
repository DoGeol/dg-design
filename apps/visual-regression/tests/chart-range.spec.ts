import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page) => {
  await page.goto("/iframe.html?id=chart-range--functional-demo&viewMode=story");
  await expect(plot(page).locator("svg")).toBeVisible();
};
const plot = (page: Page, name = "일별 매출") => page.getByRole("group", { name, exact: true });
const said = (page: Page) => page.locator("#storybook-root output");
const summary = (page: Page) => page.locator(".dds-chart-frame__description");
const shop = (page: Page, name: string) => page.getByRole("radio", { name }).check({ force: true });
/** 선의 점마다 세로 자리. */
const heights = (page: Page) => page.evaluate(() => [...document.querySelector(".dds-chart__line")!.getAttribute("d")!.matchAll(/,([\d.]+)/g)].map((match) => Number(match[1])));
/** `count`개 가운데 `index`번째 날의 가운데. */
async function at(page: Page, index: number, count = 21) {
  const box = (await plot(page).boundingBox())!;
  const [first, last] = await plot(page).evaluate((canvas) => {
    const line = canvas.querySelector(".dds-chart__line")!.getAttribute("d")!;
    const xs = [...line.matchAll(/[ML]([\d.]+),/g)].map((match) => Number(match[1]));
    return [xs[0]!, xs.at(-1)!];
  });
  return { x: box.x + first + ((last - first) * index) / (count - 1), y: box.y + 100 };
}

test("지점을 바꾸면 중간 프레임이 앞 값과 새 값 사이를 지나 새 값에서 멈춘다. 풍선은 처음부터 새 값이다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page);
  const before = await heights(page);
  // 프레임마다 첫 점의 자리를 적는다.
  await page.evaluate(() => {
    const seen: number[] = [];
    (window as unknown as { __seen: number[] }).__seen = seen;
    const look = () => {
      seen.push(Number(document.querySelector(".dds-chart__line")!.getAttribute("d")!.match(/,([\d.]+)/)![1]));
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await shop(page, "대전점");
  const point = await at(page, 0);
  await page.mouse.move(point.x, point.y);
  await expect(page.locator(".dds-chart__tip")).toContainText("1,174,000원");
  await page.waitForTimeout(700);
  const after = await heights(page);
  expect(after).not.toEqual(before);
  const seen = await page.evaluate(() => (window as unknown as { __seen: number[] }).__seen);
  const [low, high] = [Math.min(before[0]!, after[0]!), Math.max(before[0]!, after[0]!)];
  const middle = seen.filter((y) => y > low + 1 && y < high - 1);
  expect(middle.length).toBeGreaterThan(3);
  // 새 눈금에서 이어지므로 한 방향으로만 간다.
  const moved = seen.slice(seen.findIndex((y) => y !== before[0]));
  const steps = moved.slice(1).map((y, index) => Math.sign(y - moved[index]!)).filter(Boolean);
  expect(new Set(steps).size).toBe(1);

  // 같은 지점을 처음부터 연 것과 그림이 똑같다.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await shop(page, "강남점");
  expect(await heights(page)).toEqual(before);
  await shop(page, "대전점");
  expect(await heights(page)).toEqual(after);
});

test("날의 수가 바뀌면 바로 새로 그린다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page);
  const late = await page.evaluate(async () => {
    const read = () => document.querySelector(".dds-chart__line")!.getAttribute("d")!;
    [...document.querySelectorAll("button")].find((button) => button.textContent === "7일 보기")!.click();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const first = read();
    await new Promise((resolve) => setTimeout(resolve, 500));
    return [first, read()];
  });
  expect(late[0]).toBe(late[1]);
  expect(late[0]!.match(/[ML]/g)).toHaveLength(7);
});

test("끌기로 고르고 앱의 합계가 따라 바뀐다. 그림 밖에서 놓아도 끝 날까지다", async ({ page }) => {
  await open(page);
  const [from, to] = [await at(page, 6), await at(page, 12)];
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await expect(said(page)).toHaveText("0");
  await expect(page.locator(".dds-chart__range")).toBeVisible();
  await page.mouse.up();
  await expect(said(page)).toHaveText("1");
  await expect(summary(page)).toContainText("12월 13일 ~ 12월 19일");

  await page.mouse.move(to.x, to.y);
  await page.mouse.down();
  await page.mouse.move(to.x + 900, to.y + 200, { steps: 8 });
  await page.mouse.up();
  await expect(summary(page)).toContainText("12월 19일 ~ 12월 27일");
  await expect(said(page)).toHaveText("2");
  expect(await page.evaluate(() => String(getSelection()))).toBe("");
  await expect(plot(page)).toBeFocused();

  await page.mouse.click(from.x, from.y);
  await expect(page.locator(".dds-chart__range")).toHaveCount(0);
  await page.keyboard.down("Shift");
  await page.mouse.click(to.x, to.y);
  await page.keyboard.up("Shift");
  await expect(summary(page)).toContainText("12월 13일 ~ 12월 19일");
  // 구간 안만 진하고, 고를 때 선을 다시 그리는 움직임이 없다.
  await expect(plot(page).locator("[data-outside] > g").first()).toHaveCSS("opacity", "0.3");
  expect(await plot(page).locator(".dds-chart__inside .dds-chart__line").evaluate((path) => getComputedStyle(path).animationName)).toBe("none");
});

test("움직임 줄이기에서는 값이 바로 바뀐다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await page.getByText("부산점").click();
  const first = await heights(page);
  await page.waitForTimeout(450);
  expect(await heights(page)).toEqual(first);
});

test("값 500개도 프레임이 밀리지 않는다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/iframe.html?id=chart-range--many&viewMode=story");
  await expect(plot(page, "값 500개").locator("svg")).toBeVisible();
  await page.waitForTimeout(900);
  const gaps = await page.evaluate(async () => {
    const times: number[] = [];
    let on = true;
    const look = (time: number) => { times.push(time); if (on) requestAnimationFrame(look); };
    requestAnimationFrame(look);
    document.querySelector<HTMLElement>("#storybook-root button")!.click();
    await new Promise((resolve) => setTimeout(resolve, 450));
    on = false;
    return times.slice(1).map((time, index) => time - times[index]!).sort((a, b) => a - b);
  });
  const middle = gaps[Math.floor(gaps.length / 2)]!;
  test.info().annotations.push({ type: "프레임 간격(ms)", description: `가운데 ${middle.toFixed(1)}, 최대 ${gaps.at(-1)!.toFixed(1)}` });
  console.log(`프레임 간격 가운데 ${middle.toFixed(1)}ms, 최대 ${gaps.at(-1)!.toFixed(1)}ms, ${gaps.length}개`);
  // CI는 느리므로 사람이 끊긴다고 느끼는 값보다 넉넉하게 잡는다.
  expect(middle).toBeLessThan(50);
});

test.describe("손가락", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 780 } });
  test("두 번 눌러 고르고 다시 눌러 푼다. 세로로 밀면 페이지가 스크롤된다", async ({ page }) => {
    await open(page);
    const [from, to] = [await at(page, 4), await at(page, 15)];
    await page.touchscreen.tap(from.x, from.y);
    await expect(page.locator(".dds-chart__tip")).toContainText("끝을 누르세요");
    await expect(said(page)).toHaveText("0");
    await page.touchscreen.tap(to.x, to.y);
    await expect(summary(page)).toContainText("12월 11일 ~ 12월 22일");
    await expect(said(page)).toHaveText("1");
    await page.touchscreen.tap(from.x, from.y);
    await expect(page.locator(".dds-chart__range")).toHaveCount(0);
    expect(await plot(page).evaluate((box) => getComputedStyle(box).touchAction)).toBe("pan-x pan-y");
  });
});
