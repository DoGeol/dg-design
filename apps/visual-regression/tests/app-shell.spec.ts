import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page, story: string, width = 1100, height = 700) => {
  await page.setViewportSize({ width, height });
  await page.goto(`/iframe.html?id=appshell--${story}&viewMode=story`);
  await expect(page.getByRole("main")).toBeVisible();
};
const box = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!;
const header = ".dds-app-shell__header";
const nav = ".dds-app-shell > .dds-app-shell__nav";
const noSidewaysScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test.describe("AppShell", () => {
  test("넓으면 상단바와 옆 메뉴가 붙어 있고 페이지가 스크롤된다", async ({ page }) => {
    await open(page, "list");
    await page.mouse.move(700, 400);
    await page.mouse.wheel(0, 900);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(500);
    expect((await box(page, header)).y).toBe(0);
    const side = await box(page, nav);
    expect(side).toMatchObject({ x: 0, y: 56, width: 240, height: 644 });
    expect((await box(page, "main")).x).toBe(240);
    await expect(page.getByRole("button", { name: "메뉴 열기" })).toBeHidden();
    await expect(page.getByRole("navigation", { name: "관리 메뉴" }).getByRole("link", { name: "홈" })).toHaveAttribute("aria-current", "page");
  });

  test("첫 Tab은 '본문으로 바로 가기'이고, 누르면 본문으로 간다", async ({ page, browserName }) => {
    // Safari는 기본 설정에서 Tab이 링크를 건너뛴다. Option을 함께 누르면 들른다.
    const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
    await open(page, "list");
    const skip = page.getByRole("link", { name: "본문으로 바로 가기" });
    expect((await skip.boundingBox())!.y).toBeLessThan(-20);
    await page.keyboard.press(tab);
    await expect(skip).toBeFocused();
    expect((await skip.boundingBox())!.y).toBe(8);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();
    await page.keyboard.press(tab);
    await expect(page.getByRole("link", { name: "기록 1", exact: true })).toBeFocused();
  });

  test("#주소로 찾아간 곳과 거꾸로 옮긴 포커스가 상단바에 가리지 않는다", async ({ page }) => {
    await open(page, "list");
    await page.evaluate(() => document.getElementById("row-30")!.focus());
    await page.evaluate(() => (location.hash = "row-20"));
    await expect.poll(async () => (await box(page, "#row-20")).y).toBeGreaterThanOrEqual(56);
    await page.evaluate(() => document.getElementById("row-5")!.focus());
    await expect.poll(async () => (await box(page, "#row-5")).y).toBeGreaterThanOrEqual(56);
  });

  test("좁으면 목록 메뉴가 서랍이 되고, 메뉴를 고르면 닫히고 포커스가 버튼으로 돌아온다", async ({ page }) => {
    await open(page, "list", 390);
    expect(await noSidewaysScroll(page)).toBe(true);
    await expect(page.locator(nav)).toBeHidden();
    const button = page.getByRole("button", { name: "메뉴 열기" });
    expect(await button.boundingBox()).toMatchObject({ width: 44, height: 44 });
    await button.click();
    const drawer = page.getByRole("dialog", { name: "관리 메뉴" });
    await expect(drawer).toBeVisible();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    const link = drawer.getByRole("link", { name: "승인 요청" });
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    // 새 탭으로 여는 누르기는 서랍을 닫지 않는다.
    await link.evaluate((el) => el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, metaKey: true })));
    await expect(drawer).toBeVisible();
    await link.click();
    await expect(drawer).toBeHidden();
    await expect(page.getByRole("heading", { name: "승인 요청" })).toBeVisible();
    await expect(button).toBeFocused();
    await button.press("Enter");
    await expect(drawer.getByRole("link", { name: "승인 요청" })).toHaveAttribute("aria-current", "page");
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
  });

  test("서랍을 연 채 넓히면 서랍이 닫히고 옆 메뉴만 남는다", async ({ page }) => {
    await open(page, "list", 390);
    await page.getByRole("button", { name: "메뉴 열기" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.setViewportSize({ width: 900, height: 700 });
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator(nav)).toBeVisible();
  });

  test("좁으면 아이콘 메뉴가 아래 탭이 되어 붙어 있고, 마지막 내용을 가리지 않는다", async ({ page }) => {
    await open(page, "icons", 390);
    expect(await noSidewaysScroll(page)).toBe(true);
    await expect(page.getByRole("button", { name: "메뉴 열기" })).toHaveCount(0);
    const bar = async () => {
      const { y, height, width } = await box(page, nav);
      return { bottom: y + height, height, width };
    };
    expect(await bar()).toEqual({ bottom: 700, height: 64, width: 390 });
    const widths = await page.locator(`${nav} a`).evaluateAll((links) => links.map((link) => Math.round(link.getBoundingClientRect().width)));
    expect(new Set(widths).size).toBe(1);
    await page.evaluate(() => scrollTo(0, 1e6));
    await expect.poll(async () => (await bar()).bottom).toBe(700);
    const last = await box(page, "#row-40");
    expect(last.y + last.height).toBeLessThan(700 - 64);
    // 가운데 줄에 포커스를 옮겨도 탭 뒤로 들어가지 않는다.
    await page.evaluate(() => scrollTo(0, 0));
    await page.evaluate(() => document.getElementById("row-30")!.focus());
    await expect.poll(async () => { const row = await box(page, "#row-30"); return row.y + row.height; }).toBeLessThanOrEqual(700 - 64);
  });

  test("짧은 화면에서도 아래 탭은 화면 맨 아래에 있고, 상단바가 없으면 메뉴가 위 끝부터 시작한다", async ({ page }) => {
    await open(page, "no-header", 390);
    const tabs = await box(page, nav);
    expect(tabs.y + tabs.height).toBe(700);
    await page.setViewportSize({ width: 1000, height: 700 });
    await expect.poll(() => box(page, nav)).toEqual({ x: 0, y: 0, width: 88, height: 700 });
  });

  test("인쇄하면 본문만 남는다", async ({ page }) => {
    await open(page, "list");
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(header)).toBeHidden();
    await expect(page.locator(nav)).toBeHidden();
    expect((await box(page, "main")).x).toBe(0);
  });
});
