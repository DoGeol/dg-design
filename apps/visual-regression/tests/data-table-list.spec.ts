import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page, width: number, globals = "density:mobile") => {
  await page.setViewportSize({ width, height: 800 });
  await page.goto(`/iframe.html?id=datatable-rows--list-demo&viewMode=story&globals=${globals}`);
  await expect(page.getByRole("table")).toBeVisible();
};
/** 스토리북이 숨겨 둔 자기 표와 섞이지 않게 한다. */
const inStory = (page: Page, selector: string) => page.locator(`#storybook-root ${selector}`);
const row = (page: Page, id: string) => inStory(page, ".dds-data-table__row").filter({ hasText: id });
/** 체크박스와 라디오의 input은 그림 밑에 있어 label을 누른다. */
const press = (page: Page, role: "checkbox" | "radio", name: string) => page.locator("label").filter({ has: page.getByRole(role, { name, exact: true }) }).click();
const box = async (locator: ReturnType<Page["locator"]>) => (await locator.boundingBox())!;
const titles = async (page: Page) => (await inStory(page, '[data-list="title"]').allTextContents()).slice(0, 3);

for (const [width, globals] of [[320, "density:mobile"], [390, "density:mobile"], [560, "density:desktop"]] as const)
  test(`${width}px에서는 두 줄 목록이고 가로로 넘치지 않는다`, async ({ page }) => {
    await open(page, width, globals);
    const first = row(page, "1001");
    const at = async (slot: string, index = 0) => box(first.locator(`[data-list="${slot}"]`).nth(index));
    const [title, id, address, total, status, line] = [await at("title"), await at("meta"), await at("meta", 1), await at("end"), await at("end", 1), await box(first)];
    // 제목 아래에 보조 두 값이 한 줄로 서고, 끝 두 값은 오른쪽에 위아래로 선다.
    expect(id.x).toBe(title.x);
    expect(id.y).toBeGreaterThanOrEqual(title.y + title.height - 1);
    expect(Math.abs(address.y - id.y)).toBeLessThanOrEqual(1);
    expect(address.x).toBeGreaterThanOrEqual(id.x + id.width - 1);
    expect(address.x + address.width).toBeLessThanOrEqual(status.x);
    expect(Math.abs(total.x + total.width - (status.x + status.width))).toBeLessThanOrEqual(1);
    expect(status.y).toBeGreaterThanOrEqual(total.y + total.height - 1);
    expect(line.height).toBeLessThanOrEqual(68);
    expect(await inStory(page, ".dds-data-table__wrapper").evaluate((el) => [el.scrollWidth - el.clientWidth, document.documentElement.scrollWidth - innerWidth])).toEqual([0, 0]);
    // 넘칠 것이 없으니 옆으로 미는 영역도 아니다.
    await expect(page.getByRole("region")).toHaveCount(0);
  });

test("바깥 여백이 없거나 틀이 있어도 좁은 목록은 옆으로 넘치지 않는다", async ({ page }) => {
  await page.goto("/iframe.html?id=datatable-rows--list-state-matrix&viewMode=story");
  const lists = inStory(page, "[data-dds-density] .dds-data-table__wrapper--list");
  await expect(lists).toHaveCount(5);
  expect(await lists.evaluateAll((all) => all.map((el) => el.scrollWidth - el.clientWidth))).toEqual([0, 0, 0, 0, 0]);
});

test("표와 목록을 오가도 고른 행과 펼친 행, 정렬이 남고 표의 역할도 남는다", async ({ page }) => {
  await open(page, 390);
  await press(page, "checkbox", "주문 목록 1002 선택");
  await page.getByRole("button", { name: "1001 펼치기" }).click();
  await expect(page.getByText("1건 선택")).toBeVisible();
  await expect(row(page, "1002")).toHaveRole("row");
  await expect(row(page, "1002").getByRole("cell").filter({ hasText: "이둘" })).toBeVisible();

  await page.setViewportSize({ width: 1100, height: 800 });
  await expect(page.getByRole("columnheader", { name: "주소" })).toBeVisible();
  await expect(page.getByText("1건 선택")).toBeHidden();
  await expect(page.getByRole("button", { name: "정렬", exact: true })).toBeHidden();
  await expect(page.getByRole("checkbox", { name: "주문 목록 1002 선택" })).toBeChecked();
  await expect(page.getByRole("link", { name: "1001 메모" })).toBeVisible();
  await page.getByRole("button", { name: "주문자 정렬" }).click();
  const sorted = await titles(page);

  await page.setViewportSize({ width: 390, height: 800 });
  await expect(page.getByRole("button", { name: "주문자 오름차순" })).toBeVisible();
  expect(await titles(page)).toEqual(sorted);
});

for (const density of ["mobile", "desktop"] as const)
  test(`정렬 창에서 열과 방향을 고르고, 닫으면 버튼으로 돌아온다 (${density})`, async ({ page }) => {
    await open(page, 390, `density:${density}`);
    const button = page.getByRole("button", { name: "정렬", exact: true });
    await button.click();
    const dialog = page.getByRole(density === "mobile" ? "dialog" : "group", { name: "정렬" });
    await expect(dialog.getByRole("radio", { name: "기본 순서" })).toBeFocused();
    await press(page, "radio", "금액 내림차순");
    expect(await titles(page)).toEqual(["정다섯", "최넷", "박셋"]);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "금액 내림차순" })).toBeFocused();
  });

test("필터 버튼에 열 이름과 걸린 값이 보인다", async ({ page }) => {
  await open(page, 390);
  const button = page.getByRole("button", { name: "상태 필터" });
  await expect(button).toHaveText("상태 필터");
  await button.click();
  await press(page, "radio", "배송 중");
  await page.getByRole("button", { name: "완료" }).click();
  await expect(button).toHaveText("상태 필터: 배송 중");
  await expect(row(page, "1002")).toBeVisible();
  await expect(row(page, "1001")).toHaveCount(0);
});

test("행의 아무 곳이나 눌러 열고, 체크박스와 펼치기는 열지 않는다", async ({ page }) => {
  await open(page, 390);
  const opened = page.locator("output");
  await press(page, "checkbox", "주문 목록 1002 선택");
  await row(page, "1002").getByRole("button", { name: "펼치기" }).click();
  await expect(opened).toHaveText("");
  await row(page, "1002").getByText("서울 어느구").click();
  await expect(opened).toHaveText("1002");
  const line = await box(row(page, "1003"));
  await page.mouse.click(line.x + line.width * 0.6, line.y + 12);
  await expect(opened).toHaveText("1003");
});

test("모바일에서 누르는 자리는 44px이고 서로 겹치지 않는다", async ({ page }) => {
  await open(page, 390);
  const hits = await page.evaluate(() => {
    const root = document.querySelector("#storybook-root")!;
    const first = root.querySelector(".dds-data-table__row")!;
    const targets = [...root.querySelectorAll("thead button"), ...first.querySelectorAll("button")].filter((el) => el.checkVisibility());
    // 가운데에서 위아래·좌우로 21px 떨어진 곳도 그 버튼이 받는다.
    return targets.flatMap((el) => {
      const { left, top, width, height } = el.getBoundingClientRect();
      const [x, y] = [left + width / 2, top + height / 2];
      return [[0, -21], [0, 21], [-21, 0], [21, 0]].map(([dx, dy]) => {
        const hit = document.elementFromPoint(x + dx!, y + dy!);
        return el.contains(hit) ? "" : `${el.getAttribute("aria-label") ?? el.textContent} ${dx},${dy} ${hit?.className}`;
      });
    });
  });
  expect(hits).toHaveLength(16);
  expect(hits.filter(Boolean)).toEqual([]);
});

test("페이지를 내리면 도구 줄이 앱의 막대 밑에 붙고, 위로 옮긴 포커스를 가리지 않는다", async ({ page, browserName }) => {
  await open(page, 390);
  await page.getByRole("button", { name: "1030 열기" }).focus();
  await expect.poll(async () => (await box(inStory(page, "thead"))).y).toBe(56);
  for (let i = 0; i < 24; i++) {
    await page.keyboard.press(browserName === "webkit" ? "Alt+Shift+Tab" : "Shift+Tab");
    const gap = await page.evaluate(() => document.activeElement!.getBoundingClientRect().top - document.querySelector("#storybook-root thead")!.getBoundingClientRect().bottom);
    expect(gap).toBeGreaterThanOrEqual(0);
  }
});

test("오른쪽에서 왼쪽으로 읽으면 제목이 오른쪽에, 끝 값이 왼쪽에 선다", async ({ page }) => {
  await open(page, 390);
  await page.evaluate(() => document.documentElement.setAttribute("dir", "rtl"));
  const first = row(page, "1001");
  const [title, total, line] = [await box(first.locator('[data-list="title"]')), await box(first.locator('[data-list="end"]').first()), await box(first)];
  expect(title.x).toBeGreaterThan(total.x + total.width - 1);
  expect(total.x).toBeLessThan(line.x + line.width / 3);
});

test("그리는 스크립트가 돌기 전에도 목록이다", async ({ page }) => {
  await open(page, 390);
  const html = await inStory(page, ".dds-data-table__wrapper").evaluate((el) => el.outerHTML.replaceAll(/ data-(fits|unpinned)="[^"]*"/g, ""));
  // 표가 폭을 재서 다는 속성과 React 없이, 서버가 보낸 것과 같은 글만 다시 넣는다.
  await page.evaluate((markup) => (document.querySelector("#storybook-root")!.innerHTML = markup), html);
  const first = row(page, "1001");
  expect((await box(first.locator('[data-list="meta"]').first())).y).toBeGreaterThan((await box(first.locator('[data-list="title"]'))).y);
  await expect(inStory(page, ".dds-data-table__sort").first()).toBeHidden();
});
