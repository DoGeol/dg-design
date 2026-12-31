import { expect, test, type Locator, type Page } from "@playwright/test";

/** 레이아웃·쌓임 순서·스크롤 회귀 — jsdom은 레이아웃이 없어 여기서 잰다. */
const MOBILE = { width: 390, height: 844 };

const open = (page: Page, id: string, globals = "") =>
  page.goto(`/iframe.html?id=${id}&viewMode=story${globals && `&globals=${globals}`}`);
const box = (locator: Locator) =>
  locator.evaluate((el) => {
    const { top, bottom, left, right, width, height } = el.getBoundingClientRect();
    return { top, bottom, left, right, width, height };
  });
// 열림 애니메이션(translate·scale) 중에는 위치가 흔들린다 — 끝난 뒤 잰다.
const settled = (locator: Locator) =>
  // 스크롤에 묶인 애니메이션(scroll-fade.css)은 끝나지 않는다.
  locator.evaluate((el) =>
    Promise.all(el.getAnimations({ subtree: true }).flatMap((a) => (a.timeline === document.timeline ? a.finished : []))),
  );
const openPanel = async (page: Page, trigger: string) => {
  await page.getByRole("button", { name: trigger }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await settled(dialog);
  return dialog;
};
const documentWidth = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth);
/** 영역 안에서 실제로 눌리는 요소 중 selector에 걸리는 점의 수. */
const hits = (area: Locator, selector: string) =>
  area.evaluate((el, target) => {
    const r = el.getBoundingClientRect();
    let count = 0;
    for (let x = r.left + 1; x < r.right; x += 4) {
      for (let y = r.top + 1; y < r.bottom; y += 4) {
        if (document.elementFromPoint(x, y)?.closest(target)) count += 1;
      }
    }
    return count;
  }, selector);

for (const [list, role] of [
  ["checkbox-list", "checkbox"],
  ["switch-list", "switch"],
] as const) {
  test(`스크롤 영역 안 ${role}를 누르거나 Tab해도 바깥 화면이 움직이지 않는다`, async ({ page }) => {
    await open(page, "checkbox--scroll-list-demo");
    const area = page.getByTestId(list);
    await expect(area).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);

    await area.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await area.getByText("항목 80", { exact: true }).click();
    await expect(area.getByRole(role).last()).toBeChecked();
    expect(await page.evaluate(() => scrollY)).toBe(0);

    // 키보드로 내려가면 스크롤 영역이 따라와 포커스가 화면 안에 남는다.
    await area.evaluate((el) => el.scrollTo(0, 0));
    await area.getByRole(role).first().focus();
    for (let i = 0; i < 20; i += 1) await page.keyboard.press("Tab");
    expect(await page.evaluate(() => scrollY)).toBe(0);
    const [focused, view] = [await box(page.locator(":focus")), await box(area)];
    expect(focused.top).toBeGreaterThanOrEqual(view.top - 1);
    expect(focused.bottom).toBeLessThanOrEqual(view.bottom + 1);
  });
}

test("긴 체크 목록 Dialog에서 끝 항목을 눌러도 제목 줄이 밀려나지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 700 });
  await open(page, "dialog--long-checklist-demo");
  const dialog = await openPanel(page, "권한 고르기");
  const toolbar = dialog.locator(".dds-panel__toolbar");
  const before = (await box(toolbar)).top;

  await dialog.locator(".dds-panel__body").evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await dialog.getByText("권한 40", { exact: true }).click();
  await expect(dialog.getByRole("checkbox").last()).toBeChecked();
  expect(await dialog.evaluate((el) => el.scrollTop)).toBe(0);
  expect((await box(toolbar)).top).toBe(before);
});

test("Avatar·List Trailing은 고정 Toolbar 뒤로 스크롤된다", async ({ page }) => {
  await open(page, "sheet--member-list-demo");
  const sheet = await openPanel(page, "멤버 보기");
  await expect(sheet.locator(".dds-avatar__image").first()).toBeVisible();
  const toolbar = sheet.locator(".dds-panel__toolbar");
  for (const y of [100, 120, 140]) {
    await sheet.evaluate((el, top) => el.scrollTo(0, top), y);
    expect(await hits(toolbar, ".dds-list")).toBe(0);
  }
});

for (const [id, width] of [
  ["dialog--work-state-matrix", 390],
  ["sheet--work-bottom-state-matrix", 390],
  ["sheet--work-side-state-matrix", 390],
  ["sheet--work-side-state-matrix", 1280],
] as const) {
  test(`한 열 작업형은 Body가 눌리지 않고 끝까지 스크롤된다: ${id} ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await open(page, id);
    const panel = page.getByRole("dialog");
    await expect(panel).toBeVisible();
    await settled(panel);
    const body = panel.locator(".dds-panel__body");
    expect(await body.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);

    await panel.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    const footer = await box(panel.locator(".dds-panel__footer"));
    expect(Math.abs(footer.bottom - (await box(panel)).bottom)).toBeLessThanOrEqual(2);
    expect((await box(panel.getByRole("textbox"))).bottom).toBeLessThanOrEqual(footer.top);
  });
}

for (const width of [390, 1280]) {
  for (const side of ["left", "right", "top", "bottom"] as const) {
    test(`Sheet.Handle은 작업형 부품과 함께 안쪽 변에 놓인다: ${side} ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await open(page, "sheet--handle-work-demo");
      const sheet = await openPanel(page, `${side} 시트 열기`);
      const [handle, toolbar, body, footer] = [
        await box(sheet.getByTestId("sheet-handle")),
        await box(sheet.locator(".dds-panel__toolbar")),
        await box(sheet.locator(".dds-panel__body")),
        await box(sheet.locator(".dds-panel__footer")),
      ];
      if (side === "top") expect(handle.top).toBe(footer.bottom);
      else expect(handle.bottom).toBe(toolbar.top);
      expect(handle.height).toBeLessThan(24);
      for (const part of [handle, body, footer]) expect(part.width).toBe(toolbar.width);
    });
  }
}

for (const [density, width] of [
  ["mobile", 390],
  ["desktop", 1280],
] as const) {
  test(`긴 탭 목록은 목록만 가로로 스크롤되고 밑줄·조작 영역이 잘리지 않는다: ${density}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await open(page, "tabs--overflow-demo", `density:${density}`);
    const list = page.getByRole("tablist");
    const tab = (n: number) => page.getByRole("tab", { name: `프로젝트 ${n}`, exact: true });
    await expect(list).toBeVisible();
    expect(await documentWidth(page)).toBe(width);
    const scroll = () =>
      list.evaluate((el) => ({ left: el.scrollLeft, top: el.scrollTop, y: scrollY, spare: el.scrollHeight - el.clientHeight }));
    expect(await scroll()).toEqual({ left: 0, top: 0, y: 0, spare: 0 });

    const visible = async (n: number) => {
      const [item, view, line] = [await box(tab(n)), await box(list), await box(page.locator(".dds-tabs__indicator"))];
      expect(item.left).toBeGreaterThanOrEqual(view.left - 0.5);
      expect(item.right).toBeLessThanOrEqual(view.right + 0.5);
      // 밑줄은 스크롤된 좌표에서도 활성 탭과 같은 사각형이고 목록 안에 있다.
      expect(Math.abs(line.left - item.left)).toBeLessThan(0.5);
      expect(Math.abs(line.width - item.width)).toBeLessThan(0.5);
      expect(line.bottom).toBe(item.bottom);
      expect(line.bottom).toBeLessThanOrEqual(view.bottom);
    };
    await tab(1).focus();
    await page.keyboard.press("End");
    await visible(20);
    await page.keyboard.press("Home");
    await visible(1);

    // 프로그램 선택 — 목록이 화면 위로 지나간 상태에서도 페이지는 세로로 움직이지 않는다.
    await page.evaluate(() => scrollTo(0, 600));
    await page.getByTestId("select-15").click();
    await expect(tab(15)).toHaveAttribute("aria-selected", "true");
    await visible(15);
    expect(await scroll()).toMatchObject({ top: 0, y: 600, spare: 0 });

    await page.evaluate(() => scrollTo(0, 0));
    // 옆 탭이 걸쳐 보여 마우스만으로도 이어서 고를 수 있다.
    expect((await box(tab(16))).left).toBeLessThan((await box(list)).right - 16);
    // 눌리는 세로 길이 — 모바일은 보이는 40 밖까지 44.
    const reach = await tab(15).evaluate((el) => {
      const r = el.getBoundingClientRect();
      let count = 0;
      for (let y = r.top - 10; y < r.bottom + 10; y += 1) {
        if (document.elementFromPoint(r.left + r.width / 2, y) === el) count += 1;
      }
      return count;
    });
    expect(reach).toBe(density === "mobile" ? 44 : 40);
  });
}

test("Pagination 표준 구성은 390px에서 줄바꿈되고 페이지가 넘치지 않는다", async ({ page }) => {
  await page.setViewportSize(MOBILE);
  await open(page, "pagination--functional-demo", "density:mobile");
  await expect(page.getByRole("link", { name: "다음 페이지" })).toBeVisible();
  expect(await documentWidth(page)).toBe(390);
  expect((await box(page.getByRole("link", { name: "다음 페이지" }))).right).toBeLessThanOrEqual(390);
});

test("DataTable은 열 width를 지켜 말줄임하고 고정 열이 겹치거나 덮이지 않는다", async ({ page }) => {
  await open(page, "datatable--long-content");
  const table = page.getByRole("table", { name: "긴 사용자 목록" });
  const head = table.getByRole("columnheader");
  await expect(table).toBeVisible();
  const widths = await head.evaluateAll((cells) => cells.map((el) => el.getBoundingClientRect().width));
  // 선택 칸 44 + 지정 폭 그대로, width 없는 열은 최소 120.
  expect(widths).toEqual([44, 160, 120, 300, 120, 100]);
  const clipped = await table
    .locator(".dds-data-table__cell-content")
    .evaluateAll((cells) => cells.filter((el) => el.scrollWidth > el.clientWidth).length);
  expect(clipped).toBeGreaterThan(0);

  const region = page.getByRole("region", { name: "긴 사용자 목록 스크롤" });
  for (const left of [200, 230, 260]) {
    await region.evaluate((el, x) => el.scrollTo(x, 0), left);
    const [select, email, name] = [await box(head.nth(0)), await box(head.nth(1)), await box(head.nth(2))];
    expect(email.left).toBe(select.right);
    expect(name.left).toBe(email.right);
    const pinned = table.locator("tbody tr").first().locator(".dds-data-table__pinned");
    for (const cell of await pinned.all()) expect(await hits(cell, ".dds-avatar")).toBe(0);
  }
});

test("DataTable은 flex 행에서 옆 패널을 누르지 않는다", async ({ page }) => {
  await open(page, "datatable--long-content");
  const table = page.getByRole("table", { name: "긴 사용자 목록" });
  await expect(table).toBeVisible();
  const aside = await table.evaluate((el) => {
    const row = document.createElement("div");
    row.style.cssText = "display: flex; width: 1100px";
    const cell = document.createElement("div");
    cell.style.minWidth = "0";
    const panel = document.createElement("aside");
    panel.style.width = "200px";
    row.append(cell, panel);
    const wrapper = el.parentElement!;
    wrapper.replaceWith(row);
    cell.append(wrapper);
    return panel.getBoundingClientRect().width;
  });
  expect(aside).toBe(200);
});

test("DataTable의 긴 머리글은 말줄임하고 정렬 아이콘은 칸 안에 남는다", async ({ page }) => {
  await open(page, "datatable--long-content");
  const label = page.locator(".dds-data-table__sort .dds-data-table__heading-label").first();
  await expect(label).toBeVisible();
  await label.evaluate((el) => (el.textContent = "아주 긴 머리글 ".repeat(20)));
  expect(await label.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  const icon = await box(page.locator(".dds-data-table__sort-icon").first());
  const head = await box(page.locator("th:has(.dds-data-table__sort)").first());
  expect(icon.right).toBeLessThanOrEqual(head.right);
});

test("좁은 화면의 위 시트는 본문이 길어도 손잡이와 Footer가 보인다", async ({ page }) => {
  await page.setViewportSize(MOBILE);
  await open(page, "sheet--handle-work-demo");
  const sheet = await openPanel(page, "top 시트 열기");
  await sheet.locator(".dds-panel__body").evaluate((el) => (el.style.height = "2000px"));
  const [handle, footer, content] = [
    await box(sheet.getByTestId("sheet-handle")),
    await box(sheet.locator(".dds-panel__footer")),
    await box(sheet),
  ];
  expect(Math.abs(handle.bottom - content.bottom)).toBeLessThanOrEqual(1);
  expect(footer.bottom).toBe(handle.top);
});

test("화면이 좁아져도 선택한 탭이 목록 안에 남는다", async ({ page }) => {
  await page.setViewportSize({ width: 2200, height: 844 });
  await open(page, "tabs--overflow-demo");
  const last = page.getByRole("tab").last();
  await last.click();
  await page.setViewportSize(MOBILE);
  const list = page.getByRole("tablist");
  await expect.poll(async () => (await box(last)).right - (await box(list)).right).toBeLessThanOrEqual(0.5);
});
