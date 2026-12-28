import { expect, test, type Page } from "@playwright/test";

/** 끌기는 레이아웃과 포인터가 있어야 해서 jsdom이 못 본다. */
const open = async (page: Page, story: string) => {
  await page.goto(`/iframe.html?id=sortable--${story}&viewMode=story`);
  if (story === "in-dialog") await page.getByRole("button", { name: "순서 바꾸기", exact: true }).click();
  await expect(page.getByRole("list", { name: "위젯 순서" })).toBeVisible();
};
const items = (page: Page) => page.getByRole("list", { name: "위젯 순서" }).getByRole("listitem");
const names = (page: Page) => items(page).evaluateAll((list) => list.map((item) => item.querySelector(":scope > span")!.firstChild!.textContent));
const handle = (page: Page, name: string) => page.getByRole("button", { name: `${name} 순서 변경`, exact: true });
const center = async (page: Page, name: string) => {
  const box = (await handle(page, name).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const tops = (page: Page) => items(page).evaluateAll((list) => list.map((item) => item.getBoundingClientRect()).map(({ top, bottom }) => ({ top, bottom })));
const log = (page: Page) => page.getByTestId("log");

test("끌어 놓으면 한 번 옮기고 알린다. 높이가 다른 항목이 비켜도 간격이 그대로다", async ({ page }) => {
  await open(page, "functional-demo");
  const from = await center(page, "기본 정보");
  const to = await center(page, "경력");
  const [first] = await tops(page);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 60, to.y + 6, { steps: 8 });
  // 비켜 선 두 항목이 원래 첫 자리부터 8px 간격으로 붙는다.
  await expect(async () => {
    const [, intro, career] = await tops(page);
    expect(Math.round(career!.top - intro!.bottom)).toBe(8);
    expect(Math.round(intro!.top)).toBe(Math.round(first!.top));
  }).toPass({ timeout: 2000 });
  await expect(items(page).first()).toHaveAttribute("data-dragging", "");
  await expect(log(page)).toHaveText("");
  await page.mouse.up();
  await expect.poll(() => names(page)).toEqual(["소개", "경력", "기본 정보", "프로젝트", "학력"]);
  await expect(log(page)).toHaveText("0→2");
  await expect(page.getByRole("status")).toHaveText("기본 정보, 5개 중 3번째로 옮겼습니다.");
  await expect(page.locator("[data-dragging], [data-sorting]")).toHaveCount(0);
  expect(await items(page).evaluateAll((list) => list.map((item) => (item as HTMLElement).style.translate))).toEqual(["", "", "", "", ""]);
});

test("위로도 끌고, 목록 밖에서 놓아도 끝 자리에 놓인다", async ({ page }) => {
  await open(page, "functional-demo");
  const from = await center(page, "학력");
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(700, 0, { steps: 6 });
  await page.mouse.up();
  await expect(log(page)).toHaveText("4→0");
  expect((await names(page))[0]).toBe("학력");
});

test("누르기만 하거나 제자리에 놓으면 부르지 않는다", async ({ page }) => {
  await open(page, "functional-demo");
  await handle(page, "소개").click();
  const from = await center(page, "소개");
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, from.y + 10, { steps: 3 });
  await page.mouse.up();
  await expect(page.locator("[data-dragging]")).toHaveCount(0);
  await expect(log(page)).toHaveText("");
});

test("Dialog 안에서 끄는 중 Escape는 끌기만 그만둔다", async ({ page }) => {
  await open(page, "in-dialog");
  const from = await center(page, "기본 정보");
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, from.y + 150, { steps: 6 });
  await expect(page.locator("[data-dragging]")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-dragging]")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.mouse.up();
  await expect(log(page)).toHaveText("");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("긴 목록은 끝에 대고 있으면 저절로 스크롤해 마지막까지 간다", async ({ page }) => {
  await open(page, "long-list");
  const scroller = page.getByTestId("scroller");
  const box = (await scroller.boundingBox())!;
  const from = await center(page, "항목 2");
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, box.y + box.height - 4, { steps: 5 });
  // 끝 항목이 보이면 멈춘다. 목록 아래의 다른 내용까지 밀고 가지 않는다.
  let last = -1;
  await expect(async () => {
    const now = await scroller.evaluate((element) => element.scrollTop);
    const done = now === last && now > 400;
    last = now;
    expect(done).toBe(true);
  }).toPass({ timeout: 8000, intervals: [150] });
  await page.mouse.up();
  await expect(log(page)).toHaveText("1→19");
  expect((await names(page)).at(-1)).toBe("항목 2");
});

test("끄는 중에 항목이 사라지면 옮기지 않고 그만둔다", async ({ page }) => {
  await open(page, "functional-demo");
  await page.getByRole("button", { name: "잠시 뒤 마지막 항목 지우기" }).click();
  const from = await center(page, "기본 정보");
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, from.y + 120, { steps: 5 });
  await expect(page.locator("[data-dragging]")).toHaveCount(1);
  await expect(items(page)).toHaveCount(4);
  await expect(page.locator("[data-dragging], [data-sorting]")).toHaveCount(0);
  await page.mouse.up();
  await expect(log(page)).toHaveText("");
});

test("놓는 순간 튀지 않고 그 자리에서 미끄러진다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page, "functional-demo");
  const from = await center(page, "기본 정보");
  const to = await center(page, "프로젝트");
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, to.y - 12, { steps: 8 });
  await page.waitForTimeout(300);
  // 놓기 직전, 놓은 직후(같은 이벤트), 다음 프레임의 자리를 잰다.
  await page.evaluate(() => {
    const item = document.querySelector("[data-dragging]")!;
    const seen: number[] = ((window as unknown as { seen: number[] }).seen = []);
    const read = () => seen.push(item.getBoundingClientRect().top);
    window.addEventListener("pointerup", read, { capture: true, once: true });
    window.addEventListener("pointerup", () => { read(); requestAnimationFrame(read); }, { once: true });
  });
  await page.mouse.up();
  await expect(log(page)).toHaveText("0→3");
  await page.waitForTimeout(100);
  const [before, after, next] = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
  expect(Math.abs(after! - before!)).toBeLessThan(2);
  expect(Math.abs(next! - before!)).toBeLessThan(12);
});

test.describe("손가락", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 500 } });
  test("손잡이에서 시작하면 스크롤하지 않고 끈다", async ({ page }) => {
    await open(page, "functional-demo");
    const from = await center(page, "기본 정보");
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: string, y?: number) => cdp.send("Input.dispatchTouchEvent", { type: type as "touchStart", touchPoints: y === undefined ? [] : [{ x: from.x, y }] });
    await touch("touchStart", from.y);
    for (let step = 1; step <= 8; step++) await touch("touchMove", from.y + step * 16);
    await expect(page.locator("[data-dragging]")).toHaveCount(1);
    await touch("touchEnd");
    await expect(log(page)).toHaveText("0→2");
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });
});
