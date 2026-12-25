import { type CDPSession, type Locator, type Page, expect, test } from "@playwright/test";
import { sales } from "../../../packages/sheet/src/testing/fixtures/sales";
import type { Parts } from "../../../packages/sheet/src/testing/zip-fixture";
import { button, cell, colHead, editorBox, expectRange, openDemo, rowHead } from "./spreadsheet-helpers";

type Point = [x: number, y: number];

const grid = (page: Page) => page.locator(".spreadsheet-grid");
const handle = (page: Page, which: "start" | "end") => page.locator(".sheet-handle").nth(which === "start" ? 0 : 1);
const scrollOf = (page: Page) => grid(page).evaluate(({ scrollTop, scrollLeft }) => [scrollTop, scrollLeft]);
const isShown = (page: Page) => editorBox(page).evaluate((element) => element.hasAttribute("data-editing"));

async function middle(target: Locator): Promise<Point> {
  const { x, y, width, height } = (await target.boundingBox())!;
  return [x + width / 2, y + height / 2];
}

/** 진짜 터치 이벤트로 끄는 손가락. Playwright에는 누르기만 있다. */
async function finger(page: Page) {
  const cdp: CDPSession = await page.context().newCDPSession(page);
  let at: Point = [0, 0];
  const send = (type: "touchStart" | "touchMove" | "touchEnd") =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: at[0], y: at[1] }] });
  return {
    cdp,
    async down(point: Point) {
      at = point;
      await send("touchStart");
    },
    async move(to: Point, steps = 8) {
      const from = at;
      for (let i = 1; i <= steps; i++) {
        at = [from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps];
        await send("touchMove");
      }
    },
    /** 멈췄다 뗀다. 움직이던 속도로 떼면 튕기는 스크롤이 되고, Linux의 Chromium에서 바로 다음 누르기가 사라진다. */
    async up() {
      await page.waitForTimeout(100);
      await send("touchEnd");
    },
  };
}

async function drag(page: Page, from: Point, to: Point): Promise<void> {
  const { down, move, up } = await finger(page);
  await down(from);
  await move(to);
  await up();
}

/** 표가 화면에 다 들어온 예제. */
async function openTouchDemo(page: Page, parts?: Parts): Promise<void> {
  await openDemo(page, parts);
  await grid(page).evaluate((element) => element.scrollIntoView({ block: "center" }));
}

/** 두 번 눌러 편집을 연다. `dblclick`은 마우스로 누른다. */
async function doubleTap(target: Locator): Promise<void> {
  const page = target.page();
  // 누를 자리를 두 번 재면 느린 기계에서 350ms를 넘는다. 그래도 넘으면 다시 누른다.
  const [x, y] = await middle(target);
  await expect(async () => {
    await page.touchscreen.tap(x, y);
    await page.touchscreen.tap(x, y);
    await expect(editorBox(page)).toHaveAttribute("data-editing", { timeout: 500 });
  }).toPass({ timeout: 10_000 });
}

test.describe("휴대폰", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("C8: 누르면 고르고, 두 번 누르면 편집한다", async ({ page }) => {
    await openTouchDemo(page, sales);
    await cell(page, "B4").tap();
    await expectRange(page, "B4");
    await expect(editorBox(page)).toBeFocused();
    // 고르기만 할 때는 화면 키보드가 뜨지 않는다.
    await expect(editorBox(page)).toHaveAttribute("inputmode", "none");
    expect(await isShown(page)).toBe(false);

    await doubleTap(cell(page, "B5"));
    await expect(editorBox(page)).not.toHaveAttribute("inputmode");
    await expect(editorBox(page)).toBeFocused();
    await expect(editorBox(page)).toHaveValue("-40");
    await expect(handle(page, "end")).toBeHidden();
    await editorBox(page).fill("77");
    await cell(page, "A8").tap();
    await expect(cell(page, "B5")).toHaveText("77");
    await expectRange(page, "A8");

    // 버튼을 누르면 포커스가 표로 돌아온다. 그때도 화면 키보드는 뜨지 않는다.
    await button(page, "실행 취소").tap();
    await expect(cell(page, "B5")).toHaveText("-40");
    await expect(editorBox(page)).toHaveAttribute("inputmode", "none");
  });

  test("C8: 한 손가락으로 끌면 스크롤하고 선택은 그대로다", async ({ page }) => {
    await openTouchDemo(page, sales);
    await cell(page, "B4").tap();
    const [x, y] = await middle(cell(page, "C15"));
    await drag(page, [x, y], [x, y - 200]);
    await expect.poll(async () => (await scrollOf(page))[0]).toBeGreaterThan(100);
    await expectRange(page, "B4");
  });

  test("C8: 손잡이를 끌어 범위를 바꾸고, 가장자리에 두면 스크롤이 따라간다", async ({ page }) => {
    await openTouchDemo(page, sales);
    await cell(page, "B6").tap();
    const [left, top] = await middle(handle(page, "start"));
    const [right, bottom] = await middle(handle(page, "end"));
    const b6 = (await cell(page, "B6").boundingBox())!;
    for (const [at, corner] of [[left, b6.x], [top, b6.y], [right, b6.x + b6.width], [bottom, b6.y + b6.height]] as const)
      expect(Math.abs(at - corner)).toBeLessThanOrEqual(1);
    // 누르는 영역은 손잡이의 가운데에서 사방으로 22px이다.
    const grips = await page.evaluate(
      ([x, y]) => [[21, 21], [-21, 21], [21, -21], [24, 0]].map(([dx, dy]) => document.elementFromPoint(x + dx!, y + dy!)!.className),
      [right, bottom] as const,
    );
    expect(grips).toEqual(["sheet-handle", "sheet-handle", "sheet-handle", "sheet-cell"]);

    await drag(page, [right, bottom], await middle(cell(page, "C9")));
    await expectRange(page, "B6:C9");
    const a4 = await middle(cell(page, "A4"));
    await drag(page, await middle(handle(page, "start")), [a4[0], a4[1] - 4]);
    await expectRange(page, "A4:C9");
    expect(await scrollOf(page)).toEqual([0, 0]);

    const box = (await grid(page).boundingBox())!;
    const { down, move, up } = await finger(page);
    const from = await middle(handle(page, "end"));
    await down(from);
    await move([from[0], box.y + box.height - 10]);
    await expect.poll(async () => (await scrollOf(page))[0]).toBeGreaterThan(200);
    await up();
    const stopped = await scrollOf(page);
    expect(stopped[1]).toBe(0);
    await expect(page.getByRole("heading", { name: /^앱이 읽은 값 A4:C[3-9]\d$/ })).toBeVisible();
    expect(await scrollOf(page)).toEqual(stopped);
  });

  test("C8: 머리글도 손가락으로 고르고 넓히며, 경계를 끌어 크기를 바꾼다", async ({ page }) => {
    await openTouchDemo(page);
    await colHead(page, "B").tap();
    await expectRange(page, "B1:B100");
    // 열의 끝은 화면 밖이다. 손잡이는 보이는 곳에 있다.
    const [x, y] = await middle(handle(page, "end"));
    await drag(page, [x, y], [(await middle(colHead(page, "D")))[0], y]);
    await expectRange(page, "B1:D100");
    await rowHead(page, "6").tap();
    await expectRange(page, "A6:Z6");
    // 행 하나의 두 손잡이는 누르는 영역이 겹친다. 잡은 쪽이 움직인다.
    const [startX, startY] = await middle(handle(page, "start"));
    await drag(page, [startX, startY], [startX, (await middle(rowHead(page, "4")))[1] - 4]);
    await expectRange(page, "A4:Z6");

    const { x: from, y: headTop, width } = (await colHead(page, "A").boundingBox())!;
    const edge: Point = [from + width - 3, headTop + 10];
    await drag(page, edge, [edge[0] + 40, edge[1]]);
    await expect.poll(async () => Math.round((await colHead(page, "A").boundingBox())!.width)).toBe(Math.round(width) + 40);
    expect(await scrollOf(page)).toEqual([0, 0]);
    await expectRange(page, "A4:Z6");
  });

  test("C8: 화면 키보드가 올라오면 편집 칸이 보이는 곳으로 온다", async ({ page }) => {
    await openTouchDemo(page, sales);
    await doubleTap(cell(page, "B19"));
    /** 편집 칸의 아래 끝과, 키보드에 가리지 않은 화면의 아래 끝. */
    const ends = () =>
      editorBox(page).evaluate((element) => {
        const { offsetTop, height } = window.visualViewport!;
        return { box: element.getBoundingClientRect().bottom, screen: offsetTop + height };
      });
    // 키보드는 `visualViewport`의 높이만 줄인다. 표의 아래쪽 반을 가린다.
    const { y, height } = (await grid(page).boundingBox())!;
    const keyboardTop = y + height / 2;
    await page.evaluate((top) => {
      Object.defineProperty(window.visualViewport!, "height", { configurable: true, value: top });
      window.visualViewport!.dispatchEvent(new Event("resize"));
    }, keyboardTop);
    await expect.poll(async () => (await ends()).box).toBeLessThanOrEqual(keyboardTop);
    expect((await scrollOf(page))[0]).toBeGreaterThan(0);
  });

  test("C8: 화면 키보드가 표를 통째로 가리면 페이지를 움직인다", async ({ page }) => {
    await openDemo(page, sales);
    await grid(page).evaluate((element) => element.scrollIntoView({ block: "end" }));
    await doubleTap(cell(page, "A4"));
    // 두 배로 확대하면 브라우저가 보이는 자리를 진짜로 반으로 줄인다. 흉내 낸 높이로는 `scrollIntoView`를 볼 수 없다.
    const { cdp } = await finger(page);
    await cdp.send("Emulation.setPageScaleFactor", { pageScaleFactor: 2 });
    await expect.poll(() => page.evaluate(() => window.visualViewport!.scale)).toBe(2);
    const isVisible = () =>
      editorBox(page).evaluate((element) => {
        const { top, bottom } = element.getBoundingClientRect();
        const { offsetTop, height } = window.visualViewport!;
        return top >= offsetTop - 1 && bottom <= offsetTop + height + 1;
      });
    expect(await isVisible()).toBe(false);
    await page.evaluate(() => window.visualViewport!.dispatchEvent(new Event("resize")));
    await expect.poll(isVisible).toBe(true);
  });
});

test.describe("마우스와 손가락을 함께 쓰는 기기", () => {
  test.use({ hasTouch: true });

  test("C8: 번갈아 써도 둘 다 된다", async ({ page }) => {
    await openTouchDemo(page, sales);
    await cell(page, "B4").click();
    await expect(handle(page, "end")).toBeHidden();
    await cell(page, "C6").tap();
    await expectRange(page, "C6");
    await drag(page, await middle(handle(page, "end")), await middle(cell(page, "D8")));
    await expectRange(page, "C6:D8");

    // 마우스는 손잡이가 덮은 칸을 그대로 누른다.
    const [x, y] = await middle(handle(page, "end"));
    await page.mouse.move(x + 10, y + 10);
    await page.mouse.down();
    const [toX, toY] = await middle(cell(page, "F11"));
    await page.mouse.move(toX, toY, { steps: 4 });
    await page.mouse.up();
    await expectRange(page, "E9:F11");
    await expect(handle(page, "end")).toBeHidden();
    await cell(page, "B5").dblclick();
    await expect(editorBox(page)).toHaveValue("-40");
  });
});
