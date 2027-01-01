import { createRequire } from "node:module";

import { expect, test, type Page } from "@playwright/test";
import type { AxeResults } from "axe-core";

const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

/** WCAG와 권고 규칙(best-practice)에 걸린 것을 `규칙 선택자`로 준다. */
async function violations(page: Page, selector: string) {
  await page.addScriptTag({ path: AXE });
  // 색이 바뀌거나 옅게 나타나는 도중에 재면 대비가 낮게 나온다. 끝없이 도는 Spinner와 스크롤에 묶인 표의 흐림은 끝나지 않으므로 빼고 기다린다.
  await page.evaluate(() =>
    Promise.allSettled(
      document.getAnimations().filter(({ effect, timeline }) => timeline instanceof DocumentTimeline && effect?.getComputedTiming().endTime !== Infinity).map(({ finished }) => finished),
    ),
  );
  return page.evaluate(async (root) => {
    const { axe } = window as unknown as { axe: { run(root: string): Promise<AxeResults> } };
    const result = await axe.run(root);
    return result.violations.flatMap(({ id, nodes }) => nodes.map(({ target }) => `${id} ${target.join(" ")}`));
  }, selector);
}

for (const [story, width] of [["list", 1000], ["list", 390], ["icons", 390]] as const)
  test(`AppShell ${story} ${width}px가 axe를 통과한다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.goto(`/iframe.html?id=appshell--${story}&viewMode=story`);
    await expect(page.getByRole("main")).toBeVisible();
    expect(await violations(page, "#storybook-root")).toEqual([]);
    const button = page.getByRole("button", { name: "메뉴 열기" });
    if (!(await button.isVisible())) return;
    await button.click();
    expect(await violations(page, '[role="dialog"]')).toEqual([]);
  });

for (const width of [1100, 390])
  test(`두 줄 목록이 되는 표가 ${width}px에서 axe를 통과한다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/iframe.html?id=datatable-rows--list-demo&viewMode=story");
    await page.locator("#storybook-root .dds-data-table__select label").nth(1).click();
    expect(await violations(page, "#storybook-root")).toEqual([]);
  });

test("정렬만 있는 표가 두 줄 목록이 되어도 빈 머리글 행이 남지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/iframe.html?id=datatable-rows--list-demo&viewMode=story");
  await expect(page.locator("#storybook-root .dds-data-table__list-sort")).toBeVisible();
  // 고르기와 필터를 뺀 표와 같은 모양으로 만든다.
  await page.locator("#storybook-root thead").evaluate((head) => {
    for (const node of head.querySelectorAll(".dds-data-table__select, .dds-data-table__filter")) node.remove();
  });
  expect(await violations(page, "#storybook-root")).toEqual([]);
});

test("열린 Popover와 앞뒤의 초점 칸이 axe를 통과한다", async ({ page }) => {
  await page.goto("/iframe.html?id=popover--functional-demo&viewMode=story");
  await page.locator("#storybook-root button[aria-expanded]").first().click();
  await expect(page.locator("[data-dds-focus-guard]")).toHaveCount(2);
  expect(await violations(page, ":has(> .dds-popover__content)")).toEqual([]);
});

test("TimeField의 연 목록이 axe를 통과한다", async ({ page }) => {
  await page.goto("/iframe.html?id=timefield--functional-demo&viewMode=story");
  await page.getByRole("combobox", { name: "끝" }).click();
  await expect(page.getByRole("listbox")).toBeVisible();
  expect(await violations(page, "#storybook-root")).toEqual([]);
  expect(await violations(page, '[role="listbox"]')).toEqual([]);
});

test("Sortable 보드가 axe를 통과한다", async ({ page }) => {
  await page.goto("/iframe.html?id=sortable--board&viewMode=story");
  await expect(page.getByRole("list", { name: "할 일" })).toBeVisible();
  expect(await violations(page, "#storybook-root")).toEqual([]);
});

for (const [name, story, trigger] of [
  ["DatePicker 한 달", "datepicker--functional-demo", /방문 날짜/],
  ["DateRangePicker 두 달", "daterangepicker--functional-demo", /여행 기간/],
] as const)
  test(`${name}: 연 달력이 axe를 통과하고 달 이름이 제목으로 남는다`, async ({ page }) => {
    await page.goto(`/iframe.html?id=${story}&viewMode=story`);
    await page.locator("#storybook-root").getByRole("button", { name: trigger }).click();
    const dialog = page.getByRole("dialog");
    await dialog.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));

    const title = dialog.getByRole("status").getByRole("heading", { level: 2 });
    const before = await title.textContent();
    await dialog.getByRole("button", { name: "다음 달" }).click();
    await expect(title).not.toHaveText(before!);

    expect(await violations(page, '[role="dialog"]')).toEqual([]);
  });

test("Command: 연 창이 axe를 통과한다", async ({ page }) => {
  for (const theme of ["light", "dark"]) {
    await page.goto("/iframe.html?id=command--state-matrix&viewMode=story");
    await page.evaluate((value) => document.documentElement.setAttribute("data-dds-theme", value), theme);
    const dialog = page.getByRole("dialog");
    await dialog.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
    expect(await violations(page, '[role="dialog"]'), theme).toEqual([]);
  }
});

test("SheetGrid: 모서리 칸까지 axe를 통과한다", async ({ page }) => {
  await page.goto("/iframe.html?id=spreadsheet--functional-demo&viewMode=story");
  await expect(page.getByRole("columnheader", { name: "전체 선택" })).toBeAttached();
  expect(await violations(page, '[role="grid"]')).toEqual([]);
});

for (const theme of ["light", "dark"])
  test(`차트: 그림과 표가 axe를 통과한다 (${theme})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`/iframe.html?id=chart--functional-demo&viewMode=story&globals=theme:${theme}`);
    await expect(page.locator(".dds-chart svg").first()).toBeVisible();
    expect(await violations(page, "#storybook-root")).toEqual([]);
    const toggles = page.getByRole("button", { name: "표로 보기" });
    while (await toggles.count()) await toggles.first().click();
    expect(await violations(page, "#storybook-root")).toEqual([]);
  });

for (const theme of ["light", "dark"])
  for (const story of ["datatable-rows--open-in-scroll", "datatable-rows--sticky-page", "datatable-columns--resize", "datatable-columns--expand"])
    test(`${story} ${theme}: axe를 통과한다`, async ({ page }) => {
      await page.goto(`/iframe.html?id=${story}&viewMode=story`);
      await expect(page.locator("#storybook-root").getByRole("table").first()).toBeVisible();
      await page.evaluate((value) => { document.documentElement.dataset.ddsTheme = value; }, theme);
      expect(await violations(page, '[class~="dds-data-table__wrapper"]')).toEqual([]);
    });

test("Toast: 겹쳤을 때와 펼쳤을 때 axe를 통과한다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const theme of ["light", "dark"]) {
    await page.goto("/iframe.html?id=toast-stack--state-matrix&viewMode=story");
    await page.evaluate((value) => { document.documentElement.dataset.ddsTheme = value; }, theme);
    const toasts = page.locator(".dds-toast");
    await expect(toasts).toHaveCount(3);
    await page.waitForTimeout(300);
    expect(await violations(page, ".dds-toast__viewport"), `${theme} 겹침`).toEqual([]);
    await toasts.last().hover();
    await expect(page.getByRole("button", { name: "닫기" })).toHaveCount(3);
    await page.waitForTimeout(300);
    expect(await violations(page, ".dds-toast__viewport"), `${theme} 펼침`).toEqual([]);
    await page.mouse.move(5, 5);
  }
});

for (const theme of ["light", "dark"])
  test(`차트 구간: 고른 차트와 표가 axe를 통과한다 (${theme})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`/iframe.html?id=chart-range--state-matrix&viewMode=story&globals=theme:${theme}`);
    await expect(page.locator(".dds-chart__range").first()).toBeVisible();
    expect(await violations(page, "#storybook-root")).toEqual([]);
  });

/** 상태를 늘어놓은 스토리라서 걸리는 것. 내용 없는 탭, 여러 개 놓은 앱 틀, 대비 기준의 예외인 비활성 칸. */
const STORY_ONLY: Record<string, RegExp> = {
  "tabs--count-state-matrix": /^aria-valid-attr-value .*-trigger-unread$/,
  "textarea--actions-state-matrix": /^color-contrast /,
  "appshell--pending-state-matrix": /^landmark-/,
};
for (const theme of ["light", "dark"])
  for (const story of ["chat--state-matrix", "image--state-matrix", ...Object.keys(STORY_ONLY)])
    test(`${story} ${theme}가 axe를 통과한다`, async ({ page }) => {
      await page.goto(`/iframe.html?id=${story}&viewMode=story&globals=theme:${theme}`);
      await expect(page.locator("#storybook-root > *").first()).toBeVisible();
      const found = await violations(page, "#storybook-root");
      expect(found.filter((line) => !STORY_ONLY[story]?.test(line))).toEqual([]);
    });
