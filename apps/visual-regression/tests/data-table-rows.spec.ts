import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page, story: string) => {
  await page.goto(`/iframe.html?id=datatable-rows--${story}&viewMode=story`);
  await expect(page.getByRole("table").first()).toBeVisible();
};
const region = (page: Page) => page.getByRole("region", { name: "주문 목록 스크롤" });
/** 스토리북이 숨겨 둔 자기 표와 섞이지 않게 한다. */
const inStory = (page: Page, selector: string) => page.locator(`#storybook-root ${selector}`);
const row = (page: Page, id: string) => inStory(page, "tbody tr").filter({ hasText: id });
const box = async (locator: ReturnType<Page["locator"]>) => (await locator.boundingBox())!;
const opened = (page: Page) => page.locator("output");
/** 포커스가 있는 것의 위 끝에서 머리글의 아래 끝을 뺀 값. 음수면 가려졌다. */
const clearance = (page: Page) =>
  page.evaluate(() => document.activeElement!.getBoundingClientRect().top - document.querySelector("#storybook-root th")!.getBoundingClientRect().bottom);

test("maxHeight: 끝까지 내려도 머리글이 위에 있고, 가로로 밀어도 고정 칸과 모서리가 겹치지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 620, height: 800 });
  await open(page, "open-in-scroll");
  expect((await box(region(page))).height).toBe(320);
  await region(page).evaluate((element) => element.scrollTo(9999, 9999));
  await expect(row(page, "1040")).toBeInViewport();

  const frame = await box(region(page));
  const heads = await inStory(page, "thead tr > *").all();
  for (const head of heads) expect(Math.abs((await box(head)).y - frame.y)).toBeLessThanOrEqual(1);
  // 체크박스, 번호, 열기 칸은 제자리에 있고 그 자리에서 눌리는 것도 그 칸이다.
  for (const [index, x] of [[0, 0], [1, 44], [heads.length - 1, frame.width - 44]] as const) {
    const at = await box(heads[index]!);
    expect(Math.abs(at.x - frame.x - x)).toBeLessThanOrEqual(1);
    for (const y of [at.y + 8, frame.y + frame.height - 20]) {
      const column = await page.evaluate(([left, top]) => document.elementFromPoint(left!, top!)!.closest<HTMLTableCellElement>("td, th")!.cellIndex, [at.x + 6, y]);
      expect(column).toBe(index);
    }
  }
});

test("maxHeight: 위로 옮긴 포커스가 머리글에 가려지지 않는다", async ({ page, browserName }) => {
  await open(page, "open-in-scroll");
  await page.getByRole("button", { name: "1015 정다섯 열기" }).focus();
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press(browserName === "webkit" ? "Alt+Shift+Tab" : "Shift+Tab");
    expect(await clearance(page)).toBeGreaterThanOrEqual(0);
  }
});

test("stickyHeader: 페이지를 내리면 앱의 막대 밑에 붙고, 넘칠 만큼 좁으면 가로로 스크롤하고, 넓히면 다시 붙는다", async ({ page }) => {
  await open(page, "sticky-page");
  const head = page.getByRole("columnheader", { name: "주문자" });
  const scrollTo = (y: number) => page.evaluate((top) => window.scrollTo(0, top), y);
  await scrollTo(700);
  await expect.poll(async () => (await box(head)).y).toBe(56);
  await expect(region(page)).toHaveCount(0);

  await page.setViewportSize({ width: 480, height: 900 });
  await expect(region(page)).toBeVisible();
  await expect.poll(async () => (await box(head)).y).toBeLessThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await page.setViewportSize({ width: 1280, height: 900 });
  await expect.poll(async () => (await box(head)).y).toBe(56);
  // 표가 끝나면 머리글도 함께 올라간다.
  await scrollTo(99999);
  await expect.poll(async () => (await box(head)).y).toBeLessThan(56);
});

test("stickyHeader: 위로 옮긴 포커스가 붙은 머리글에 가려지지 않는다", async ({ page, browserName }) => {
  await open(page, "sticky-page");
  await page.getByRole("link", { name: "1035" }).focus();
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press(browserName === "webkit" ? "Alt+Shift+Tab" : "Shift+Tab");
    expect(await clearance(page)).toBeGreaterThanOrEqual(0);
  }
});

test("행 열기: 빈 곳과 행 끝 버튼은 열고, 체크박스·메뉴·메뉴 항목·끌어 고른 글자는 열지 않는다", async ({ page }) => {
  await open(page, "open-in-scroll");
  const second = row(page, "1002");
  await second.getByText("이둘").click();
  await expect(opened(page)).toHaveText("1002");
  await expect(page.getByRole("button", { name: "1002 이둘 열기" })).toBeFocused();

  await second.locator(".dds-checkbox").click();
  await expect(second.getByRole("checkbox")).toBeChecked();
  await page.getByRole("button", { name: "1002 메뉴" }).click();
  await page.getByRole("menuitem", { name: "복사" }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
  const text = await box(second.getByText("서울 어느구"));
  await page.mouse.move(text.x + 10, text.y + text.height / 2);
  await page.mouse.down();
  await page.mouse.move(text.x + 80, text.y + text.height / 2, { steps: 4 });
  await page.mouse.up();
  expect(await page.evaluate(() => String(getSelection()))).not.toBe("");
  await expect(opened(page)).toHaveText("1002");

  await page.getByRole("button", { name: "1003 박셋 열기" }).press("Enter");
  await expect(opened(page)).toHaveText("1002, 1003");
});

test("rowAction: 빈 곳을 누르면 링크로 옮기고, ⌘·Ctrl·가운데 버튼은 새 탭을 연다", async ({ page, context }) => {
  await open(page, "sticky-page");
  const name = row(page, "1004").getByText("최넷");
  for (const options of [{ modifiers: ["ControlOrMeta" as const] }, { button: "middle" as const }]) {
    const [tab] = await Promise.all([context.waitForEvent("page"), name.click(options)]);
    await expect.poll(() => tab.url()).toContain("#/orders/1004");
    await tab.close();
    expect(page.url()).not.toContain("#");
  }
  await name.click();
  expect(page.url()).toContain("#/orders/1004");
});

test("불러오는 줄은 직전에 그린 행과 높이가 같다", async ({ page }) => {
  await open(page, "open-in-scroll");
  const before = (await box(inStory(page, "tbody tr").first())).height;
  await page.getByRole("button", { name: "불러오는 줄 바꾸기" }).click();
  const loading = page.locator(".dds-data-table__skeleton-row").first();
  await expect(loading).toBeVisible();
  expect((await box(loading)).height).toBe(before);
});
