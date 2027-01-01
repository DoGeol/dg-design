import { expect, test, type Locator, type Page } from "@playwright/test";

const open = async (page: Page, story: string) => {
  await page.goto(`/iframe.html?id=datatable-columns--${story}&viewMode=story`);
  await expect(page.locator("#storybook-root").getByRole("table").first()).toBeVisible();
};
const table = (page: Page, name: string) => page.locator("#storybook-root").getByRole("table", { name, exact: true });
const box = async (locator: Locator) => (await locator.boundingBox())!;
const heads = (root: Locator) => root.locator("thead").first().locator("th").evaluateAll((cells) => cells.map((cell) => cell.getBoundingClientRect().width));
const handle = (root: Locator, name: string) => root.getByRole("separator", { name: `${name} 열 폭` });

async function drag(page: Page, target: Locator, by: number) {
  const { x, y, width, height } = await box(target);
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width / 2 + by, y + height / 2, { steps: 6 });
  return () => page.mouse.up();
}

test("폭 없는 표: 한 열을 끌면 다른 열의 폭은 그대로다", async ({ page }) => {
  await open(page, "resize");
  const root = table(page, "폭 없는 표");
  const before = await heads(root);
  const total = (await box(root)).width;
  const drop = await drag(page, handle(root, "번호"), 60);
  await drop();
  const after = await heads(root);
  expect(after[0]! - before[0]!).toBeCloseTo(60, 0);
  // 넓힌 만큼 표가 넓어지고 나머지 열은 움직이지 않는다.
  expect(Math.abs(after[1]! - before[1]!)).toBeLessThanOrEqual(1);
  expect(Math.abs(after[2]! - before[2]!)).toBeLessThanOrEqual(1);

  await (await drag(page, handle(root, "번호"), -100))();
  const narrow = await heads(root);
  expect(narrow[0]! - after[0]!).toBeCloseTo(-100, 0);
  expect(Math.abs(narrow[2]! - before[2]!)).toBeLessThanOrEqual(1);
  // 남는 폭은 끝의 빈 칸이 받아 표가 상자를 채운다.
  expect(Math.abs((await box(root)).width - total)).toBeLessThanOrEqual(1);
});

test("끌기·화살표·두 번 누르기로 바뀌고, 끌기 한 번에 한 번 알린다", async ({ page }) => {
  await open(page, "resize");
  const root = table(page, "넓은 표");
  const said = page.locator("#storybook-root output");
  const grip = handle(root, "주문자");
  const width = async () => (await heads(root))[2]!;
  expect(await width()).toBe(160);
  const drop = await drag(page, grip, 50);
  await expect.poll(width).toBe(210);
  await expect(said).toHaveText("0");
  await drop();
  await expect(said).toHaveText("1");
  expect(await width()).toBe(210);

  await page.keyboard.press("ArrowRight");
  expect(await width()).toBe(218);
  await grip.dblclick();
  expect(await width()).toBe(160);
  await expect(said).toHaveText("3");

  const cancelled = await drag(page, grip, 80);
  await page.keyboard.press("Escape");
  await cancelled();
  expect(await width()).toBe(160);
  await expect(said).toHaveText("3");

  // 경계는 칸 안쪽 12px이고, 옆의 정렬·필터 버튼과 겹치지 않는다.
  const [edge, cell, filter] = [await box(grip), await box(root.getByRole("columnheader", { name: "주문자" })), await box(root.getByRole("button", { name: "주문자 필터" }))];
  expect(edge.x + edge.width).toBeCloseTo(cell.x + cell.width, 0);
  expect(filter.x + filter.width).toBeLessThanOrEqual(edge.x);
});

test("고정 열의 폭을 바꿔도 겹치거나 벌어지지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 760, height: 700 });
  await open(page, "resize");
  const root = table(page, "넓은 표");
  const view = page.locator("#storybook-root .dds-data-table__wrapper").first();
  await (await drag(page, handle(root, "번호"), 30))();
  // 오른쪽에 고정한 열은 앞쪽 경계를 왼쪽으로 끌어 넓힌다.
  await (await drag(page, handle(root, "금액"), -40))();
  await view.evaluate((element) => { element.scrollLeft = 200; });
  for (const row of ["thead tr", "tbody tr >> nth=0"]) {
    const cells = await root.locator(row).first().locator(":scope > *").evaluateAll((list) =>
      list.filter((cell) => cell.classList.contains("dds-data-table__pinned")).map((cell) => cell.getBoundingClientRect().toJSON() as DOMRect));
    const [select, number, sum] = cells;
    const frame = await box(view);
    expect(select!.left).toBeCloseTo(frame.x, 0);
    expect(number!.left).toBeCloseTo(select!.right, 0);
    expect(number!.width).toBeCloseTo(120, 0);
    expect(sum!.width).toBeCloseTo(160, 0);
    const right = await view.evaluate((element) => element.getBoundingClientRect().left + element.clientWidth);
    expect(sum!.right).toBeCloseTo(right, 0);
  }
});

test.describe("터치 기기", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("경계가 없고 Tab 순서에도 없다", async ({ page, browserName }) => {
    test.skip(browserName === "firefox");
    await open(page, "resize");
    const grips = page.locator("#storybook-root .dds-data-table__resizer");
    expect(await grips.count()).toBeGreaterThan(5);
    for (const grip of await grips.all()) await expect(grip).toBeHidden();
    await expect(page.getByRole("separator")).toHaveCount(0);
  });
});

const more = (page: Page, name: string) => page.getByRole("button", { name: `${name} 펼치기` });
const detail = (page: Page, name: string) => page.getByRole("table", { name: `${name} 상품` });

test("펼친 행은 정렬과 쪽 이동 뒤에도 같은 행이고, 가로로 스크롤해도 내용이 보이는 폭 안에 있다", async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 700 });
  await open(page, "expand");
  const view = page.locator("#storybook-root .dds-data-table__wrapper").first();
  const under = async () => page.locator("tr:has(+ .dds-data-table__expanded)").evaluateAll((rows) => rows.map((row) => row.children[1]!.textContent));
  expect(await under()).toEqual(["1003"]);
  await page.getByRole("button", { name: "금액 정렬" }).click();
  await page.getByRole("button", { name: "금액 정렬" }).click();
  expect(await under()).toEqual(["1003"]);
  await page.getByRole("button", { name: "다른 쪽" }).click();
  expect(await under()).toEqual([]);
  await page.getByRole("button", { name: "다른 쪽" }).click();
  expect(await under()).toEqual(["1003"]);

  for (const left of [0, 300, 2000]) {
    await view.evaluate((element, value) => { element.scrollLeft = value; }, left);
    const [frame, content] = [await box(view), await box(page.locator(".dds-data-table__expanded-view"))];
    expect(Math.abs(content.x - frame.x), String(left)).toBeLessThanOrEqual(1);
    expect(content.width).toBeLessThanOrEqual(frame.width);
  }
});

test("안에 든 표의 머리글이 바깥 머리글 위로 올라오지 않는다", async ({ page }) => {
  await open(page, "expand");
  const view = page.locator("#storybook-root .dds-data-table__wrapper").first();
  const inner = page.locator(".dds-data-table__expanded .dds-data-table__wrapper");
  await inner.evaluate((element) => { element.scrollTop = 60; });
  const innerHead = inner.locator("th").first();
  expect(Math.abs((await box(innerHead)).y - (await box(inner)).y)).toBeLessThanOrEqual(1);
  // 바깥을 내려 안쪽 머리글이 바깥 머리글 자리에 오게 한다.
  const head = await box(view.locator("th").first());
  const gap = (await box(innerHead)).y - head.y;
  await view.evaluate((element, by) => { element.scrollTop += by; }, gap);
  const top = await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.closest("table")?.caption?.textContent, [head.x + 60, head.y + head.height / 2]);
  expect(top).toBe("주문 목록");
});

test("펼침은 높이가 움직이고, 움직임 줄이기에서는 바로 끝난다", async ({ page }) => {
  await open(page, "expand");
  const content = page.locator(".dds-collapsible__content").first();
  const heightMoves = () => page.evaluate(() => document.getAnimations().filter((animation) => (animation as CSSTransition).transitionProperty === "height").length);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addStyleTag({ content: ":root { --dds-duration-base: 600ms }" });
  await more(page, "1001").click();
  await expect.poll(heightMoves).toBe(1);
  await expect.poll(heightMoves).toBe(0);
  const full = (await box(content)).height;
  expect(full).toBeGreaterThan(150);
  await more(page, "1001").click();
  await expect.poll(heightMoves).toBe(1);
  await expect(detail(page, "1001")).toHaveCount(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await more(page, "1001").click();
  await expect(content).toHaveAttribute("data-state", "open");
  expect(await heightMoves()).toBe(0);
  expect((await box(content)).height).toBeCloseTo(full, 0);
  await more(page, "1001").click();
  await expect(detail(page, "1001")).toHaveCount(0);
});
