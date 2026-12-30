import { expect, test, type Locator, type Page } from "@playwright/test";

const box = async (locator: Locator) => (await locator.boundingBox())!;
const story = (page: Page, id: string) => page.goto(`/iframe.html?id=${id}&viewMode=story`);
const settled = (locator: Locator) => locator.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));

/** 첫 줄의 가운데 높이와 글자의 오른쪽 끝. */
const firstLine = (title: Locator) =>
  title.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const lines = [...range.getClientRects()];
    return { middle: (lines[0]!.top + lines[0]!.bottom) / 2, right: Math.max(...lines.map((line) => line.right)) };
  });

for (const density of ["desktop", "mobile"] as const)
  for (const name of ["가운데 창", "아래 창", "제목만 있는 작업형"])
    test(`닫기 단추: ${name}에서 제목 첫 줄의 끝에 서고 제목을 덮지 않는다 (${density})`, async ({ page }) => {
      await page.setViewportSize({ width: density === "mobile" ? 390 : 1000, height: 800 });
      await story(page, `dialog--close-demo&globals=density:${density}`);
      await page.getByRole("button", { name }).click();
      const dialog = page.getByRole("dialog");
      await settled(dialog);
      const close = dialog.getByRole("button", { name: "닫기" });
      const [x, panel, line] = [await box(close), await box(dialog), await firstLine(dialog.getByRole("heading"))];
      expect([x.width, x.height]).toEqual([32, 32]);
      expect(Math.abs(x.y + x.height / 2 - line.middle)).toBeLessThanOrEqual(1);
      expect(line.right).toBeLessThanOrEqual(x.x);
      expect(x.x + x.width).toBeLessThan(panel.x + panel.width);
      // X의 오른쪽 끝이 안쪽 여백 선에 맞는다. 설명 글이 그 선까지 간다.
      const inset = await dialog.evaluate((el) => parseFloat(getComputedStyle(el.querySelector(".dds-panel__body") ?? el).paddingInlineEnd));
      const icon = await box(close.locator("svg"));
      expect(Math.abs(panel.x + panel.width - inset - (icon.x + icon.width))).toBeLessThanOrEqual(1);
      if (density === "mobile") {
        // 보이는 원보다 6px 바깥을 눌러도 닫힌다.
        await page.mouse.click(x.x - 5, x.y + 16);
        await expect(dialog).toHaveCount(0);
      }
    });

test("닫기 단추: Toolbar 끝에 서고 Tab으로 닿으면 링이 보인다", async ({ page }) => {
  await story(page, "dialog--long-checklist-demo");
  await page.getByRole("button", { name: "권한 고르기" }).click();
  const dialog = page.getByRole("dialog");
  await settled(dialog);
  await page.keyboard.press("Tab");
  const close = dialog.getByRole("button", { name: "닫기" });
  await expect(close).toBeFocused();
  await expect(close).toHaveCSS("outline-width", "2px");
  const [x, bar] = [await box(close), await box(dialog.locator(".dds-panel__toolbar"))];
  expect(bar.x + bar.width - (x.x + x.width)).toBe(12);
  await page.keyboard.press("Enter");
  await expect(dialog).toHaveCount(0);
});

test("Heading: 자리가 있으면 행동이 같은 줄에, 없으면 아래에 서고 넘치지 않는다", async ({ page }) => {
  await story(page, "heading--state-matrix");
  const rows = page.locator(".dds-heading:has(> .dds-heading__action)");
  await expect(rows.first()).toBeVisible();
  const placed = await rows.evaluateAll((list) =>
    list.map((row) => {
      const [text, action] = [row.children[0]!.getBoundingClientRect(), row.children[1]!.getBoundingClientRect()];
      return { below: action.top >= text.bottom, narrow: row.getBoundingClientRect().width <= 200, over: row.scrollWidth > row.clientWidth };
    }),
  );
  expect(placed.some((row) => row.narrow)).toBe(true);
  for (const row of placed) expect(row).toEqual({ below: row.narrow, narrow: row.narrow, over: false });
});

test("TextLink: 글 속 링크는 늘 밑줄이 있고 홀로 선 링크는 올렸을 때만 생긴다", async ({ page }) => {
  await story(page, "textlink--state-matrix");
  await expect(page.getByRole("link", { name: "배송 지연 안내" }).first()).toHaveCSS("text-decoration-line", "underline");
  const all = page.getByRole("link", { name: "모두 보기" }).first();
  await expect(all).toHaveCSS("text-decoration-line", "none");
  await all.hover();
  await expect(all).toHaveCSS("text-decoration-line", "underline");
});
