import { expect, test, type Locator } from "@playwright/test";

/** 화면으로 묶었을 때 드러난 결함(docs/decisions/2026-12-30-screen-review.md). 부품 하나씩 찍는 기준 그림에는 안 잡힌다. */

test("Field: 두 칸 격자에서 입력이 똑같이 나뉘고 넘치지 않는다", async ({ page }) => {
  await page.goto("/iframe.html?id=textfield--state-matrix-story&viewMode=story");
  await page.locator(".dds-text-field__wrapper").first().waitFor();
  const box = await page.evaluate(() => {
    const grid = document.createElement("div");
    grid.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:16px;width:240px";
    const input = document.querySelector(".dds-text-field__wrapper")!;
    for (let i = 0; i < 2; i++) {
      const field = document.createElement("div");
      field.className = "dds-field";
      field.append(input.cloneNode(true));
      grid.append(field);
    }
    document.body.append(grid);
    return { widths: [...grid.children].map((el) => el.getBoundingClientRect().width), over: grid.scrollWidth - grid.clientWidth };
  });
  expect(box).toEqual({ widths: [112, 112], over: 0 });
});

test("DataTable framed: 페이지에 붙는 머리글은 그대로 붙고 마지막 줄의 선은 틀과 겹치지 않는다", async ({ page }) => {
  await page.goto("/iframe.html?id=datatable-rows--state-matrix&viewMode=story");
  const framed = page.locator(".dds-table__wrapper--framed");
  await expect(framed).toBeVisible();
  const borders = await framed.locator("tbody > tr").evaluateAll((rows) => rows.map((row) => getComputedStyle(row.children[1]!).borderBottomWidth));
  expect(borders).toEqual(["1px", "0px"]);

  await framed.evaluate((el) => {
    el.setAttribute("data-sticky-header", "");
    el.setAttribute("data-fits", "");
    document.body.style.paddingBottom = "2000px";
    scrollTo(0, el.getBoundingClientRect().top + scrollY + 30);
  });
  expect(await framed.locator("thead th").first().evaluate((el) => Math.round(el.getBoundingClientRect().top))).toBe(0);
});

test("List flush: 행의 글자가 Card의 제목과 같은 세로줄에서 시작한다", async ({ page }) => {
  await page.goto("/iframe.html?id=list--state-matrix&viewMode=story");
  await expect(page.locator(".dds-card")).toHaveCount(2);
  for (const card of await page.locator(".dds-card").all()) {
    const left = (l: Locator) => l.evaluate((el) => Math.round(el.getBoundingClientRect().left));
    expect(await left(card.locator(".dds-list__meta").first())).toBe(await left(card.locator("strong")));
  }
});
