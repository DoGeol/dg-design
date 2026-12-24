import { expect, test, type Page } from "@playwright/test";

/**
 * ResizeHandle의 onValueCommit — 포인터 캡처와 pointercancel은 jsdom에 없어 실제 브라우저에서 센다.
 * 스토리의 "저장한 너비"는 끄는 패널 바깥에 있어 손잡이가 사라져도 남는다.
 */
const URL = "/iframe.html?id=resizehandle--functional-demo&viewMode=story";

const handle = (page: Page) => page.getByRole("separator");
const saved = (page: Page) => page.getByTestId("saved");
const width = (page: Page, value: number) =>
  expect(handle(page)).toHaveAttribute("aria-valuenow", String(value));

/** 패널을 열고 손잡이 가운데 좌표를 돌려준다. */
async function open(page: Page) {
  await page.goto(URL);
  await page.getByRole("button", { name: "패널 데모 열기" }).click();
  const box = (await handle(page).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** 마우스로 40px 끈 채 멈춘다. */
async function dragBy40(page: Page) {
  const at = await open(page);
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 40, at.y, { steps: 4 });
  await width(page, 260);
  await expect(saved(page)).toHaveText("저장한 너비 220px · 저장 0번");
  return at;
}

test("끌고 놓으면 한 번만 확정하고, 화살표를 누르고 있으면 끝 값까지만 센다", async ({ page }) => {
  await dragBy40(page);
  await page.mouse.up();
  await expect(saved(page)).toHaveText("저장한 너비 260px · 저장 1번");

  await page.keyboard.press("End");
  await page.keyboard.press("ArrowLeft");
  for (let i = 0; i < 4; i += 1) await page.keyboard.down("ArrowRight");
  await page.keyboard.up("ArrowRight");
  await expect(saved(page)).toHaveText("저장한 너비 360px · 저장 4번");
});

test("Escape로 취소하면 뒤이은 캡처 상실과 놓기에서도 확정하지 않는다", async ({ page }) => {
  const at = await dragBy40(page);
  await page.keyboard.press("Escape");
  await width(page, 220);
  await page.mouse.move(at.x + 80, at.y);
  await page.mouse.up();
  await width(page, 220);
  await expect(saved(page)).toHaveText("저장한 너비 220px · 저장 0번");
});

test("캡처만 잃으면 그 자리 값으로 한 번 확정하고 놓을 때 더하지 않는다", async ({ page }) => {
  const at = await dragBy40(page);
  // 마우스 포인터의 id는 1이다.
  await handle(page).evaluate((el) => el.releasePointerCapture(1));
  // lostpointercapture는 다음 포인터 이벤트 직전에 온다.
  await page.mouse.move(at.x + 40, at.y + 1);
  await expect(saved(page)).toHaveText("저장한 너비 260px · 저장 1번");
  await page.mouse.move(at.x + 80, at.y);
  await page.mouse.up();
  await width(page, 260);
  await expect(saved(page)).toHaveText("저장한 너비 260px · 저장 1번");
});

test("끄는 중 disabled가 되면 그 자리 값으로 한 번 확정한다", async ({ page }) => {
  const at = await dragBy40(page);
  // 마우스는 끄는 중이라 체크박스를 DOM으로 누른다.
  await page.getByRole("checkbox", { name: "잠금" }).evaluate((el: HTMLInputElement) => el.click());
  await expect(saved(page)).toHaveText("저장한 너비 260px · 저장 1번");
  await page.mouse.move(at.x + 80, at.y);
  await page.mouse.up();
  await width(page, 260);
  await expect(saved(page)).toHaveText("저장한 너비 260px · 저장 1번");
});

test("끄는 중 언마운트되면 확정하지 않는다", async ({ page }) => {
  const at = await dragBy40(page);
  await page
    .getByRole("button", { name: "패널 데모 닫기" })
    .evaluate((el: HTMLButtonElement) => el.click());
  await expect(handle(page)).toHaveCount(0);
  await page.mouse.move(at.x + 80, at.y);
  await page.mouse.up();
  await expect(saved(page)).toHaveText("저장한 너비 220px · 저장 0번");
});

test("끄는 중 Enter는 끌기를 끝내고 초기화만 저장한다", async ({ page }) => {
  const at = await dragBy40(page);
  await page.keyboard.press("Enter");
  await page.mouse.move(at.x + 80, at.y);
  await page.mouse.up();
  await width(page, 220);
  await expect(saved(page)).toHaveText("저장한 너비 220px · 저장 1번");
});

test.describe("터치", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "여러 손가락과 터치 취소는 CDP로만 보낸다");

  async function touch(page: Page) {
    const cdp = await page.context().newCDPSession(page);
    return (type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel", ...xs: [number, number, number][]) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints: xs.map(([id, x, y]) => ({ id, x, y })) });
  }

  test("두 번째 손가락을 떼도 확정하지 않고 첫 손가락을 뗄 때 한 번 확정한다", async ({ page }) => {
    const { x, y } = await open(page);
    const send = await touch(page);
    await send("touchStart", [0, x, y]);
    await send("touchMove", [0, x + 40, y]);
    await width(page, 260);
    await send("touchStart", [0, x + 40, y], [1, x, y + 40]);
    // touchEnd에는 떼는 손가락만 적는다.
    await send("touchEnd", [1, x, y + 40]);
    await expect(saved(page)).toHaveText("저장한 너비 220px · 저장 0번");
    await send("touchMove", [0, x + 50, y]);
    await width(page, 270);
    await send("touchEnd", [0, x + 50, y]);
    await expect(saved(page)).toHaveText("저장한 너비 270px · 저장 1번");
  });

  test("브라우저가 터치를 취소하면 시작 값으로 돌리고 확정하지 않는다", async ({ page }) => {
    const { x, y } = await open(page);
    const send = await touch(page);
    await send("touchStart", [0, x, y]);
    await send("touchMove", [0, x + 40, y]);
    await width(page, 260);
    await send("touchCancel");
    await width(page, 220);
    await expect(handle(page)).not.toHaveAttribute("data-dragging", "");
    await expect(saved(page)).toHaveText("저장한 너비 220px · 저장 0번");
  });
});
