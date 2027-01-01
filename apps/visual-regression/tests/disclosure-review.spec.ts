import { expect, test, type Locator, type Page } from "@playwright/test";

const LONG_TEXT = `https://example.com/${"abcdefghij".repeat(20)}`;

async function open(page: Page, story: string, first: Locator) {
  await page.goto(`/iframe.html?id=${story}&viewMode=story`);
  await expect(first).toBeVisible();
}

const contentOf = (page: Page, trigger: Locator) =>
  trigger.getAttribute("aria-controls").then((id) => page.locator(`[id="${id}"]`));

/** 두 요소의 가로 자리가 0.5px 안에서 같은지. */
async function expectAligned(indicator: Locator, target: Locator) {
  const [a, b] = [(await indicator.boundingBox())!, (await target.boundingBox())!];
  expect(Math.abs(a.x - b.x)).toBeLessThan(0.5);
  expect(Math.abs(a.width - b.width)).toBeLessThan(0.5);
}

test("펼친 영역 가장자리에 붙은 버튼의 포커스 링이 옆에서 잘리지 않는다", async ({ page }) => {
  const trigger = page.getByRole("button", { name: "동적 콘텐츠" });
  await open(page, "collapsible--functional-demo", trigger);
  await trigger.click();
  const content = await contentOf(page, trigger);
  const button = page.getByRole("button", { name: "콘텐츠 추가" });
  await expect(content).toHaveCSS("opacity", "1");
  await expect
    .poll(() => content.evaluate((el) => Number.parseFloat(getComputedStyle(el).height) === Number.parseFloat(el.style.getPropertyValue("--dds-collapsible-content-height"))))
    .toBe(true);

  const box = (await button.boundingBox())!;
  const edges = [box.x - 4, box.x + box.width].map((x) => ({ x, y: box.y + 4, width: 4, height: box.height - 8 }));
  const before = await Promise.all(edges.map((clip) => page.screenshot({ clip })));
  await page.keyboard.press("Tab");
  await expect(button).toBeFocused();
  for (const [index, clip] of edges.entries()) {
    expect((await page.screenshot({ clip })).equals(before[index]!), index === 0 ? "왼쪽 링" : "오른쪽 링").toBe(false);
  }
});

test("공백 없는 긴 글이 머리글 밖으로 넘치거나 본문에서 잘리지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const accordion = page.getByRole("button", { name: /관리된 프로필/ });
  await open(page, "accordion--controlled-values", accordion);
  const body = await contentOf(page, accordion);
  await accordion.locator(".dds-accordion__description").evaluate((el, text) => { el.textContent = text; }, LONG_TEXT);
  await body.locator(".dds-accordion__body").evaluate((el, text) => { el.textContent = text; }, LONG_TEXT);
  const overflow = (el: Element) => el.scrollWidth - el.clientWidth;
  // 스토리의 바깥이 grid라, 안 끊기는 글은 상자 안에서 넘치는 대신 상자를 화면 밖까지 넓히기도 한다.
  const root = page.locator("html");
  expect(await accordion.evaluate(overflow)).toBe(0);
  expect(await body.evaluate(overflow)).toBe(0);
  expect(await root.evaluate(overflow)).toBe(0);

  const collapsible = page.getByRole("button", { name: "동적 콘텐츠" });
  await open(page, "collapsible--functional-demo", collapsible);
  await collapsible.click();
  const content = await contentOf(page, collapsible);
  await content.locator("span").first().evaluate((el, text) => { el.textContent = text; }, LONG_TEXT);
  expect(await content.evaluate(overflow)).toBe(0);
  expect(await root.evaluate(overflow)).toBe(0);
});

test("본문의 표는 단어를 쪼개는 대신 가로로 스크롤하고, 넓은 표를 펼쳐도 페이지가 늘어나지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 });
  const overflow = (el: Element) => el.scrollWidth - el.clientWidth;
  const lines = (el: Element) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getClientRects().length;
  };
  const collapsible = page.getByRole("button", { name: "주문 표" });
  await open(page, "collapsible--wide-content-demo", collapsible);
  for (const trigger of [collapsible, page.getByRole("button", { name: "주문 내역" })]) {
    await trigger.click();
    const content = await contentOf(page, trigger);
    await expect(content).toHaveCSS("opacity", "1");
    expect(await content.locator(".dds-table__wrapper").evaluate(overflow)).toBeGreaterThan(0);
    expect(await content.getByRole("cell", { name: "12,480,000" }).evaluate(lines)).toBe(1);
    expect(await page.locator("html").evaluate(overflow)).toBe(0);
  }
});

test("중첩한 Accordion은 펼침 표시·크기·화살표 이동이 바깥과 섞이지 않는다", async ({ page }) => {
  const outer = page.getByRole("button", { name: "바깥 첫째" });
  const outerLast = page.getByRole("button", { name: /바깥 둘째/ });
  const inner = page.getByRole("button", { name: /안쪽 첫째/ });
  const innerLast = page.getByRole("button", { name: /안쪽 둘째/ });
  await open(page, "accordion--nested-demo", outer);
  await outer.click();
  await expect(inner).toHaveAttribute("aria-expanded", "false");
  await expect(outer.locator(".dds-accordion__suffix-icon")).toHaveCSS("transform", "matrix(-1, 0, 0, -1, 0, 0)");
  await expect(inner.locator(".dds-accordion__suffix-icon")).toHaveCSS("transform", "none");
  await expect(inner.locator(".dds-accordion__title")).toHaveCSS("font-size", "14px");
  await expect(inner).toHaveCSS("padding-top", "12px");
  // 바깥 첫째에는 Prefix가 없다 — 안쪽 항목의 Prefix 때문에 본문이 더 들어가면 안 된다.
  await expect((await contentOf(page, outer)).locator("> .dds-accordion__body")).toHaveCSS("padding-left", "16px");

  await outer.focus();
  await page.keyboard.press("ArrowDown");
  await expect(outerLast).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(innerLast).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(inner).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("button", { name: "본문 동작" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(outer).toBeFocused();
});

for (const [story, selector, property, duration] of [
  ["accordion--functional-demo", ".dds-accordion__trigger", "background-color", "0.15s"],
  // 문구 트리거는 누르면 살짝 줄어든다.
  ["collapsible--functional-demo", ".dds-collapsible__trigger:not(.dds-button)", "background-color, scale", "0.15s, 0.15s"],
] as const) {
  test(`${selector} 배경이 다른 조작 표면처럼 150ms로 바뀐다`, async ({ page }) => {
    const trigger = page.locator(selector).first();
    await open(page, story, trigger);
    await expect(trigger).toHaveCSS("transition-property", property);
    await expect(trigger).toHaveCSS("transition-duration", duration);
  });
}

test("축소된 채 옮긴 선택 표시가 원래 크기로 돌아와도 항목과 맞는다", async ({ page }) => {
  // Dialog·Popover가 확대되며 열리는 동안 자리를 재는 상황이다. 한 프레임을 붙잡아 두려고 배율을 직접 건다.
  const scale = (value: string) => page.locator("body").evaluate((el, next) => { el.style.transform = next; }, value);

  const tabs = page.getByTestId("motion-tabs");
  await open(page, "tabs--motion-demo", tabs);
  await scale("scale(0.96)");
  await tabs.getByRole("tab").first().focus();
  await page.keyboard.press("End");
  await scale("");
  await expectAligned(tabs.locator(".dds-tabs__indicator"), tabs.getByRole("tab", { selected: true }));

  const group = page.locator(".dds-radio-group--variant_segmented").first();
  await open(page, "radiogroup--motion-demo", group);
  await scale("scale(0.96)");
  await group.getByRole("radio").last().focus();
  await page.keyboard.press("Space");
  await scale("");
  await expectAligned(group.locator(".dds-radio-group__indicator"), group.locator(".dds-radio").last());
});
