import { expect, test, type Locator, type Page } from "@playwright/test";

/** 글자가 실제로 놓인 좌우 끝. */
const textEdge = (l: Locator) =>
  l.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const { left, right } = range.getBoundingClientRect();
    return { left: Math.round(left), right: Math.round(right) };
  });
const box = (l: Locator) =>
  l.evaluate((el) => {
    const { left, right } = el.getBoundingClientRect();
    return { left: Math.round(left), right: Math.round(right) };
  });

const section = (page: Page, index: number) => page.locator("#storybook-root section").nth(index);

test.beforeEach(({ page }) => page.goto("/iframe.html?id=datatable--edge-aligned&viewMode=story"));

test("flush: 첫 칸 글자는 제목과, 마지막 칸은 표의 끝과 맞는다", async ({ page }) => {
  const data = section(page, 0);
  const plain = section(page, 2);
  const left = (await textEdge(data.getByRole("heading"))).left;
  for (const target of [
    data.locator(".dds-data-table__heading-label").first(),
    data.locator("tbody .dds-data-table__cell-content").first(),
    plain.getByRole("columnheader").first(),
    plain.getByRole("cell").first(),
  ])
    expect((await textEdge(target)).left).toBe(left);
  const right = (await box(plain.getByRole("table"))).right;
  expect((await textEdge(plain.getByRole("cell").last())).right).toBe(right);
});

test("flush: 양 끝 칸의 버튼과 체크박스, 포커스 링이 잘리지 않는다", async ({ page }) => {
  const data = section(page, 0);
  const select = section(page, 1);
  const edge = await box(data.locator(".dds-data-table__wrapper"));
  const filter = data.locator("th").last().getByRole("button");
  expect((await box(filter)).right).toBeLessThanOrEqual(edge.right);
  const sort = data.locator("th").first().getByRole("button").first();
  for (const target of [sort, filter]) {
    await target.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(target).toHaveCSS("outline-style", "solid");
    await expect(target).toHaveCSS("outline-offset", "-2px");
  }
  // 체크박스 링은 상자 밖 4px까지 그린다.
  const mark = await box(select.locator("tbody .dds-checkbox__box").first());
  expect(mark.left - edge.left).toBe(4);
  expect((await textEdge(select.locator("tbody .dds-data-table__cell-content").first())).left).toBeLessThan(mark.right + 32);
});

test("hideCaption: 화면에는 없고 표의 이름으로는 남는다", async ({ page }) => {
  const table = page.getByRole("table", { name: "사용자", exact: true });
  const caption = (await table.locator("caption").boundingBox())!;
  expect(caption.width * caption.height).toBeLessThanOrEqual(1);
  // 머리글이 표의 맨 위에 온다 — 감춘 이름이 자리를 차지하지 않는다.
  const [top, head] = await Promise.all([table, table.locator("thead")].map((l) => l.evaluate((el) => el.getBoundingClientRect().top)));
  expect(head).toBe(top);
  const session = await page.context().newCDPSession(page);
  const { nodes } = (await session.send("Accessibility.getFullAXTree")) as { nodes: { role?: { value: string }; name?: { value: string } }[] };
  expect(nodes.filter(({ role }) => role?.value === "table").map(({ name }) => name?.value)).toEqual(["사용자", "고르는 사용자", "요금"]);
});
