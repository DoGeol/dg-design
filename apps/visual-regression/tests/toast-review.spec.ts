import { expect, test, type Page } from "@playwright/test";

const DEMO = "/iframe.html?id=toast--functional-demo&viewMode=story";
const ACTION = "/iframe.html?id=toast--action-demo&viewMode=story";
const MATRIX = "/iframe.html?id=toast--state-matrix&viewMode=story";

const toasts = (page: Page) => page.locator(".dds-toast__viewport .dds-toast");

/** 퇴장을 늘려 라운드트립 지연이 "퇴장 중" 판정을 흔들지 않게 한다. */
const slowExit = (page: Page) => page.addStyleTag({ content: ":root { --dds-duration-fast: 2s !important; }" });

test("action을 더블클릭해도 한 번만 실행된다", async ({ page }) => {
  await page.goto(ACTION);
  await page.getByRole("button", { name: "보관하기" }).click();
  await slowExit(page);
  await page.getByRole("button", { name: "되돌리기" }).dblclick();
  await expect(page.getByText("되돌린 횟수 1")).toBeVisible();
});

test("키보드 포커스가 든 토스트는 밀려나지 않고, 닫으면 포커스가 남은 토스트와 원래 요소로 간다", async ({ page }) => {
  await page.goto(ACTION);
  const trigger = page.getByRole("button", { name: "보관하기" });
  await trigger.click();
  await expect(toasts(page)).toHaveCount(1);
  const last = page.getByRole("button", { name: "긴 경고 띄우기" });
  await last.focus();
  await page.keyboard.press("Tab");
  const undo = toasts(page).first().getByRole("button", { name: "되돌리기" });
  await expect(undo).toBeFocused();

  // 포커스를 옮기지 않고 부른다 — 비동기 결과가 이어서 도착한 상황.
  for (let i = 0; i < 3; i += 1) await trigger.evaluate((button: HTMLElement) => button.click());
  await expect(page.getByText("문서 2을 보관했습니다")).toHaveCount(0);
  await expect(undo).toBeFocused();
  await expect(toasts(page)).toHaveCount(3);

  await page.keyboard.press("Enter");
  await expect(page.getByText("되돌린 횟수 1")).toBeVisible();
  for (const left of [2, 1]) {
    await expect(toasts(page)).toHaveCount(left);
    await expect(toasts(page).first().getByRole("button", { name: "닫기" })).toBeFocused();
    await page.keyboard.press("Enter");
  }
  await expect(toasts(page)).toHaveCount(0);
  await expect(last).toBeFocused();
});

test("마우스로 닫으면 포커스를 옮기지 않는다", async ({ page }) => {
  await page.goto(ACTION);
  const trigger = page.getByRole("button", { name: "보관하기" });
  await trigger.click();
  await trigger.click();
  // 남은 토스트로 가면 자동 닫힘이 멈추고, 트리거로 가면 그 요소의 툴팁·스크롤이 일어난다.
  await toasts(page).nth(1).getByRole("button", { name: "닫기" }).click();
  await expect(toasts(page)).toHaveCount(1);
  await expect(page.locator(":focus")).toHaveCount(0);
});

test("키보드로 action을 누르면 action이 옮긴 스크롤이 남는다", async ({ page }) => {
  await page.goto(ACTION);
  const trigger = page.getByRole("button", { name: "보관하기" });
  await trigger.click();
  await page.addStyleTag({ content: "body { min-height: 5000px }" });
  const undo = toasts(page).getByRole("button", { name: "되돌리기" });
  await undo.evaluate((button) => button.addEventListener("click", () => window.scrollTo(0, 2000)));
  await page.getByRole("button", { name: "긴 경고 띄우기" }).focus();
  await page.keyboard.press("Tab");
  await expect(undo).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(toasts(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "긴 경고 띄우기" })).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(2000);
});

test("Enter를 누르고 있어도 토스트 하나만 닫히고 돌아간 버튼은 눌리지 않는다", async ({ page }) => {
  await page.goto(ACTION);
  const last = page.getByRole("button", { name: "긴 경고 띄우기" });
  const open = page.locator('.dds-toast__viewport [data-state="open"]');
  await last.click();
  await last.click();
  await expect(open).toHaveCount(2);
  await last.focus();
  await page.keyboard.press("Tab");
  for (const left of [1, 0]) {
    // 떼지 않고 다시 부른 down은 event.repeat이 켜진 keydown이다.
    for (let i = 0; i < 4; i += 1) await page.keyboard.down("Enter");
    await page.keyboard.up("Enter");
    expect(await open.count()).toBe(left);
  }
  await expect(last).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(open).toHaveCount(1);
});

test.describe("터치", () => {
  test.use({ hasTouch: true });

  test("한 번 두드린 토스트도 자동으로 닫힌다", async ({ page }) => {
    await page.goto(DEMO);
    // 마우스가 페이지에 한 번이라도 들어오면 브라우저가 leave를 보내 줘 문제가 가려진다 — 전부 탭으로.
    await page.getByRole("button", { name: "brand 토스트" }).tap();
    await page.locator(".dds-toast__title").tap();
    await expect(toasts(page)).toHaveCount(1);
    await expect(toasts(page)).toHaveCount(0, { timeout: 9_000 });
  });
});

test("안전 영역이 여백보다 크면 토스트가 그 위에 선다", async ({ page }) => {
  await page.goto(DEMO);
  await page.getByRole("button", { name: "brand 토스트" }).click();
  const viewport = page.locator(".dds-toast__viewport");
  await expect(viewport).toHaveCSS("bottom", "16px");

  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { bottom: 34, right: 47 } });
  await expect(viewport).toHaveCSS("bottom", "34px");
  await expect(viewport).toHaveCSS("right", "47px");
});

test("다크에서 action에 넣은 맨 링크가 토스트 글자색을 따른다", async ({ page }) => {
  await page.goto(`${MATRIX}&globals=theme:dark`);
  const link = page.getByRole("link", { name: "실행 취소" });
  await expect(link).toBeVisible();
  const [color, inherited] = await link.evaluate((element) => [
    getComputedStyle(element).color,
    getComputedStyle(element.closest(".dds-toast")!).color,
  ]);
  expect(color).toBe(inherited);
});

test("상태 아이콘이 첫 줄에 서고 긴 글·action·닫기 버튼과 겹치지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(`${ACTION}&globals=density:mobile`);
  await page.getByRole("button", { name: "긴 경고 띄우기" }).click();
  const toast = toasts(page);
  await expect(toast.locator(".dds-toast__icon svg")).toBeVisible();

  const box = await toast.evaluate((element) => {
    const rect = (selector: string) => element.querySelector(selector)!.getBoundingClientRect();
    const [icon, title, action, close] = [".dds-icon", ".dds-toast__title", ".dds-toast__action", ".dds-toast__close"].map(rect);
    const line = parseFloat(getComputedStyle(element.querySelector(".dds-toast__title")!).lineHeight);
    return {
      iconOffset: (icon!.top + icon!.bottom) / 2 - (title!.top + line / 2),
      iconGap: title!.left - icon!.right,
      closeGap: close!.left - title!.right,
      actionAligned: action!.left - title!.left,
      overflow: element.scrollWidth - element.clientWidth,
    };
  });
  expect(Math.abs(box.iconOffset)).toBeLessThanOrEqual(1);
  expect(box.iconGap).toBeGreaterThan(0);
  expect(box.closeGap).toBeGreaterThan(0);
  expect(box.actionAligned).toBe(0);
  expect(box.overflow).toBe(0);
});

test("재배치 도중 토스트가 또 와도 기존 토스트는 보이던 자리에서 이어진다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(ACTION);
  await page.getByRole("button", { name: "보관하기" }).click();
  await expect(toasts(page)).toHaveCount(1);

  // 시계를 멈춰 둔 되감기 한가운데서 재야 프레임 속도와 무관하다.
  const { before, after, settled, restarted } = await page.evaluate(async () => {
    const add = Array.from(document.querySelectorAll("button")).find((b) => b.textContent === "보관하기")!;
    const first = document.querySelector<HTMLElement>(".dds-toast__viewport .dds-toast")!;
    const flips = () => first.getAnimations().filter((a) => !(a instanceof CSSAnimation));
    const top = () => first.getBoundingClientRect().top;
    const nextCommit = (count: number) =>
      new Promise<void>((resolve) => {
        const check = () =>
          document.querySelectorAll(".dds-toast__viewport .dds-toast").length === count
            ? resolve()
            : requestAnimationFrame(check);
        check();
      });
    const freeze = (time: number) => {
      const flip = flips().at(-1)!;
      flip.pause();
      flip.currentTime = time;
    };

    add.click();
    await nextCommit(2);
    freeze(50);
    const before = top();
    add.click();
    await nextCommit(3);
    freeze(0);
    const after = top();

    flips().forEach((a) => a.finish());
    const settled = top();
    // 배치가 그대로인 변경(닫힘 표시)에서는 되감을 것이 없다.
    document.querySelectorAll<HTMLElement>(".dds-toast__viewport .dds-toast__close")[2]!.click();
    await new Promise<void>((resolve) => {
      const check = () =>
        document.querySelector('.dds-toast__viewport [data-state="closed"]') ? resolve() : requestAnimationFrame(check);
      check();
    });
    return { before, after, settled, restarted: top() };
  });
  expect(Math.abs(after - before)).toBeLessThanOrEqual(1);
  expect(Math.abs(restarted - settled)).toBeLessThanOrEqual(1);
});
