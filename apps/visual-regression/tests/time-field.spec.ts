import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page) => {
  await page.goto("/iframe.html?id=timefield--functional-demo&viewMode=story");
  await expect(field(page, "시작")).toBeVisible();
};
const field = (page: Page, name: string) => page.getByRole("combobox", { name });
const list = (page: Page) => page.getByRole("listbox");
const log = (page: Page) => page.getByTestId("log");
/** 항목이 목록 안에 다 보이는가. */
const inView = (page: Page, name: string | RegExp) =>
  page.getByRole("option", { name }).evaluate((option) => {
    const [item, box] = [option.getBoundingClientRect(), option.parentElement!.getBoundingClientRect()];
    return item.top >= box.top && item.bottom <= box.bottom;
  });

test.describe("TimeField", () => {
  test("누르면 지금 값 근처가 보이고, 치는 대로 그 시각이 보인다. 글자는 모두 골라져 바로 바뀐다", async ({ page }) => {
    await open(page);
    await field(page, "시작").click();
    // 14:15는 목록에 없어 바로 다음 항목이 보인다.
    await expect.poll(() => inView(page, "오후 2:30")).toBe(true);
    await page.keyboard.type("830");
    await expect(field(page, "시작")).toHaveValue("830");
    await expect.poll(() => inView(page, "오전 8:30")).toBe(true);
    await page.keyboard.press("Tab");
    await expect(log(page)).toHaveText("08:30~15:00");
    await expect(list(page)).toHaveCount(0);
    await expect(field(page, "끝")).toBeFocused();
  });

  test("친 글자가 남아 있어도 항목을 누르면 그 시각만 확정되고 포커스가 칸에 남는다", async ({ page }) => {
    await open(page);
    await field(page, "끝").click();
    await page.keyboard.type("5");
    await page.getByRole("option", { name: "오후 4:00 1시간 45분" }).click();
    await expect(log(page)).toHaveText("14:15~16:00");
    await expect(field(page, "끝")).toBeFocused();
    await expect(field(page, "끝")).toHaveValue("오후 4:00");
    await expect(list(page)).toHaveCount(0);
  });

  test("목록은 칸 폭 이상이고 걸리는 시간이 한 줄에 선다. 바깥을 누르면 닫히며 친 글자를 확정한다", async ({ page }) => {
    await open(page);
    await field(page, "끝").click();
    const input = (await field(page, "끝").boundingBox())!;
    await expect.poll(async () => (await list(page).boundingBox())!.width).toBeGreaterThanOrEqual(input.width);
    const heights = await page.getByRole("option").evaluateAll((options) => options.map((option) => (option as HTMLElement).offsetHeight));
    expect(new Set(heights).size).toBe(1);
    await page.keyboard.type("330");
    await page.mouse.click(600, 400);
    await expect(list(page)).toHaveCount(0);
    await expect(log(page)).toHaveText("14:15~15:30");
  });

  test("화살표로 옮기면 가리키는 항목이 늘 보인다", async ({ page }) => {
    await open(page);
    await field(page, "시작").focus();
    for (let step = 0; step < 14; step++) await page.keyboard.press("ArrowDown");
    const current = await field(page, "시작").getAttribute("aria-activedescendant");
    expect(await page.locator(`[id="${current}"]`).getAttribute("data-active")).toBe("");
    expect(await inView(page, "오후 8:30")).toBe(true);
    await expect(field(page, "시작")).toHaveValue("오후 8:30");
    await page.keyboard.press("Escape");
    await expect(field(page, "시작")).toHaveValue("오후 2:15");
    await expect(field(page, "시작")).toBeFocused();
  });
});
