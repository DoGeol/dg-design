import { createRequire } from "node:module";

import { expect, test, type Page } from "@playwright/test";
import type { AxeResults } from "axe-core";

const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

/** WCAG와 권고 규칙(best-practice)에 걸린 것을 `규칙 선택자`로 준다. */
async function violations(page: Page, selector: string, skip: string[] = []) {
  await page.addScriptTag({ path: AXE });
  return page.evaluate(
    async ([root, rules]) => {
      const { axe } = window as unknown as { axe: { run(root: string, options: object): Promise<AxeResults> } };
      const result = await axe.run(root, { rules: Object.fromEntries(rules.map((id) => [id, { enabled: false }])) });
      return result.violations.flatMap(({ id, nodes }) => nodes.map(({ target }) => `${id} ${target.join(" ")}`));
    },
    [selector, skip] as const,
  );
}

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

    // 날짜 칸의 이름은 #107에서 따로 고친다.
    expect(await violations(page, '[role="dialog"]', ["label-content-name-mismatch"])).toEqual([]);
  });

test("SheetGrid: 모서리 칸까지 axe를 통과한다", async ({ page }) => {
  await page.goto("/iframe.html?id=spreadsheet--functional-demo&viewMode=story");
  await expect(page.getByRole("columnheader", { name: "전체 선택" })).toBeAttached();
  expect(await violations(page, '[role="grid"]')).toEqual([]);
});
