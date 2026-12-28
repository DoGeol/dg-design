import { expect, test, type Page } from "@playwright/test";

/** 묶음은 Tab 한 번에 지나가고, 화살표로 안을 옮겨 다닌다. */
const open = async (page: Page) => {
  await page.goto("/iframe.html?id=togglegroup--functional-demo&viewMode=story");
  await page.getByRole("button", { name: "데모 열기" }).click();
  return {
    single: page.getByRole("radiogroup", { name: "미리보기 너비" }).getByRole("radio"),
    multiple: page.getByRole("toolbar", { name: "표시 옵션" }).getByRole("button"),
  };
};

test("Tab 한 번에 묶음을 지나가고, 돌아오면 마지막에 있던 항목으로 간다", async ({ page }) => {
  const { single, multiple } = await open(page);
  await page.keyboard.press("Tab");
  await expect(single.first()).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(single.nth(1)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(multiple.first()).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(single.nth(1)).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("button", { name: "데모 닫기" })).toBeFocused();
});

test("끝에서 돌지 않고, 비활성 항목은 건너뛰며, 마우스로 누른 항목에서는 초점을 빼앗지 않는다", async ({ page }) => {
  const { single, multiple } = await open(page);
  await multiple.first().focus();
  await page.keyboard.press("ArrowLeft");
  await expect(multiple.first()).toBeFocused();
  await page.keyboard.press("End");
  await expect(multiple.nth(2)).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(multiple.nth(2)).toBeFocused();
  await single.nth(2).click();
  await expect(single.nth(2)).toBeFocused();
  await multiple.first().click();
  await expect(multiple.first()).toBeFocused();
  await expect(multiple.first()).toHaveAttribute("aria-pressed", "false");
});

test("바깥 toolbar 안에서는 화살표와 Tab을 바깥에 넘긴다", async ({ page }) => {
  const { multiple } = await open(page);
  // 붙을 때 한 번 읽으므로 데모를 닫고 감싼 뒤 다시 연다.
  await page.getByRole("button", { name: "데모 닫기" }).click();
  await page.locator("#storybook-root").evaluate((root) => root.setAttribute("role", "toolbar"));
  await page.getByRole("button", { name: "데모 열기" }).click();
  await expect(multiple).toHaveCount(0);
  const nested = page.getByRole("group", { name: "표시 옵션" }).getByRole("button");
  await nested.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(nested.first()).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(nested.nth(1)).toBeFocused();
});
