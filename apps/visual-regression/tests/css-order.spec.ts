import { readFileSync } from "node:fs";

import { expect, test, type Page } from "@playwright/test";

// 명시도가 같은 규칙은 나중에 실린 CSS가 이긴다. 스토리북은 부품을 한꺼번에 불러 앱과 싣는 순서가 다르므로,
// 앱에서 뒤에 실릴 수 있는 CSS를 맨 뒤에 한 번 더 실어 본다.
const loadLast = (page: Page, file: string) =>
  page.addStyleTag({ content: readFileSync(new URL(`../../../packages/react/src/${file}`, import.meta.url), "utf8") });
const story = async (page: Page, id: string) => {
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  // 스토리의 CSS가 다 실린 뒤라야 덧싣는 것이 맨 뒤가 된다.
  await expect(page.locator("#storybook-root [class*='dds-']").first()).toBeVisible();
};

test.describe("CSS가 실리는 순서", () => {
  test("button.css가 뒤에 실려도 AppShell의 메뉴 버튼은 좁은 화면에만 보인다", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await story(page, "appshell--list");
    await loadLast(page, "button/button.css");
    const menu = page.getByRole("button", { name: "메뉴 열기" });
    await expect(menu).toBeHidden();
    await page.setViewportSize({ width: 390, height: 800 });
    await expect(menu).toBeVisible();
    expect((await menu.boundingBox())!.width).toBe(44);
  });

  test("icon.css가 뒤에 실려도 하위 메뉴 화살표는 옅다", async ({ page }) => {
    await story(page, "dropdownmenu--sub-menu-demo");
    await page.locator("#storybook-root [aria-haspopup]").first().click();
    const chevron = page.locator(".dds-dropdown-menu__sub-chevron").first();
    await expect(chevron).toBeVisible();
    await loadLast(page, "icon/icon.css");
    const [icon, item] = await chevron.evaluate((node) => [getComputedStyle(node).color, getComputedStyle(node.parentElement!).color]);
    expect(icon).not.toBe(item);
  });

  test("표의 CSS가 뒤에 실려도 두 줄 목록의 모양이 그대로다", async ({ page }) => {
    await story(page, "datatable-rows--list-state-matrix");
    const look = () =>
      page.locator("[data-dds-density] .dds-data-table__wrapper--list").evaluateAll((lists) =>
        lists.map((list) => [...list.querySelectorAll("thead, tr, td, th, button")].map((el) => {
          const { x, y, width, height } = el.getBoundingClientRect();
          const { backgroundColor, color, fontSize, borderBottomWidth, overflow } = getComputedStyle(el);
          return [el.className, Math.round(x), Math.round(y), Math.round(width), Math.round(height), backgroundColor, color, fontSize, borderBottomWidth, overflow].join(" ");
        })),
      );
    const before = await look();
    for (const file of ["button/button.css", "table/table.css", "data-table/view/data-table.css"]) await loadLast(page, file);
    expect(await look()).toEqual(before);
  });

  test("select.css가 뒤에 실려도 PropertyField의 비활성 Select는 자기 배경을 그리지 않는다", async ({ page }) => {
    await story(page, "propertyfield--state-matrix");
    await loadLast(page, "select/select.css");
    await expect(page.locator(".dds-property-field .dds-select__trigger:disabled").first()).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  });

  test("sheet.css가 뒤에 실려도 손잡이 있는 위쪽 작업형 Sheet에 여백이 생기지 않는다", async ({ page }) => {
    await story(page, "sheet--handle-work-demo");
    await page.getByRole("button", { name: /^top/ }).click();
    const sheet = page.locator(".dds-sheet--side_top");
    await expect(sheet).toBeVisible();
    await loadLast(page, "sheet/sheet.css");
    await expect(sheet).toHaveCSS("padding-top", "0px");
  });
});
