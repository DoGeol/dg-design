import { expect, test, type Page } from "@playwright/test";

/** 앱이 우회하던 곳을 메운 선택 기능. 휴대폰 크기와 모바일 밀도에서 본다. */
const phone = { width: 390, height: 700 };
const open = async (page: Page, story: string) => {
  await page.setViewportSize(phone);
  await page.goto(`/iframe.html?id=${story}&viewMode=story&globals=density:mobile`);
};

test.describe("Toast 자리", () => {
  const viewport = (page: Page) => page.locator(".dds-toast__viewport");

  test("모바일 밀도에서는 위에 뜨고 위에서 들어온다", async ({ page }) => {
    await open(page, "toast--placement-demo");
    await page.getByRole("button", { name: "positive 토스트" }).click();
    const toast = page.locator(".dds-toast");
    await expect(toast).toBeVisible();
    await toast.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    const box = (await toast.boundingBox())!;
    expect(box.y).toBe(16);
    expect(box.x).toBe(16);
    expect(box.x + box.width).toBe(phone.width - 16);
  });

  test("겹치면 최근 것이 맨 앞이고 뒤의 것은 아래로 비치며, 펼치면 최근 것이 맨 위다", async ({ page }) => {
    await open(page, "toast--placement-demo");
    // 위에 뜬 토스트가 데모의 버튼을 덮는다. 포인터가 올라가면 펼쳐지므로 포인터 없이 누른다.
    for (const name of ["brand 토스트", "positive 토스트"]) await page.getByRole("button", { name }).evaluate((el: HTMLElement) => el.click());
    const front = page.locator('.dds-toast[data-stack="front"]');
    const behind = page.locator('.dds-toast[data-stack="covered"]');
    await expect(front).toContainText("positive");
    await expect(async () => {
      const [a, b] = [(await front.boundingBox())!, (await behind.boundingBox())!];
      expect(b.y + b.height - (a.y + a.height)).toBeCloseTo(10, 0);
      expect(b.y).toBeGreaterThan(a.y);
    }).toPass();
    await front.hover();
    await expect(async () => {
      const [recent, old] = await Promise.all(["positive 토스트", "brand 토스트"].map((text) => page.locator(".dds-toast", { hasText: text }).boundingBox()));
      expect(old!.y).toBeCloseTo(recent!.y + recent!.height + 8, 0);
    }).toPass();
  });

  test("모바일 밀도가 아니면 오른쪽 아래다", async ({ page }) => {
    await page.goto("/iframe.html?id=toast--placement-demo&viewMode=story");
    await page.getByRole("button", { name: "positive 토스트" }).click();
    const [box, view] = [(await viewport(page).boundingBox())!, page.viewportSize()!];
    expect(box.x + box.width).toBe(view.width - 16);
    expect(box.y + box.height).toBe(view.height - 16);
  });
});

test.describe("Dialog 아래 창", () => {
  test("화면 아래에 붙고 버튼이 폭을 나눠 채우며, 손잡이를 끌어 닫는다", async ({ page }) => {
    await open(page, "dialog--presentation-demo");
    await page.getByRole("button", { name: "연락처 바꾸기" }).click();
    const dialog = page.getByRole("dialog", { name: "연락처 바꾸기" });
    await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    const box = (await dialog.boundingBox())!;
    expect(box.y + box.height).toBe(phone.height);
    expect(box.width).toBe(phone.width);
    const widths = await dialog.getByRole("button").evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().width)));
    expect(widths[0]).toBe(widths[1]);
    expect(widths[0]).toBeGreaterThan(150);

    const x = box.x + box.width / 2;
    await page.mouse.move(x, box.y + 12);
    await page.mouse.down();
    await page.mouse.move(x, box.y + 220, { steps: 6 });
    await page.mouse.up();
    await expect(dialog).toBeHidden();
  });

  test("열린 채 밀도가 바뀌어도 적던 내용이 남는다", async ({ page }) => {
    await open(page, "dialog--presentation-demo");
    await page.getByRole("button", { name: "연락처 바꾸기" }).click();
    const input = page.getByLabel("휴대폰 번호");
    await input.fill("010-0000-0000");
    await page.evaluate(() => document.documentElement.removeAttribute("data-dds-density"));
    await expect(input).toHaveValue("010-0000-0000");
    await expect(page.getByRole("dialog")).toHaveAttribute("data-side", "bottom");
  });
});

test("StatePanel inline은 버튼을 오른쪽에 두고, 좁은 카드에서는 아래로 내린다", async ({ page }) => {
  await page.goto("/iframe.html?id=statepanel--state-matrix&viewMode=story");
  const panels = page.locator(".dds-state-panel--variant_inline", { hasText: "문의를 불러오지 못했습니다" });
  const place = (index: number) =>
    panels.nth(index).evaluate((el) => {
      const [text, button] = [".dds-state-panel__description", "button"].map((q) => el.querySelector(q)!.getBoundingClientRect());
      return { beside: button!.left >= text!.right, below: button!.top >= text!.bottom, height: el.getBoundingClientRect().height };
    });
  expect(await place(0)).toMatchObject({ beside: true, below: false });
  expect((await place(0)).height).toBeLessThan(72);
  expect(await place(1)).toMatchObject({ beside: false, below: true });
});

test("FilterToolbox flush는 마지막 ghost 버튼의 글자를 묶음 끝에 맞춘다", async ({ page }) => {
  await page.goto("/iframe.html?id=filtertoolbox--state-matrix&viewMode=story");
  const gap = await page.locator(".dds-filter-toolbox--flush").first().evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents([...el.querySelectorAll("button")].at(-1)!.querySelector('[data-layer="content"]')!);
    return el.getBoundingClientRect().right - range.getBoundingClientRect().right;
  });
  expect(Math.abs(gap)).toBeLessThan(1);
});
