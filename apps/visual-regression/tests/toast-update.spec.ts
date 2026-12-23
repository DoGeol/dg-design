import { expect, test, type Locator, type Page } from "@playwright/test";

/** 진행 중 토스트를 결과로 바꾸는 흐름 중 실제 포인터·포커스·CSS가 필요한 것과, CodeBlock 복사 실패 표시. */
const UPDATE = "/iframe.html?id=toast--update-demo&viewMode=story";
const CODE = "/iframe.html?id=codeblock--functional-demo&viewMode=story";

const toasts = (page: Page) => page.locator(".dds-toast__viewport .dds-toast");
/** 포인터·포커스를 옮기지 않고 부른다 — 비동기 결과가 도착한 상황. */
const arrive = (page: Page, name: string) =>
  page.getByRole("button", { name }).evaluate((button: HTMLElement) => button.click());

async function start(page: Page): Promise<Locator> {
  await page.goto(UPDATE);
  await page.getByRole("button", { name: "올리기" }).click();
  const toast = toasts(page);
  await expect(toast.locator(".dds-spinner")).toBeVisible();
  return toast;
}

test("끄는 도중 실패로 갱신해도 계속 끌리고, 놓으면 제자리로 돌아오며, 포인터를 치우면 닫힌다", async ({ page }) => {
  const toast = await start(page);
  const box = (await toast.boundingBox())!;
  const y = box.y + 20;
  await page.mouse.move(box.x + 60, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 120, y, { steps: 4 });
  await expect(toast).toHaveAttribute("data-dragging", "");

  await arrive(page, "실패로 갱신");
  await expect(page.getByRole("alert")).toHaveText(/올리지 못했습니다/);
  await expect(toast).toHaveAttribute("data-dragging", "");
  const offset = () => toast.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).m41);
  expect(await offset()).toBe(60);
  // 처음 자리보다 왼쪽에서 놓는다 — 빠르게 끝나도 놓는 속도가 해제 방향이 되지 않는다. 반대쪽은 1/3만 따라온다.
  await page.mouse.move(box.x + 30, y, { steps: 4 });
  expect(await offset()).toBe(-10);
  await page.mouse.up();
  await expect(toast).not.toHaveAttribute("data-dragging", "");
  await expect.poll(offset).toBe(0);

  await page.mouse.move(10, 300);
  await expect(toast).toHaveCount(0, { timeout: 9_000 });
});

test("손가락으로 글을 누른 순간 실패로 갱신돼도 다음에 끌어서 닫을 수 있다", async ({ page }) => {
  const toast = await start(page);
  // Playwright의 touchscreen은 탭만 된다.
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  const title = toast.locator(".dds-toast__title");
  let box = (await title.boundingBox())!;
  await touch("touchStart", box.x + 10, box.y + 8);
  await arrive(page, "실패로 갱신");
  await expect(page.getByRole("alert")).toBeVisible();
  await touch("touchEnd");

  box = (await title.boundingBox())!;
  await touch("touchStart", box.x + 10, box.y + 8);
  for (const dx of [60, 120, 180, 240]) await touch("touchMove", box.x + 10 + dx, box.y + 8);
  await expect(toast).toHaveAttribute("data-dragging", "");
  await touch("touchEnd");
  // 자동 닫힘(5초)보다 짧게 기다려 끌어서 닫힌 것만 통과시킨다.
  await expect(toast).toHaveCount(0, { timeout: 3_000 });
});

test("포인터 아래 있던 버튼이 갱신으로 사라져도 포인터를 치우면 닫힌다", async ({ page }) => {
  const toast = await start(page);
  await toast.getByRole("button", { name: "취소" }).hover();
  await arrive(page, "완료로 갱신");
  await expect(toast).toHaveText("파일을 올렸습니다");
  await page.mouse.move(10, 300);
  await expect(toast).toHaveCount(0, { timeout: 9_000 });
});

test("갱신은 입장 움직임을 다시 돌리지 않고 글자를 옆으로 밀지 않는다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const toast = await start(page);
  await toast.evaluate(async (node) => {
    await Promise.all(node.getAnimations().map((animation) => animation.finished));
    node.addEventListener("animationstart", (event) => {
      if (event.target === node) node.setAttribute("data-restarted", "");
    });
  });
  const titleLeft = () => toast.locator(".dds-toast__title").evaluate((title) => title.getBoundingClientRect().left);
  const left = await titleLeft();

  for (const [name, text] of [
    ["완료로 갱신", "파일을 올렸습니다"],
    ["실패로 갱신", "파일을 올리지 못했습니다"],
  ] as const) {
    await arrive(page, name);
    await expect(toast.locator(".dds-toast__title")).toHaveText(text);
    expect(await titleLeft()).toBe(left);
    // animationstart는 다음 프레임에 온다.
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await expect(toast).not.toHaveAttribute("data-restarted", "");
  }
});

test("포커스가 있던 취소 버튼이 갱신으로 사라지면 닫기 버튼으로 가고, 닫으면 원래 요소로 돌아간다", async ({ page }) => {
  const toast = await start(page);
  const last = page.getByRole("button", { name: "실패로 갱신" });
  await last.focus();
  await page.keyboard.press("Tab");
  await expect(toast.getByRole("button", { name: "취소" })).toBeFocused();

  await arrive(page, "완료로 갱신");
  await expect(toast.getByRole("button", { name: "닫기" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(toast).toHaveCount(0);
  await expect(last).toBeFocused();
});

test("CodeBlock 복사에 실패하면 버튼이 제자리에서 글자·색만 바뀌었다가 돌아온다", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error("거부")) },
    });
  });
  await page.goto(CODE);
  await page.getByRole("button", { name: "CodeBlock 기능 데모 열기" }).click();
  const copy = page.locator(".dds-copy-button");
  await expect(copy).toHaveText("복사");
  const critical = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement("i"));
    probe.style.color = "var(--dds-color-fg-critical)";
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  });
  // 파일명 옆에 '복사'만 겨우 들어가던 폭 — 더 긴 글자가 버튼을 아래 줄로 밀면 다시 누를 때 놓친다.
  const top = () => copy.evaluate((button) => button.getBoundingClientRect().top);
  await copy.evaluate((button: HTMLElement) => {
    button.closest<HTMLElement>(".dds-code-block")!.style.width = `${192 + 8 + 26 + button.offsetWidth + 4}px`;
  });
  const before = await top();
  // 실패 표시는 4초뿐이다 — 누른 뒤에는 바로 잰다.
  await copy.click();
  await expect(copy).toHaveText("복사 실패");
  expect(await top()).toBe(before);
  await expect(copy).toHaveCSS("color", critical);
  await expect(copy).toHaveText("복사", { timeout: 8_000 });
  await expect(copy).not.toHaveCSS("color", critical);
});
