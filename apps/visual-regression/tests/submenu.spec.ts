import { expect, test, type Locator, type Page } from "@playwright/test";

import { SLOW_MOTION } from "./motion-helpers";

const menu = (page: Page, name: string) => page.getByRole("menu", { name });
const item = (page: Page, name: string) => page.getByRole("menuitem", { name, exact: true });

async function openMenu(page: Page, density = "desktop") {
  await page.goto(`/iframe.html?id=dropdownmenu--sub-menu-demo&viewMode=story&globals=density:${density}`);
  await page.getByRole("button", { name: "문서 메뉴" }).click();
  await expect(menu(page, "문서 메뉴")).toBeVisible();
}

const boxOf = async (locator: Locator) => (await locator.boundingBox())!;

/** 배치는 비동기라 첫 프레임에는 왼쪽 위에 있다 — SubTrigger 옆이나 위아래에 붙을 때까지 기다린다. */
async function placed(page: Page, name: string) {
  const sub = menu(page, name);
  await expect(sub).toBeVisible();
  await expect
    .poll(async () => {
      const [a, b] = [await boxOf(sub), await boxOf(item(page, name))];
      const gaps = [a.x - (b.x + b.width), b.x - (a.x + a.width), a.y - (b.y + b.height), b.y - (a.y + a.height)];
      return gaps.some((gap) => Math.abs(gap - 4) <= 1);
    })
    .toBe(true);
  return boxOf(sub);
}

test("SubTrigger에서 하위 메뉴 마지막 항목까지 비스듬히 움직여 누를 수 있다", async ({ page }) => {
  await openMenu(page);
  await item(page, "이동").hover();
  const sub = await placed(page, "이동");
  const from = await boxOf(item(page, "이동"));
  expect(sub.x).toBeGreaterThan(from.x + from.width);

  const last = await boxOf(item(page, "폴더 5"));
  // 왼쪽 끝에서 출발해 부모의 다른 항목들을 지나간다.
  await page.mouse.move(from.x + 10, from.y + from.height / 2);
  await page.mouse.move(last.x + 20, last.y + last.height / 2, { steps: 20 });
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.getByLabel("고른 항목")).toHaveText("폴더 5");
  await expect(page.getByRole("menu")).toHaveCount(0);
});

test("부모의 다른 항목에 머물면 닫히고, 비활성 SubTrigger는 hover로 열리지 않는다", async ({ page }) => {
  await openMenu(page);
  await item(page, "이동").hover();
  await expect(menu(page, "이동")).toBeVisible();
  // 비활성 항목 위에서 기다린다 — 앞의 하위 메뉴가 닫힐 만큼(300ms) 지나도 200ms짜리 열기가 없었음을 함께 본다.
  await item(page, "공유").hover();
  await expect(menu(page, "이동")).toHaveCount(0);
  await expect(menu(page, "공유")).toHaveCount(0);
});

/** 포인터를 움직이지 않고 이 항목이 포인터 밑에 오기를 기다린 뒤, 그 hover가 건 예약이 있으면 끝까지 돌린다. */
async function restUnderPointer(page: Page, name: string) {
  await expect.poll(() => item(page, name).evaluate((element) => element.matches(":hover"))).toBe(true);
  await page.clock.runFor(1000);
}

test.describe("멈춘 포인터", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install();
  });

  test("포인터를 둔 채 키보드로 열면 그 밑에 온 SubTrigger는 포인터가 움직일 때까지 열리지 않는다", async ({
    page,
  }) => {
    await openMenu(page);
    const box = await boxOf(item(page, "이동"));
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await page.mouse.move(box.x + 20, box.y + box.height / 2);
    await page.keyboard.press("Enter");
    await restUnderPointer(page, "이동");
    await expect(item(page, "이름 바꾸기")).toBeFocused();
    await expect(menu(page, "이동")).toHaveCount(0);

    await page.mouse.move(box.x + 24, box.y + box.height / 2);
    await expect(menu(page, "이동")).toBeVisible();
  });

  test("하위 메뉴를 ←로 닫아 드러난 SubTrigger는 열리지 않는다", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await openMenu(page);
    await item(page, "이동").click();
    await placed(page, "이동");
    const covered = await boxOf(item(page, "시리즈에 추가"));
    await page.mouse.move(covered.x + 40, covered.y + covered.height / 2);
    await page.keyboard.press("ArrowLeft");
    await restUnderPointer(page, "시리즈에 추가");
    await expect(item(page, "이동")).toBeFocused();
    await expect(menu(page, "시리즈에 추가")).toHaveCount(0);
  });

  test("키보드 스크롤로 다른 항목이 포인터 밑에 와도 →로 연 하위 메뉴는 닫히지 않는다", async ({ page }) => {
    // 항목이 서너 개만 보이는 높이라 아래로 가면 목록이 스크롤된다.
    await page.setViewportSize({ width: 1280, height: 150 });
    await openMenu(page);
    await item(page, "이름 바꾸기").hover();
    await page.keyboard.press("End");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowRight");
    await expect(menu(page, "시리즈에 추가")).toBeVisible();
    await expect.poll(() => item(page, "이름 바꾸기").evaluate((element) => element.matches(":hover"))).toBe(false);
    await page.clock.runFor(1000);
    await expect(item(page, "시리즈 1")).toBeFocused();
  });
});

test("클릭으로 연 뒤 부모 메뉴를 휠로 내리면 하위 메뉴만 닫히고 목록은 되감기지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 150 });
  await openMenu(page);
  await item(page, "이동").click();
  await expect(item(page, "폴더 1")).toBeFocused();
  await item(page, "이름 바꾸기").hover();
  await page.mouse.wheel(0, 500);
  await expect(menu(page, "이동")).toHaveCount(0);
  await expect(item(page, "이동")).toBeFocused();
  await expect.poll(() => menu(page, "문서 메뉴").evaluate((element) => element.scrollTop)).toBeGreaterThan(60);
});

test("트리거가 스크롤 영역에 가려지면 하위 메뉴도 부모와 함께 가려졌다가 돌아온다", async ({ page }) => {
  await page.goto("/iframe.html?id=dropdownmenu--sub-menu-demo&viewMode=story");
  const trigger = page.getByRole("button", { name: "문서 메뉴" });
  await expect(trigger).toBeVisible();
  // 트리거를 담은 줄을 화면 가운데의 스크롤 영역으로 만든다 — 메뉴는 화면 안에 남고 트리거만 가려져야 한다.
  const area = await trigger.evaluateHandle((element) => {
    const row = element.parentElement!;
    row.style.cssText += "; margin-top: 200px; height: 100px; box-sizing: border-box; overflow: auto";
    const filler = document.createElement("div");
    filler.style.cssText = "flex: 0 0 100%; height: 1000px";
    row.append(filler);
    return row;
  });
  await trigger.click();
  await item(page, "이동").click();
  await placed(page, "이동");
  const clips = () =>
    page.getByRole("menu").evaluateAll((menus) => menus.map((element) => (element as HTMLElement).style.clipPath));

  await area.evaluate((row) => row.scrollTo(0, 80));
  await expect.poll(clips).toEqual(["inset(100%)", "inset(100%)"]);
  await area.evaluate((row) => row.scrollTo(0, 0));
  await expect.poll(clips).toEqual(["", ""]);
});

for (const [width, fontSize] of [[390, 16], [320, 16], [320, 32]] as const) {
  for (const name of ["이동", "시리즈에 추가"]) {
    test(`${width}px 화면(글자 ${fontSize}px)에서 "${name}"은 화면 안에 열리고 SubTrigger를 가리지 않는다`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 700 });
      await openMenu(page, "mobile");
      await page.addStyleTag({ content: `html { font-size: ${fontSize}px }` });
      await item(page, name).click();
      const sub = await placed(page, name);
      expect(sub.x).toBeGreaterThanOrEqual(0);
      expect(sub.x + sub.width).toBeLessThanOrEqual(width);
      expect(sub.y).toBeGreaterThanOrEqual(0);
      expect(sub.y + sub.height).toBeLessThanOrEqual(700);
      const trigger = await boxOf(item(page, name));
      expect(sub.y >= trigger.y + trigger.height || sub.y + sub.height <= trigger.y).toBe(true);
    });
  }
}

test("RTL에서는 왼쪽에 열리고 ←로 들어가 →로 나온다", async ({ page }) => {
  await page.goto("/iframe.html?id=dropdownmenu--sub-menu-demo&viewMode=story");
  await expect(page.getByRole("button", { name: "문서 메뉴" })).toBeVisible();
  await page.evaluate(() => document.documentElement.setAttribute("dir", "rtl"));
  await page.getByRole("button", { name: "문서 메뉴" }).click();
  await expect(item(page, "이름 바꾸기")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowLeft");
  await expect(item(page, "폴더 1")).toBeFocused();
  const sub = await placed(page, "이동");
  expect(sub.x + sub.width).toBeLessThan((await boxOf(item(page, "이동"))).x);
  await page.keyboard.press("ArrowRight");
  await expect(item(page, "이동")).toBeFocused();
  await expect(menu(page, "이동")).toHaveCount(0);
});

test("Dialog 안에서 Escape는 하위 메뉴, 메뉴, Dialog 순서로 닫는다", async ({ page }) => {
  await page.goto("/iframe.html?id=dropdownmenu--sub-menu-demo&viewMode=story");
  await page.getByRole("button", { name: "다이얼로그 열기" }).click();
  await page.getByRole("button", { name: "다이얼로그 안 메뉴" }).click();
  await item(page, "이동").click();
  await expect(item(page, "폴더 1")).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(1);
  await expect(item(page, "이동")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("하위 메뉴가 열린 ContextMenu에서 다른 곳을 우클릭하면 새 메뉴의 하위 메뉴는 닫혀 있다", async ({ page }) => {
  // 퇴장 애니메이션이 도는 동안에는 하위 메뉴가 언마운트되지 않는다 — 그 구간에 다시 열리도록 늘린다.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/iframe.html?id=contextmenu--sub-menu-demo&viewMode=story");
  await page.addStyleTag({ content: SLOW_MOTION });
  const area = page.getByText("여기를 우클릭하세요");
  await area.click({ button: "right", position: { x: 60, y: 60 } });
  await item(page, "이동").click();
  await expect(item(page, "받은 문서")).toBeFocused();

  await area.click({ button: "right", position: { x: 700, y: 200 } });
  await expect(item(page, "이름 바꾸기")).toBeFocused();
  await expect(menu(page, "문서 메뉴")).toHaveAttribute("data-state", "open");
  await expect(item(page, "이동")).toHaveAttribute("aria-expanded", "false");
  await expect(menu(page, "이동")).toHaveCount(0);
});

test.describe("터치", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 700 } });

  test("탭으로 열리고 다시 탭하면 닫히고, 항목 탭은 한 번만 실행된다", async ({ page }) => {
    await openMenu(page, "mobile");
    await item(page, "이동").tap();
    await expect(item(page, "폴더 1")).toBeFocused();
    await placed(page, "이동");
    await item(page, "이동").tap();
    await expect(menu(page, "이동")).toHaveCount(0);
    await expect(item(page, "이동")).toBeFocused();

    await item(page, "이동").tap();
    await placed(page, "이동");
    await item(page, "폴더 2").tap();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(page.getByLabel("고른 항목")).toHaveText("폴더 2");
  });
});
