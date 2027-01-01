import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page, width = 480) => {
  await page.setViewportSize({ width, height: 640 });
  await page.goto("/iframe.html?id=chat--conversation&viewMode=story");
  await expect(page.getByRole("log")).toBeVisible();
};
const log = (page: Page) => page.getByRole("log");
const rest = (page: Page) => log(page).evaluate((el) => Math.round(el.scrollHeight - el.scrollTop - el.clientHeight));
const top = (page: Page) => log(page).evaluate((el) => el.scrollTop);
/** 그 글이 화면에서 있는 자리. */
const placeOf = (page: Page, id: number) => page.locator(`[data-id="${id}"]`).evaluate((el) => el.getBoundingClientRect().top);
const wheel = async (page: Page, by: number) => {
  const box = (await log(page).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const before = await top(page);
  await page.mouse.wheel(0, by);
  await expect.poll(() => top(page)).not.toBe(before);
  // 부드럽게 굴러가는 동안 재지 않는다.
  let last = Number.NaN;
  await expect.poll(async () => { const now = await top(page); const still = now === last; last = now; return still; }, { intervals: [80] }).toBe(true);
};
const jump = (page: Page) => page.getByRole("button", { name: /맨 아래로|새 메시지/ });

test.describe("Chat", () => {
  test("맨 아래에서 시작하고, 새 글과 받아 적는 답을 따라간다", async ({ page }) => {
    await open(page);
    expect(await rest(page)).toBeLessThanOrEqual(1);
    await expect(jump(page)).toBeHidden();
    await page.getByRole("button", { name: "글 받기" }).click();
    await expect(page.getByText("새로 온 글입니다.")).toBeInViewport();
    await expect.poll(() => rest(page)).toBeLessThanOrEqual(1);
    await page.getByRole("button", { name: "받아 적기" }).click();
    for (let i = 0; i < 6; i += 1) {
      await page.waitForTimeout(60);
      expect(await rest(page)).toBeLessThanOrEqual(1);
    }
  });

  test("받아 적는 동안 조금만 올려도 놓아주고, 읽던 자리가 그대로다", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "받아 적기" }).click();
    await wheel(page, -25);
    const at = await placeOf(page, 128);
    const before = await rest(page);
    await expect.poll(() => rest(page)).toBeGreaterThan(before + 40);
    expect(Math.abs((await placeOf(page, 128)) - at)).toBeLessThan(1);
    await expect(jump(page)).toBeVisible();
  });

  test("위를 읽는 중이면 새 글이 와도 그대로 두고 건수를 센다. 버튼을 누르면 내려가고 사라진다", async ({ page }) => {
    await open(page);
    await wheel(page, -600);
    await expect(jump(page)).toHaveText("맨 아래로");
    const at = await top(page);
    for (let i = 0; i < 3; i += 1) await page.getByRole("button", { name: "글 받기" }).click();
    await expect(jump(page)).toHaveText("새 메시지 3");
    expect(await top(page)).toBe(at);
    await jump(page).click();
    await expect.poll(() => rest(page)).toBeLessThanOrEqual(1);
    await expect(jump(page)).toBeHidden();
    await wheel(page, -600);
    await expect(jump(page)).toHaveText("맨 아래로");
  });

  test("위를 읽는 중이어도 내가 보내면 맨 아래로 간다. 버튼을 눌러도 입력의 포커스는 남는다", async ({ page }) => {
    await open(page);
    await page.getByRole("textbox").fill("네, 확인했습니다");
    await wheel(page, -600);
    await jump(page).click();
    await expect(page.getByRole("textbox")).toBeFocused();
    await expect.poll(() => rest(page)).toBeLessThanOrEqual(1);
    await wheel(page, -600);
    await page.getByRole("button", { name: "보내기", exact: true }).click();
    await expect(page.getByText("네, 확인했습니다")).toBeInViewport();
    await expect.poll(() => rest(page)).toBeLessThanOrEqual(1);
  });

  test("위에 지난 글을 더해도 읽던 자리가 그대로고, 맨 위에 가까우면 스스로 부른다", async ({ page }) => {
    await open(page);
    await wheel(page, -700);
    const visible = await log(page).evaluate((el) => {
      const line = el.getBoundingClientRect().top + 60;
      return Number([...el.querySelectorAll<HTMLElement>("[data-id]")].find((node) => node.getBoundingClientRect().top > line)!.dataset.id);
    });
    const at = await placeOf(page, visible);
    await page.getByRole("button", { name: "지난 글 더하기" }).click();
    await expect(page.locator('[data-id="95"]')).toHaveCount(1);
    expect(Math.abs((await placeOf(page, visible)) - at)).toBeLessThan(1);

    await log(page).evaluate((el) => el.scrollTo(0, 100));
    await expect.poll(() => top(page)).toBe(100);
    const first = await placeOf(page, 96);
    await expect(page.locator('[data-id="75"]')).toHaveCount(1);
    expect(Math.abs((await placeOf(page, 96)) - first)).toBeLessThan(1);
  });

  test("입력칸이 자라거나 화면이 줄어 상자가 낮아져도 맨 아래에 머문다", async ({ page }) => {
    await open(page);
    await page.getByRole("textbox").fill("가\n나\n다\n라");
    await expect.poll(() => rest(page)).toBeLessThanOrEqual(1);
    await page.setViewportSize({ width: 480, height: 380 });
    await expect.poll(() => rest(page)).toBeLessThanOrEqual(1);
  });

  test("다른 대화로 바꾸면 그 대화의 맨 아래에서 시작한다", async ({ page }) => {
    await open(page);
    await wheel(page, -600);
    await page.getByRole("button", { name: "다른 대화" }).click();
    await expect.poll(() => rest(page)).toBeLessThanOrEqual(1);
    await expect(jump(page)).toBeHidden();
  });

  test("새 말풍선만 올라오며 나타난다. 처음과 지난 글은 움직이지 않는다", async ({ page }) => {
    await page.addInitScript(() => {
      const calls: string[] = [];
      Object.assign(window, { calls });
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (...args) {
        if (this.classList.contains("dds-chat__row")) calls.push(JSON.stringify(args[0]));
        return animate.apply(this, args);
      };
    });
    const calls = () => page.evaluate(() => (window as unknown as { calls: string[] }).calls);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await open(page);
    await page.getByRole("button", { name: "지난 글 더하기" }).click();
    expect(await calls()).toEqual([]);
    await page.getByRole("button", { name: "글 받기" }).click();
    expect(await calls()).toEqual([JSON.stringify([{ opacity: 0, translate: "0 8px", offset: 0 }])]);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.getByRole("button", { name: "글 받기" }).click();
    expect((await calls())[1]).toBe(JSON.stringify([{ opacity: 0, offset: 0 }]));
  });

  test("도는 표시가 시각으로 바뀌어도 말풍선이 다시 나뉘지 않고, 숨긴 글자가 페이지를 늘리지 않는다", async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 640 });
    await page.goto("/iframe.html?id=chat--state-matrix&viewMode=story");
    await expect(page.getByRole("log").first()).toBeVisible();
    const rows = await page.locator('[data-dds-density="mobile"] .dds-chat__row').evaluateAll((all) =>
      all.map((row) => ({ bubble: row.firstElementChild!.getBoundingClientRect().width, room: row.parentElement!.getBoundingClientRect().width })),
    );
    for (const { bubble, room } of rows) expect(bubble).toBeLessThanOrEqual(room - 71.9);
    // 재전송과 삭제는 누르는 자리가 24px 이상이고 서로 겹치지 않는다.
    const targets = await page.locator(".dds-chat__failed").first().locator("button").evaluateAll((all) =>
      all.map((el) => {
        const box = el.getBoundingClientRect();
        const area = getComputedStyle(el, "::before");
        return { start: box.left + parseFloat(area.left), end: box.right - parseFloat(area.right), height: parseFloat(area.height) };
      }),
    );
    expect(targets).toHaveLength(2);
    for (const { height } of targets) expect(height).toBeGreaterThanOrEqual(24);
    expect(targets[0]!.end).toBeLessThanOrEqual(targets[1]!.start + 0.1);
    // 짧은 글은 한 줄이다.
    expect((await page.locator(".dds-chat__bubble", { hasText: "혹시 오늘 안에" }).first().boundingBox())!.height).toBeLessThan(40);
    await open(page);
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
  });
});
