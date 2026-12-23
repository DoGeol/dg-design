import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * 트리거 기준 패널(Select·MultiSelect·DropdownMenu)이 남은 공간 안으로 줄어드는지 본다.
 * 줄지 않으면 목록 끝(또는 처음)이 화면 밖에 고정돼 스크롤해도 고를 수 없다. jsdom은 크기가 0이라 여기서만 잰다.
 */
const SELECT_DEMO = "/iframe.html?id=select--long-list-demo&viewMode=story";
const MENU_DEMO = "/iframe.html?id=dropdownmenu--long-list-demo&viewMode=story";
const MARGIN = 8;

const box = async (locator: Locator) => {
  const rect = await locator.boundingBox();
  if (!rect) throw new Error("요소가 화면에 없다");
  return { top: rect.y, bottom: rect.y + rect.height, height: rect.height };
};

/** 배치는 비동기라 자리 잡을 때까지 재시도한다. */
const expectInsideViewport = (page: Page, panel: Locator) =>
  expect(async () => {
    const { top, bottom } = await box(panel);
    expect(top).toBeGreaterThanOrEqual(MARGIN - 0.5);
    expect(bottom).toBeLessThanOrEqual(page.viewportSize()!.height - MARGIN + 0.5);
  }).toPass({ timeout: 2000 });

/** 항목이 목록의 보이는 영역 안에 있는지. */
const expectVisibleIn = async (panel: Locator, item: Locator) => {
  const [outer, inner] = [await box(panel), await box(item)];
  expect(inner.top).toBeGreaterThanOrEqual(outer.top);
  expect(inner.bottom).toBeLessThanOrEqual(outer.bottom);
};

/** 트리거 위쪽 끝을 화면의 y 위치로 옮긴다. */
const scrollTriggerTo = (trigger: Locator, y: number) =>
  trigger.evaluate((node, top) => window.scrollBy(0, node.getBoundingClientRect().top - top), y);

test("Select: 긴 목록이 남은 공간에 들어가고 선택된 옵션이 보이며 끝 옵션을 고를 수 있다", async ({ page }) => {
  await page.goto(SELECT_DEMO);
  const trigger = page.getByRole("combobox", { name: "긴 목록", exact: true });
  await trigger.click();
  const panel = page.getByRole("listbox");
  await expectInsideViewport(page, panel);
  await expectVisibleIn(panel, panel.getByRole("option", { name: "옵션 60" }));

  await page.keyboard.press("End");
  const last = panel.getByRole("option", { name: "옵션 100" });
  await expect(last).toBeFocused();
  await expectVisibleIn(panel, last);
  await last.click();
  await expect(trigger).toContainText("옵션 100");
});

test("Select: 스크롤·리사이즈를 따라가며 위아래 중 넓은 쪽에 선다", async ({ page }) => {
  await page.goto(SELECT_DEMO);
  const trigger = page.getByRole("combobox", { name: "긴 목록", exact: true });
  await trigger.click();
  const panel = page.getByRole("listbox");
  await expectInsideViewport(page, panel);
  expect((await box(panel)).top).toBeGreaterThan((await box(trigger)).bottom);

  await page.setViewportSize({ width: 1280, height: 560 });
  await expectInsideViewport(page, panel);

  await page.setViewportSize({ width: 1280, height: 900 });
  await scrollTriggerTo(trigger, 100);
  await expect.poll(async () => (await box(panel)).height).toBeGreaterThan(700);
  await expectInsideViewport(page, panel);
});

test("MultiSelect: 위로 열려도 첫 옵션이 보이고, 검색을 지워 목록이 다시 길어지면 넓은 쪽으로 돌아간다", async ({ page }) => {
  await page.goto(SELECT_DEMO);
  const search = page.getByRole("combobox", { name: "긴 목록 검색" });
  // 아래에는 걸러진 목록만, 위에는 긴 목록이 더 많이 들어가는 자리.
  await page.setViewportSize({ width: 1280, height: 640 });
  await search.press("ArrowDown");
  const panel = page.getByRole("listbox");
  await expectInsideViewport(page, panel);
  expect((await box(panel)).bottom).toBeLessThanOrEqual((await box(search)).top);
  await expectVisibleIn(panel, panel.getByRole("option", { name: "옵션 1", exact: true }));

  await search.fill("옵션 77");
  await expect.poll(async () => (await box(panel)).top).toBeGreaterThan((await box(search)).bottom);

  await search.fill("");
  await expect.poll(async () => (await box(panel)).bottom).toBeLessThanOrEqual((await box(search)).top);
  await expectInsideViewport(page, panel);
});

test("Select: 위아래가 모두 좁아도 120px은 확보하고 화면 안에 둔다", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 220 });
  await page.goto(SELECT_DEMO);
  await page.getByRole("combobox", { name: "긴 목록", exact: true }).click();
  const panel = page.getByRole("listbox");
  await expectInsideViewport(page, panel);
  expect((await box(panel)).height).toBeCloseTo(120, 0);
  await page.keyboard.press("End");
  await expectVisibleIn(panel, panel.getByRole("option", { name: "옵션 100" }));
});

test("Dialog 안 Select도 남은 공간에 들어간다", async ({ page }) => {
  await page.goto(SELECT_DEMO);
  await page.getByRole("button", { name: "다이얼로그 열기" }).click();
  await page.getByRole("combobox", { name: "다이얼로그 안 긴 목록" }).click();
  const panel = page.getByRole("listbox");
  await expectInsideViewport(page, panel);
  await page.keyboard.press("End");
  await expectVisibleIn(panel, panel.getByRole("option", { name: "옵션 100" }));
});

test("DropdownMenu: 긴 메뉴가 남은 공간에 들어가고 구분선이 눌리지 않는다", async ({ page }) => {
  await page.goto(MENU_DEMO);
  await page.getByRole("button", { name: "긴 메뉴 열기" }).click();
  const panel = page.getByRole("menu");
  await expectInsideViewport(page, panel);
  expect((await box(panel.getByRole("separator"))).height).toBe(1);
  await page.keyboard.press("End");
  await expectVisibleIn(panel, panel.getByRole("menuitem", { name: "항목 30" }));
});
