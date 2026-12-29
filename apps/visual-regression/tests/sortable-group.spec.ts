import { expect, test, type Page } from "@playwright/test";

/** 끌기는 레이아웃과 포인터가 있어야 해서 jsdom이 못 본다. */
const open = async (page: Page, globals = "") => {
  await page.goto(`/iframe.html?id=sortable--board&viewMode=story${globals}`);
  await expect(column(page, "할 일")).toBeVisible();
};
const column = (page: Page, name: string) => page.getByRole("list", { name });
const names = (page: Page, list: string) => column(page, list).getByRole("link").allTextContents();
const card = (page: Page, name: string) => page.getByRole("listitem").filter({ has: page.getByRole("link", { name, exact: true }) });
const handle = (page: Page, name: string) => page.getByRole("button", { name: `${name} 순서 변경`, exact: true });
const log = (page: Page) => page.getByTestId("log");
const at = async (page: Page, name: string, dx = 0.5, dy = 0.5) => {
  const box = (await card(page, name).boundingBox())!;
  return { x: box.x + box.width * dx, y: box.y + box.height * dy };
};
const clean = async (page: Page) => {
  await expect(page.locator("[data-dragging], [data-flying], [data-sorting], [data-over], .dds-sortable__slot")).toHaveCount(0);
  expect(await page.locator("[data-dds-sortable-item]").evaluateAll((list) => list.map((item) => (item as HTMLElement).style.getPropertyValue("--_x")).join(""))).toBe("");
};

test("마우스로 카드의 글자를 잡아 다른 목록에 놓는다. 놓을 자리가 보이고 링크는 눌리지 않는다", async ({ page }) => {
  await open(page);
  const link = (await page.getByRole("link", { name: "약관 바뀐 곳 표시" }).boundingBox())!;
  const from = { x: link.x + 20, y: link.y + link.height / 2 };
  const box = (await card(page, "약관 바뀐 곳 표시").boundingBox())!;
  const to = await at(page, "결제 오류 안내");
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y + 30, { steps: 8 });
  const flying = page.locator("[data-flying]");
  await expect(flying).toHaveCount(1);
  // 카드는 잡은 자리를 지키며 포인터를 따라온다.
  await expect(async () => {
    const now = (await flying.boundingBox())!;
    expect(Math.abs(now.x - (to.x - (from.x - box.x)))).toBeLessThan(1);
    expect(Math.abs(now.y - (to.y + 30 - (from.y - box.y)))).toBeLessThan(1);
    expect(Math.abs(now.width - box.width)).toBeLessThan(1);
  }).toPass({ timeout: 2000 });
  await expect(column(page, "진행 중").locator(".dds-sortable__slot")).toHaveCount(1);
  await expect(column(page, "진행 중")).toHaveAttribute("data-over", "");
  await expect(log(page)).toHaveText("");
  await page.mouse.up();
  await expect(log(page)).toHaveText("todo1→doing1");
  expect(await names(page, "진행 중")).toEqual(["결제 오류 안내", "약관 바뀐 곳 표시", "영수증 메일"]);
  await expect(page.getByTestId("opened")).toHaveText("0");
  await expect(page.getByRole("status")).toHaveText("약관 바뀐 곳 표시, 진행 중 3개 중 2번째로 옮겼습니다.");
  await clean(page);
  // 다음 누르기는 막지 않는다.
  await page.getByRole("link", { name: "약관 바뀐 곳 표시" }).click();
  await expect(page.getByTestId("opened")).toHaveText("1");
});

test("같은 목록 안에서도 카드를 잡아 옮기고, 빈 목록에도 놓는다", async ({ page }) => {
  await open(page);
  let from = await at(page, "로그인 화면 문구", 0.6);
  let to = await at(page, "비밀번호 규칙", 0.6);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y + 8, { steps: 8 });
  await page.mouse.up();
  await expect(log(page)).toHaveText("todo0→todo2");
  await clean(page);

  from = await at(page, "첫 화면 속도", 0.6);
  to = await at(page, "결제 오류 안내", 0.6);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y - 40, { steps: 8 });
  await page.mouse.up();
  await expect(log(page)).toHaveText("todo0→todo2 done0→doing0");
  await expect(column(page, "끝남").getByRole("listitem")).toHaveCount(0);

  from = await at(page, "영수증 메일", 0.6);
  const empty = (await column(page, "끝남").boundingBox())!;
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(empty.x + 60, empty.y + 60, { steps: 8 });
  await page.mouse.up();
  expect(await names(page, "끝남")).toEqual(["영수증 메일"]);
  await clean(page);
});

test("Escape면 제자리로 돌아가고, 막힌 목록에는 놓이지 않는다", async ({ page }) => {
  await open(page);
  const from = await at(page, "비밀번호 규칙", 0.6);
  const to = await at(page, "영수증 메일", 0.6);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await expect(page.locator("[data-flying]")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await clean(page);
  await page.mouse.up();
  await expect(log(page)).toHaveText("");
  expect(await names(page, "할 일")).toEqual(["로그인 화면 문구", "약관 바뀐 곳 표시", "비밀번호 규칙"]);

  await page.setViewportSize({ width: 1200, height: 700 });
  const again = await at(page, "첫 화면 속도", 0.6);
  const hold = (await column(page, "보류").boundingBox())!;
  await page.mouse.move(again.x, again.y);
  await page.mouse.down();
  await page.mouse.move(hold.x + 100, hold.y + 40, { steps: 8 });
  await expect(column(page, "보류").locator(".dds-sortable__slot")).toHaveCount(0);
  await page.mouse.up();
  await expect(log(page)).toHaveText("");
});

test("메뉴로 옮기면 포커스가 옮겨진 카드에 남는다", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "로그인 화면 문구 메뉴" }).click();
  await page.getByRole("menuitem", { name: "‘끝남’ 목록으로 이동" }).click();
  expect(await names(page, "끝남")).toEqual(["첫 화면 속도", "로그인 화면 문구"]);
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(card(page, "로그인 화면 문구").locator(":focus")).toHaveCount(1);
  await handle(page, "로그인 화면 문구").press("ArrowLeft");
  await expect(handle(page, "로그인 화면 문구")).toBeFocused();
  expect(await names(page, "진행 중")).toEqual(["결제 오류 안내", "로그인 화면 문구", "영수증 메일"]);
});

test("폭이 좁으면 끝으로 끌 때 옆 칸으로 저절로 넘어간다", async ({ page }) => {
  await page.setViewportSize({ width: 420, height: 700 });
  await open(page);
  const board = page.getByTestId("board");
  const from = await at(page, "로그인 화면 문구", 0.6);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(385, from.y, { steps: 6 });
  await expect.poll(() => board.evaluate((el) => el.scrollLeft)).toBeGreaterThan(250);
  await page.mouse.up();
  await expect(log(page)).not.toHaveText("");
  await expect(card(page, "로그인 화면 문구")).toBeVisible();
  expect(await names(page, "할 일")).not.toContain("로그인 화면 문구");
  expect(await board.evaluate((el) => el.style.scrollSnapType)).toBe("x mandatory");
});

test("움직임을 줄이면 새 자리로 곧바로 간다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await handle(page, "로그인 화면 문구").press("ArrowRight");
  expect(await page.locator("[data-dds-sortable-item]").evaluateAll((list) => list.flatMap((item) => item.getAnimations()).length)).toBe(0);
  expect(await names(page, "진행 중")).toEqual(["로그인 화면 문구", "결제 오류 안내", "영수증 메일"]);
});

test.describe("손가락", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "CDP로 손가락을 보낸다");
  test("카드가 아니라 손잡이로만 끈다", async ({ browser }) => {
    const context = await browser.newContext({ hasTouch: true, viewport: { width: 900, height: 700 } });
    const page = await context.newPage();
    await open(page);
    const client = await context.newCDPSession(page);
    const swipe = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
      await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
      for (let step = 1; step <= 6; step++) {
        await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from.x + ((to.x - from.x) * step) / 6, y: from.y + ((to.y - from.y) * step) / 6 }] });
      }
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    const to = await at(page, "영수증 메일", 0.6);
    await swipe(await at(page, "로그인 화면 문구", 0.6), to);
    await expect(log(page)).toHaveText("");
    const grip = (await handle(page, "로그인 화면 문구").boundingBox())!;
    const target = await at(page, "영수증 메일", 0.1);
    await swipe({ x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 }, { x: target.x, y: target.y + 10 });
    await expect(log(page)).toHaveText("todo0→doing2");
    await clean(page);
    await context.close();
  });
});
