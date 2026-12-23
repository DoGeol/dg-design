import { expect, test, type Locator, type Page } from "@playwright/test";

const SHAPES = "datatable--loading-shapes";

async function openStory(page: Page, id: string, globals = "") {
  await page.goto(`/iframe.html?id=${id}&viewMode=story&globals=${globals}`);
  await expect(page.locator("#storybook-root").getByRole("table").first()).toBeVisible();
}

const wrapperOf = (page: Page, name: string) => page.locator(".dds-data-table__wrapper").filter({ has: page.getByRole("table", { name, exact: true }) });
const barOf = (wrapper: Locator) => wrapper.locator(".dds-data-table__progress > *");

async function box(target: Locator) {
  const { x, y, width, height } = (await target.boundingBox())!;
  return { left: x, right: x + width, top: y, bottom: y + height };
}

/** 막대의 네모와 세로로 겹치는, 보이는 폭 안의 글자와 머리글 버튼·체크박스 */
function coveredByBar(wrapper: Locator) {
  return wrapper.evaluate((view) => {
    const bar = view.querySelector(".dds-data-table__progress > *")!.getBoundingClientRect();
    const range = document.createRange();
    const texts = [view.querySelector("caption")!, ...view.querySelectorAll(".dds-data-table__heading-label")].map((element) => {
      range.selectNodeContents(element);
      return { name: element.textContent, rect: range.getBoundingClientRect() };
    });
    const icons = [...view.querySelectorAll("thead svg")].map((element) => ({ name: element.tagName, rect: element.getBoundingClientRect() }));
    return [...texts, ...icons]
      .filter(({ rect }) => rect.top < bar.bottom && rect.bottom > bar.top && rect.left < bar.right && rect.right > bar.left)
      .map(({ name }) => name);
  });
}

for (const globals of ["", "density:mobile"]) {
  test(`재조회 막대는 표를 밀지 않고 보이는 폭을 채우며 caption과 머리글을 덮지 않는다 (${globals || "데스크톱"})`, async ({ page }) => {
    await openStory(page, SHAPES, globals);
    const wide = wrapperOf(page, "사용자 목록");
    const long = wrapperOf(page, "긴 사용자 목록");
    const before = await box(wide);
    const rows = await wide.locator("tbody tr").allInnerTexts();
    await wide.evaluate((view) => { view.scrollLeft = 120; });
    // caption을 지나 고정 머리글이 맨 위에 붙은 상태
    await long.evaluate((view) => { view.scrollTo(150, 4400); });

    await page.getByRole("button", { name: "이전 행 + 막대" }).click();
    await expect(barOf(wide)).toHaveCount(1);
    await expect(barOf(long)).toHaveCount(1);
    expect(await box(wide)).toEqual(before);
    expect(await wide.locator("tbody tr").allInnerTexts()).toEqual(rows);
    expect(await long.evaluate((view) => view.scrollTop)).toBe(4400);

    for (const wrapper of [wide, long]) {
      const view = await wrapper.evaluate((element) => {
        const { left, top } = element.getBoundingClientRect();
        return { left, top, right: left + element.clientWidth };
      });
      const bar = await box(barOf(wrapper));
      expect(bar.left).toBeCloseTo(view.left, 0);
      expect(bar.right).toBeCloseTo(view.right, 0);
      expect(bar.top).toBeCloseTo(view.top, 0);
      expect(bar.bottom - bar.top).toBeCloseTo(6, 0);
      expect(await coveredByBar(wrapper)).toEqual([]);
    }
  });
}

test("막대 밑으로 넓힌 필터 버튼의 위쪽 끝이 요청 중에도 눌린다", async ({ page }) => {
  await openStory(page, SHAPES, "density:mobile");
  const long = wrapperOf(page, "긴 사용자 목록");
  await long.evaluate((view) => { view.scrollTop = 4400; });
  await page.getByRole("button", { name: "이전 행 + 막대" }).click();
  await expect(barOf(long)).toHaveCount(1);
  const filter = await box(long.getByRole("button", { name: "이름 필터" }));
  const bar = await box(barOf(long));
  expect(filter.top).toBeLessThan(bar.bottom - 1);
  await page.mouse.click((filter.left + filter.right) / 2, filter.top + 1);
  await expect(page.getByRole("dialog", { name: "이름 필터" })).toBeVisible();
});

for (const [name, globals, media] of [
  ["밝은 화면", "", { reducedMotion: "no-preference" }],
  ["다크", "theme:dark", {}],
  ["움직임 줄이기", "", { reducedMotion: "reduce" }],
  ["고대비", "", { forcedColors: "active" }],
] as const) {
  test(`막대는 고정 머리글 위에 보인다 (${name})`, async ({ page }) => {
    await page.emulateMedia(media);
    await openStory(page, SHAPES, globals);
    const long = wrapperOf(page, "긴 사용자 목록");
    await long.evaluate((view) => { view.scrollTo(150, 4400); });
    const { x, y } = (await long.boundingBox())!;
    const width = await long.evaluate((view) => view.clientWidth);
    const strip = () => page.screenshot({ clip: { x, y, width, height: 6 } });
    const idle = await strip();
    expect((await strip()).equals(idle)).toBe(true);
    await page.getByRole("button", { name: "이전 행 + 막대" }).click();
    await expect(barOf(long)).toHaveCount(1);
    expect((await strip()).equals(idle)).toBe(false);
  });
}

test("Skeleton을 고르면 행이 있어도 Skeleton으로 바뀌고 막대는 없다", async ({ page }) => {
  await openStory(page, SHAPES);
  await page.getByRole("button", { name: "Skeleton" }).click();
  const wide = wrapperOf(page, "사용자 목록");
  await expect(wide.locator("tbody .dds-skeleton").first()).toBeVisible();
  await expect(wide.getByText("김도경")).toHaveCount(0);
  await expect(barOf(wide)).toHaveCount(0);
  await expect(wide.getByRole("table")).toHaveAttribute("aria-busy", "true");
});

test("서버 표는 받은 순서를 지키고, 필터 입력과 다른 쪽의 선택이 응답을 지나도 남는다", async ({ page }) => {
  await openStory(page, "datatable--server");
  const table = page.getByRole("table", { name: "서버 사용자 목록" });
  const firstRow = table.locator("tbody tr").first();
  await table.getByRole("checkbox", { name: "서버 사용자 목록 U-00001 선택" }).locator("..").click();

  // 쪽 이동: 버튼에 포커스가 남고, 머리글 체크박스는 새 쪽만 본다.
  const next = page.getByRole("button", { name: "다음 페이지" });
  await next.click();
  await expect(firstRow).toContainText("사용자 21");
  await expect(next).toBeFocused();
  const all = table.getByRole("checkbox", { name: "서버 사용자 목록 현재 페이지 전체 선택" });
  await all.locator("..").click();
  await expect(page.getByText("21개 선택됨")).toBeVisible();
  await all.locator("..").click();
  await expect(page.getByText("· 1개 선택됨")).toBeVisible();

  // 필터: 응답을 붙잡아 요청 중인 모습을 멈춰 둔다.
  await page.getByRole("checkbox", { name: "응답 붙잡기" }).locator("..").click();
  await table.getByRole("button", { name: "이름 필터" }).click();
  const input = page.getByRole("textbox", { name: "이름 필터" });
  await expect(input).toBeFocused();
  await page.keyboard.type("사용자 12");
  await expect(table).toHaveAttribute("aria-busy", "true");
  await expect(firstRow).toContainText("사용자 21");
  await expect(page.getByRole("status").filter({ hasText: "필터 결과" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByRole("checkbox", { name: "응답 붙잡기" }).locator("..").click();
  await expect(page.getByRole("status").filter({ hasText: "필터 결과 111건" })).toHaveCount(1);
  await expect(table).not.toHaveAttribute("aria-busy", "true");
  await expect(table.locator("tbody tr")).toHaveCount(20);

  // 서버의 순서(내림차순 = 번호가 큰 순서)를 표가 다시 정렬하지 않는다.
  await table.getByRole("button", { name: "이름 정렬" }).click();
  await table.getByRole("button", { name: "이름 정렬" }).click();
  await expect(table.getByRole("columnheader", { name: /이름/ })).toHaveAttribute("aria-sort", "descending");
  await expect(firstRow).toContainText("사용자 1299");
});
