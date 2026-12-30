import { expect, test } from "@playwright/test";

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
