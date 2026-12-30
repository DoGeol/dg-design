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

/** 지금 흐린 쪽. 흐린 띠는 안쪽으로 들어왔을 때만 -100px이다. 왼쪽 마스크의 그라데이션은 to right로 시작한다. */
const fades = (wrapper: Locator) =>
  wrapper.evaluate((el) => {
    const { maskImage, maskPosition } = getComputedStyle(el);
    if (maskImage === "none") return "없음";
    const at = maskPosition.split(", ");
    return maskImage
      .split("linear-gradient(")
      .slice(1)
      .map((image, i) => at[i]!.startsWith("-100px") && (image.startsWith("to left") ? "오른쪽" : "왼쪽"))
      .filter(Boolean)
      .join("·");
  });

test("Table: 옆으로 더 있는 쪽 끝만 흐리고, 넘치지 않는 표는 흐리지 않는다", async ({ page }) => {
  await page.goto("/iframe.html?id=table--state-matrix&viewMode=story");
  const wrappers = page.locator(".dds-table__wrapper");
  await expect.poll(() => fades(wrappers.nth(0))).toBe("없음");
  const wide = wrappers.nth(1);
  const along = async (steps: readonly (readonly [number, string])[]) => {
    for (const [left, want] of steps) {
      await wide.evaluate((el, x) => el.scrollTo(x, 0), left);
      await expect.poll(() => fades(wide), `scrollLeft ${left}`).toBe(want);
    }
  };
  await along([[0, "오른쪽"], [200, "왼쪽·오른쪽"], [9999, "왼쪽"]]);
  await wide.evaluate((el) => (el.parentElement!.dir = "rtl"));
  await along([[0, "왼쪽"], [-200, "왼쪽·오른쪽"], [-9999, "오른쪽"]]);
  await page.emulateMedia({ forcedColors: "active" });
  await expect.poll(() => fades(wide)).toBe("없음");
});

test("DataTable: 고정 열이 있는 쪽은 흐리지 않고, 고정이 풀리면 흐린다", async ({ page }) => {
  await page.goto("/iframe.html?id=datatable-columns--state-matrix&viewMode=story");
  const table = page.locator(".dds-data-table__wrapper").filter({ has: page.locator("thead th.dds-data-table__pinned:last-child") }).first();
  await table.evaluate((el) => (el.style.width = "300px"));
  await table.evaluate((el) => el.scrollTo(60, 0));
  await expect.poll(() => fades(table)).toBe("왼쪽");
  await table.evaluate((el) => el.setAttribute("data-unpinned", ""));
  await expect.poll(() => fades(table)).toBe("왼쪽·오른쪽");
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
