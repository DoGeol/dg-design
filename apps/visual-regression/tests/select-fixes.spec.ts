import { expect, test, type Page } from "@playwright/test";

const open = (page: Page, story: string) => page.goto(`/iframe.html?id=select--${story}&viewMode=story`);
const listbox = (page: Page) => page.getByRole("listbox");
const story = (page: Page) => page.locator("#storybook-root");

for (const width of [320, 390, 1280]) {
  test(`긴 옵션은 ${width}px 화면 안에서 전체 글자가 보인다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(page, "form-demo");
    await page.getByRole("combobox", { name: "상품" }).click();
    await expect
      .poll(async () => {
        const box = await listbox(page).boundingBox();
        return box !== null && box.x >= 8 && box.x + box.width <= width - 8;
      })
      .toBe(true);

    const labels = page.locator(".dds-select__option-label");
    const clipped = await labels.evaluateAll((nodes) => nodes.map((node) => node.scrollWidth > node.clientWidth));
    expect(clipped).toEqual([false, false]);
    // 짧은 이름은 트리거가 오른쪽 끝이어도 한 줄이다.
    const heights = await labels.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().height));
    expect(heights[1]! > heights[0]!).toBe(width < 1000);
  });
}

test("오류 상태 트리거는 hover 중에도 테두리가 빨갛다", async ({ page }) => {
  await open(page, "with-field-demo");
  const trigger = page.getByRole("combobox", { name: "배송 과일" });
  // 전환 도중의 색을 읽지 않게 끈다.
  await page.addStyleTag({ content: ".dds-select__trigger { transition: none !important; }" });
  const border = () => trigger.evaluate((node) => getComputedStyle(node).borderColor);
  const critical = await border();
  await trigger.hover();
  await expect(trigger).toHaveCSS("border-color", critical);

  const valid = page.getByRole("combobox", { name: "좋아하는 과일" });
  const rest = await valid.evaluate((node) => getComputedStyle(node).borderColor);
  await valid.hover();
  await expect(valid).not.toHaveCSS("border-color", rest);
});

test("Tab은 목록을 닫고 다음 칸으로, Shift+Tab은 이전 칸으로 간다", async ({ page }) => {
  await open(page, "with-field-demo");
  const first = page.getByRole("combobox", { name: "좋아하는 과일" });
  const second = page.getByRole("combobox", { name: "배송 과일" });

  await first.click();
  await expect(page.getByRole("option", { name: "Banana" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(second).toBeFocused();
  await expect(listbox(page)).toBeHidden();

  await page.keyboard.press("Enter");
  await expect(page.getByRole("option", { name: "Apple" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(first).toBeFocused();
  await expect(listbox(page)).toBeHidden();
});

test("연 뒤 도착한 옵션에 화살표로 들어가고, 포커스를 받은 목록은 링이 없다", async ({ page }) => {
  await open(page, "form-demo");
  await page.getByRole("combobox", { name: "늦게 오는 옵션" }).press("Enter");
  await expect(listbox(page)).toBeFocused();
  await expect(listbox(page)).toHaveCSS("outline-style", "none");
  await expect(page.getByRole("option", { name: "사과" })).toBeVisible();
  await expect(page.getByText("불러오는 중")).toBeHidden();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("option", { name: "사과" })).toBeFocused();
});

test("빈 필수 Select는 제출을 막고 트리거로 포커스를 보낸다", async ({ page }) => {
  await open(page, "form-demo");
  const size = page.getByRole("combobox", { name: "크기" });
  await page.getByRole("button", { name: "제출" }).click();
  await expect(size).toBeFocused();
  await expect(story(page).locator("output")).toBeEmpty();

  await size.click();
  await page.getByRole("option", { name: "M", exact: true }).click();
  await page.getByRole("button", { name: "제출" }).click();
  await expect(story(page).locator("output")).toHaveText("size=m");
});

test("빈 필수 Select가 스크롤 영역 안에 있어도 문서 높이를 늘리지 않고, 제출하면 트리거가 보인다", async ({ page }) => {
  await open(page, "form-demo");
  await story(page).locator("form").evaluate((form) => {
    form.style.cssText = "display: block; height: 200px; overflow: auto";
    form.prepend(Object.assign(document.createElement("div"), { style: "height: 3000px" }));
  });
  expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);

  await story(page).locator("form").evaluate((form: HTMLFormElement) => form.requestSubmit());
  const size = page.getByRole("combobox", { name: "크기" });
  await expect(size).toBeFocused();
  await expect(size).toBeInViewport({ ratio: 1 });
});

test("Sheet 목록이 화면보다 길어도 여러 줄 옵션이 눌려 겹치지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await open(page, "form-demo");
  await page.getByRole("combobox", { name: "긴 시트" }).click();
  const options = page.getByRole("option");
  await expect(options).toHaveCount(30);
  const squashed = await options.evaluateAll((nodes) => nodes.filter((node) => node.scrollHeight > node.clientHeight).length);
  expect(squashed).toBe(0);
});
