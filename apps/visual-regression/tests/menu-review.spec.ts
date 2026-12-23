import { expect, test, type Page } from "@playwright/test";

const open = (page: Page, id: string) => page.goto(`/iframe.html?id=${id}&viewMode=story`);
const menu = (page: Page) => page.getByRole("menu");
const button = (page: Page, name: string) => page.getByRole("button", { name });

async function openLinkMenu(page: Page) {
  await open(page, "dropdownmenu--link-item-demo");
  await button(page, "문서 메뉴").click();
  await expect(menu(page)).toBeVisible();
}

for (const [width, fontSize] of [[1280, 16], [320, 16], [320, 32]] as const) {
  test(`긴 항목이 있어도 메뉴는 ${width}px 화면(글자 ${fontSize}px) 안에서 384px를 넘지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(page, "dropdownmenu--link-item-demo");
    await page.addStyleTag({ content: `html { font-size: ${fontSize}px }` });
    await button(page, "문서 메뉴").click();
    await expect(menu(page)).toBeVisible();
    // 배치가 끝나기 전에는 왼쪽 위에 있다 — 여백 안에 들어올 때까지 본다.
    await expect
      .poll(async () => {
        const box = await menu(page).boundingBox();
        return box !== null && box.width <= 24 * fontSize && box.x >= 8 && box.x + box.width <= width - 8;
      })
      .toBe(true);
    expect(await menu(page).evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  });
}

test("Tab은 메뉴를 닫고 트리거 다음 버튼으로 간다", async ({ page }) => {
  await openLinkMenu(page);
  await page.keyboard.press("Tab");
  await expect(menu(page)).toBeHidden();
  await expect(button(page, "다음 버튼")).toBeFocused();
});

test.describe("링크 항목", () => {
  test("Enter와 Space가 이동하고 메뉴를 닫아 트리거로 돌아간다", async ({ page }) => {
    await openLinkMenu(page);
    const link = page.getByRole("menuitem", { name: "상세로 이동" });
    await expect(link).toHaveCSS("text-decoration-line", "none");
    for (const key of ["Enter", "Space"]) {
      await expect(link).toBeFocused();
      await page.keyboard.press(key);
      await expect(page).toHaveURL(/#detail$/);
      await expect(menu(page)).toBeHidden();
      await expect(button(page, "문서 메뉴")).toBeFocused();
      await page.evaluate(() => history.replaceState(null, "", "#"));
      await button(page, "문서 메뉴").click();
    }
  });

  test("Ctrl·Cmd 클릭은 새 탭을 열고, 비활성 링크는 어느 클릭으로도 이동하지 않는다", async ({ page, context }) => {
    await openLinkMenu(page);
    // 비활성 항목이라 locator.click은 기다리다 실패한다 — 올린 자리에서 마우스를 직접 누른다.
    await page.getByRole("menuitem", { name: "권한 설정" }).hover();
    for (const button of ["left", "middle"] as const) {
      await page.mouse.down({ button });
      await page.mouse.up({ button });
    }
    await expect(menu(page)).toBeVisible();
    expect(page.url()).not.toContain("#locked");

    const popup = context.waitForEvent("page");
    await page.getByRole("menuitem", { name: "상세로 이동" }).click({ modifiers: ["ControlOrMeta"] });
    // 첫 새 탭이 이 링크의 것이면 앞의 비활성 클릭은 탭을 열지 않은 것이다.
    await expect(await popup).toHaveURL(/#detail$/);
    expect(context.pages()).toHaveLength(2);
    expect(page.url()).not.toContain("#detail");
    await expect(menu(page)).toBeHidden();
  });
});

test("ContextMenu는 대상이 스크롤되면 닫히고 화면을 되돌리지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 150 });
  await open(page, "contextmenu--functional-demo");
  await page.getByText("여기를 우클릭하세요").click({ button: "right" });
  await expect(menu(page)).toBeVisible();
  const before = await page.evaluate(() => scrollY);
  await page.evaluate(() => scrollTo(0, scrollY > 20 ? 0 : 60));
  await expect(menu(page)).toBeHidden();
  expect(await page.evaluate(() => scrollY)).not.toBe(before);
});

test("Tooltip은 포인터를 툴팁 위로 옮기면 유지되고, 벗어나면 닫힌다", async ({ page }) => {
  await page.clock.install();
  await open(page, "tooltip--functional-demo");
  await button(page, "단독 툴팁").hover();
  await page.clock.runFor(700);
  const tooltip = page.getByRole("tooltip");
  await expect(tooltip).toBeVisible();
  await tooltip.hover();
  await page.clock.runFor(1000);
  await expect(tooltip).toHaveAttribute("data-state", "open");
  await page.mouse.move(700, 700);
  await page.clock.runFor(1000);
  await expect(tooltip).toBeHidden();
});

test("키보드로 연 Tooltip은 지나간 포인터에 닫히지 않고, 마우스로 누른 뒤의 것은 닫힌다", async ({ page }) => {
  await page.clock.install();
  await open(page, "tooltip--functional-demo");
  const trigger = button(page, "단독 툴팁");
  const tooltip = page.getByRole("tooltip");
  const passOver = async () => {
    await page.clock.runFor(700);
    await tooltip.hover();
    await page.mouse.move(700, 700);
    await page.clock.runFor(1000);
  };
  await expect(trigger).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(trigger).toBeFocused();
  await passOver();
  await expect(tooltip).toHaveAttribute("data-state", "open");

  await page.keyboard.press("Escape");
  await trigger.blur();
  await page.clock.runFor(1000);
  await expect(tooltip).toBeHidden();
  await trigger.click();
  await passOver();
  await expect(trigger).toBeFocused();
  await expect(tooltip).toBeHidden();
});

test.describe("HoverCard 터치", () => {
  test.use({ hasTouch: true });

  test("탭으로는 열리지 않고 마우스 hover로는 열린다", async ({ page }) => {
    await page.clock.install();
    await open(page, "hovercard--functional-demo");
    const card = page.locator(".dds-hover-card__content");
    // 스토리가 열린 채 시작한다.
    await expect(card).toBeVisible();
    await page.keyboard.press("Escape");
    await page.clock.runFor(1000);
    await expect(card).toBeHidden();

    const trigger = button(page, "@dogeol");
    await trigger.tap();
    await page.clock.runFor(2000);
    await expect(card).toBeHidden();

    await page.mouse.move(4, 4);
    await trigger.hover();
    await page.clock.runFor(700);
    await expect(card).toBeVisible();
  });
});
