import { expect, test, type Locator, type Page } from "@playwright/test";

/** 스토리의 항목은 거의 꾸미지 않았다. 앱처럼 레이어 밖에서 꾸민 항목으로 끌어 본다. */
const open = async (page: Page, story: string, css: string) => {
  await page.goto(`/iframe.html?id=sortable--${story}&viewMode=story`);
  await expect(page.locator("#storybook-root [data-dds-sortable-item]").first()).toBeVisible();
  if (css) await page.addStyleTag({ content: css });
};
const item = (page: Page) => page.locator("#storybook-root [data-dds-sortable-item]").first();
const lift = async (page: Page, target: Locator, dx: number, dy: number) => {
  const box = (await target.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 4 });
};
const handle = (page: Page) => item(page).locator("[data-dds-sortable-handle]");
const look = (page: Page) =>
  item(page).evaluate((node) => {
    const { backgroundColor, borderRadius, boxShadow, outlineStyle, outlineColor } = getComputedStyle(node);
    return { face: backgroundColor, radius: borderRadius, shadow: boxShadow, edge: `${outlineStyle} ${outlineColor}` };
  });
/** 다음 0.6초 동안 화면에 그려진 자리. */
const trace = (target: Locator, axis: "x" | "y") =>
  target.evaluate(
    (node, side) =>
      new Promise<number[]>((resolve) => {
        const seen: number[] = [];
        const start = performance.now();
        const read = () => {
          seen.push(node.getBoundingClientRect()[side]);
          if (performance.now() - start < 600) requestAnimationFrame(read);
          else resolve(seen);
        };
        requestAnimationFrame(() => requestAnimationFrame(read));
      }),
    axis,
  );

test("앱이 항목에 전환을 줘도 손에 붙어 다니고, 놓은 뒤 제자리로 바로 간다", async ({ page }) => {
  await open(page, "functional-demo", "#storybook-root [data-dds-sortable-item] { transition: all .4s; }");
  const from = (await item(page).boundingBox())!.y;
  await lift(page, handle(page), 0, 60);
  const seen = await trace(item(page), "y");
  expect(Math.max(...seen.map((y) => Math.abs(y - from - 60)))).toBeLessThan(1);
  await page.mouse.up();
  // 옮긴 뒤 첫 항목이 된 이웃은 이미 그 자리에 와 있었다. 놓는 순간 튀지 않는다.
  const neighbor = await trace(item(page), "y");
  expect(Math.max(...neighbor.map((y) => Math.abs(y - from)))).toBeLessThan(1);
  await expect(page.locator("[data-settling], [data-sorting], [data-dragging]")).toHaveCount(0);
});

test("보드의 카드도 앱의 전환에 출렁이지 않는다", async ({ page }) => {
  await open(page, "board", "#storybook-root [data-dds-sortable-item] { transition: translate .15s, transform .15s, box-shadow .15s; }");
  const from = (await item(page).boundingBox())!.x;
  await lift(page, item(page), 150, 30);
  const seen = await trace(item(page), "x");
  expect(Math.max(...seen.map((x) => Math.abs(x - from - 150)))).toBeLessThan(1);
  await page.keyboard.press("Escape");
  await page.mouse.up();
});

test("앱이 칠한 면과 모서리는 지키고 그림자는 뜬 것으로 바꾼다. 비치는 면은 채운다", async ({ page }) => {
  const own = "background: rgb(250, 240, 220); box-shadow: 0 1px 2px rgb(255, 0, 0); border-radius: 14px;";
  await open(page, "functional-demo", `#storybook-root [data-dds-sortable-item] { ${own} border: 1px solid rgb(200, 180, 120); }`);
  const rest = await look(page);
  await lift(page, handle(page), 0, 20);
  const card = await look(page);
  expect(card).toMatchObject({ face: "rgb(250, 240, 220)", radius: "14px", edge: "solid rgba(0, 0, 0, 0)" });
  expect(card.shadow).not.toBe(rest.shadow);
  await page.mouse.up();
  await expect.poll(() => look(page)).toEqual(rest);

  await page.addStyleTag({ content: "#storybook-root [data-dds-sortable-item] { background: rgb(0 128 128 / .1) !important; border: 0 !important; }" });
  await lift(page, handle(page), 0, 20);
  const bare = await look(page);
  expect(bare.face).toMatch(/^rgb\(/);
  expect(bare.edge).not.toContain("rgba(0, 0, 0, 0)");
  await page.mouse.up();
});

test("항목을 꽉 채운 카드의 모서리를 따른다", async ({ page }) => {
  await open(page, "functional-demo", "#storybook-root [data-dds-sortable-item] { padding: 0 !important; border: 0 !important; }");
  await item(page).evaluate((node) => {
    const card = document.createElement("div");
    card.style.cssText = "flex: 1; display: flex; border-radius: 20px; background: #fff";
    card.append(...node.childNodes);
    node.append(card);
  });
  await lift(page, handle(page), 0, 20);
  expect((await look(page)).radius).toBe("20px");
  // React가 치울 요소를 되돌린다.
  await item(page).evaluate((node) => node.replaceChildren(...node.firstElementChild!.childNodes));
  await page.mouse.up();
});

test("칸에 isolation이나 backdrop-filter가 있어도 카드가 옆 칸 위로 지나간다", async ({ page }) => {
  await open(
    page,
    "board",
    `#storybook-root :has(> [data-dds-sortable]) { isolation: isolate; backdrop-filter: blur(2px); position: relative; }
     [data-flying] { pointer-events: auto !important; }`,
  );
  const box = (await item(page).boundingBox())!;
  await lift(page, item(page), 160, 40);
  const isOnTop = () =>
    item(page).evaluate((node) => {
      const now = node.getBoundingClientRect();
      return node.contains(document.elementFromPoint(now.right - 6, now.top + 6));
    });
  await expect.poll(isOnTop).toBe(true);
  // 맨 위 층으로 올려도 크기와 안쪽 여백은 그대로다.
  expect((await item(page).boundingBox())!.height).toBeCloseTo(box.height, 0);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(page.locator("#storybook-root :is([popover], [data-flying])")).toHaveCount(0);
});

test("고대비 모드에서도 끄는 줄에 경계가 있다", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "functional-demo", "");
  await lift(page, handle(page), 0, 20);
  expect((await look(page)).edge).toBe("solid rgb(0, 0, 0)");
  await page.mouse.up();
});

test("마우스로 끌 때는 초점 링이 없고, 이어서 키를 누르면 보인다", async ({ page }) => {
  const ring = (target: Locator) => target.evaluate((node) => node.matches(":focus-visible"));
  await page.goto("/iframe.html?id=datatable-columns--resize&viewMode=story");
  const edge = page.locator("#storybook-root").getByRole("separator").first();
  await lift(page, edge, 30, 0);
  expect(await ring(edge)).toBe(false);
  await page.mouse.up();
  await expect(edge).toBeFocused();
  expect(await ring(edge)).toBe(false);
  await page.keyboard.press("ArrowRight");
  expect(await ring(edge)).toBe(true);

  await page.goto("/iframe.html?id=chart-range--functional-demo&viewMode=story");
  const canvas = page.locator(".dds-chart__canvas").first();
  await lift(page, canvas, 80, 0);
  await expect(canvas).toBeFocused();
  const plot = page.locator(".dds-chart__plot").first();
  await expect(plot).toHaveCSS("outline-style", "none");
  await page.mouse.up();
  await expect(plot).toHaveCSS("outline-style", "none");
  await page.keyboard.press("ArrowRight");
  await expect(plot).toHaveCSS("outline-style", "solid");

  await page.goto("/iframe.html?id=calendar--functional-demo&viewMode=story");
  const day = (date: string) => page.getByRole("application").nth(1).locator(`[data-date="${date}"]:not([data-outside])`);
  await day("2026-09-15").hover();
  await page.mouse.down();
  await day("2026-09-18").hover();
  await expect(day("2026-09-18")).toBeFocused();
  expect(await ring(day("2026-09-18"))).toBe(false);
  await page.mouse.up();
  await page.keyboard.press("ArrowRight");
  await expect(day("2026-09-19")).toBeFocused();
  expect(await ring(day("2026-09-19"))).toBe(true);
});

test("끄는 동안에는 지나가는 글자가 선택되지 않고, 놓으면 다시 선택된다", async ({ page }) => {
  // Chromium은 막지 않아도 선택하지 않는다. Safari가 선택을 시작하려고 보내는 이벤트를 흉내 낸다.
  const canSelect = () => page.evaluate(() => document.body.dispatchEvent(new Event("selectstart", { bubbles: true, cancelable: true })));
  const check = async (target: Locator, dx: number, dy: number) => {
    await lift(page, target, dx, dy);
    expect(await canSelect()).toBe(false);
    await page.mouse.up();
    expect(await canSelect()).toBe(true);
  };
  await open(page, "board", "");
  await check(item(page), 150, 30);
  await page.goto("/iframe.html?id=datatable-columns--resize&viewMode=story");
  await check(page.locator("#storybook-root").getByRole("separator").first(), 30, 40);
  await page.goto("/iframe.html?id=sheet--drag-demo&viewMode=story");
  await page.locator("#storybook-root button").first().click();
  await check(page.locator(".dds-sheet__handle"), 0, 10);
});
