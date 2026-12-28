import { expect, test, type Page } from "@playwright/test";

const toast = (page: Page, text: string) => page.locator(".dds-toast", { hasText: text });
const show = async (page: Page, ...names: string[]) => {
  for (const name of names) await page.getByRole("button", { name, exact: true }).click();
};
const boxOf = async (page: Page, text: string) => (await toast(page, text).boundingBox())!;
const closers = (page: Page) => page.getByRole("button", { name: "닫기" });

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/iframe.html?id=toast-stack--functional-demo&viewMode=story");
});

test("버튼 없는 셋은 겹치고 10px씩 위로 비치며, 마우스를 올리면 펴지고 나가면 접힌다", async ({ page }) => {
  await show(page, "긴 알림", "알림", "알림");
  await expect(toast(page, "알림 3")).toHaveAttribute("data-stack", "front");
  const front = await boxOf(page, "알림 3");
  for (const [text, depth] of [["알림 2", 1], ["긴 알림 1", 2]] as const) {
    const box = await boxOf(page, text);
    expect(Math.abs(front.y - box.y - depth * 10)).toBeLessThanOrEqual(1);
    expect(Math.abs(box.height - front.height)).toBeLessThanOrEqual(1);
    expect(box.width).toBeLessThan(front.width);
  }
  await expect(closers(page)).toHaveCount(1);

  await toast(page, "알림 3").hover();
  await expect(closers(page)).toHaveCount(3);
  const [first, second, third] = [await boxOf(page, "긴 알림 1"), await boxOf(page, "알림 2"), await boxOf(page, "알림 3")];
  expect(first.height).toBeGreaterThan(second.height);
  expect(Math.abs(second.y + second.height + 8 - third.y)).toBeLessThanOrEqual(1);
  // 토스트 사이의 틈을 천천히 지나도 접히지 않는다.
  for (let y = third.y + 4; y > first.y + 4; y -= 3) await page.mouse.move(third.x + 40, y);
  await page.mouse.move(third.x + 40, second.y + second.height + 4);
  await page.waitForTimeout(250);
  await expect(closers(page)).toHaveCount(3);

  await page.mouse.move(10, 400);
  await expect(closers(page)).toHaveCount(1);
});

test("버튼이 있거나 실패를 알리는 것이 하나라도 있으면 모두 펼친다", async ({ page }) => {
  for (const special of ["버튼 있는 알림", "실패"]) {
    await page.reload();
    await show(page, "알림", "알림");
    await expect(closers(page)).toHaveCount(1);
    await show(page, special);
    await expect(closers(page)).toHaveCount(3);
    await expect(page.locator(".dds-toast[data-stack]")).toHaveCount(0);
  }
});

test("Tab으로 들어가면 펴지고 모든 닫기 버튼에 닿으며, 나가면 접힌다", async ({ page, browserName }) => {
  const back = browserName === "webkit" ? "Alt+Shift+Tab" : "Shift+Tab";
  await show(page, "알림", "알림", "알림");
  await expect(closers(page)).toHaveCount(1);
  await closers(page).focus();
  await expect(closers(page)).toHaveCount(3);
  for (const text of ["알림 2", "알림 1"]) {
    await page.keyboard.press(back);
    await expect(toast(page, text).getByRole("button")).toBeFocused();
  }
  await page.keyboard.press("Enter");
  await expect(toast(page, "알림 1")).toHaveCount(0);
  await expect(toast(page, "알림 2").getByRole("button")).toBeFocused();
  await page.getByRole("button", { name: "실패" }).focus();
  await expect(closers(page)).toHaveCount(1);
});

test("펼친 동안은 아무것도 닫히지 않고, 접히면 다시 5초를 센다", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await show(page, "알림", "알림");
  await page.clock.runFor(4000);
  await toast(page, "알림 2").hover();
  await page.clock.runFor(20000);
  await expect(page.locator(".dds-toast")).toHaveCount(2);
  await page.mouse.move(10, 400);
  await page.clock.runFor(4500);
  await expect(page.locator(".dds-toast")).toHaveCount(2);
  await page.clock.runFor(1500);
  await expect(page.locator(".dds-toast")).toHaveCount(0);
});

test("앞의 것이 닫히면 뒤의 것이 그 자리로 온다", async ({ page }) => {
  await show(page, "알림", "알림");
  await expect(closers(page)).toHaveCount(1);
  const before = await boxOf(page, "알림 2");
  // 마우스를 올리지 않고 닫는다.
  await closers(page).evaluate((button) => (button as HTMLElement).click());
  await expect(toast(page, "알림 2")).toHaveCount(0);
  expect((await boxOf(page, "알림 1")).y).toBeCloseTo(before.y, 0);
  await expect(closers(page)).toHaveCount(1);
});

test.describe("손가락", () => {
  test.use({ hasTouch: true });

  test("한 번 두드리면 펴지고 바깥을 두드리면 접힌다. 뒤의 것은 밀어도 닫히지 않는다", async ({ page }) => {
    await show(page, "알림", "알림");
    const back = await boxOf(page, "알림 1");
    const swipe = (y: number) =>
      page.evaluate(([x, top]) => {
        const target = document.elementFromPoint(x!, top!)!;
        const fire = (type: string, left: number) =>
          target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: left, clientY: top, button: 0, buttons: 1 }));
        fire("pointerdown", x!);
        for (let step = 1; step <= 10; step++) fire("pointermove", x! + step * 30);
        fire("pointercancel", x! + 300);
      }, [back.x + 60, y]);
    await swipe(back.y + 4);
    await expect(page.locator(".dds-toast")).toHaveCount(2);

    await page.touchscreen.tap(back.x + 60, back.y + back.height);
    await expect(closers(page)).toHaveCount(2);
    await page.waitForTimeout(300);
    await expect(closers(page)).toHaveCount(2);
    await page.touchscreen.tap(20, 500);
    await expect(closers(page)).toHaveCount(1);
  });
});
