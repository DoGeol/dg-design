import { expect, test, type Locator, type Page } from "@playwright/test";

/** 단일 Select의 패널 안 검색 — jsdom이 못 보는 스크롤·배치·Sheet 높이·고대비와, fieldset이 끈 MultiSelect의 모양. */
const open = async (page: Page, story: string, globals = "") => {
  await page.goto(`/iframe.html?id=select--${story}&viewMode=story${globals}`);
  await expect(page.getByRole("combobox").first()).toBeVisible();
};
const searchbox = (page: Page) => page.getByRole("searchbox");
const active = (page: Page) => page.locator('[role="option"][data-active]');

/** 옵션이 목록의 보이는 영역 안에 온전히 있는지. */
const insideList = (option: Locator) =>
  option.evaluate((node) => {
    const list = node.closest('[role="listbox"]')!.getBoundingClientRect();
    const box = node.getBoundingClientRect();
    return box.top >= list.top - 1 && box.bottom <= list.bottom + 1;
  });

test("화면 아래쪽 긴 목록을 열면 고른 옵션이 보이고, 목록만 스크롤된다", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await open(page, "search-demo");
  await page.getByRole("combobox", { name: "시간대" }).click();
  await expect(searchbox(page)).toBeFocused();
  await expect(active(page)).toHaveText("America/Bogota");
  await expect.poll(() => insideList(active(page))).toBe(true);
  await expect(active(page)).toBeInViewport({ ratio: 1 });

  const list = page.getByRole("listbox");
  expect(await list.evaluate((node) => node.scrollHeight > node.clientHeight)).toBe(true);
  expect(await list.evaluate((node) => node.parentElement!.scrollHeight - node.parentElement!.clientHeight)).toBe(0);

  const before = (await searchbox(page).boundingBox())!.y;
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(active(page)).toHaveText("Asia/Seoul");
  await expect.poll(() => insideList(active(page))).toBe(true);
  expect((await searchbox(page).boundingBox())!.y).toBe(before);
});

test("검색어를 지워 목록이 다시 길어져도 활성 옵션이 보인다", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await open(page, "search-demo");
  await page.getByRole("combobox", { name: "시간대" }).click();
  await searchbox(page).fill("bogota");
  await expect(page.getByRole("option")).toHaveCount(1);
  // 결과가 없는 묶음은 제목까지 숨는다.
  await expect(page.getByText("아시아", { exact: true })).toBeHidden();
  await expect(page.getByText("아메리카", { exact: true })).toBeVisible();

  await searchbox(page).fill("");
  await expect(page.getByRole("option")).toHaveCount(30);
  await expect(active(page)).toHaveText("America/Bogota");
  await expect.poll(() => insideList(active(page))).toBe(true);
});

test("묶음 제목을 눌러도 입력에 포커스가 남고, Tab은 다음·이전 칸으로 간다", async ({ page }) => {
  await open(page, "search-demo");
  const trigger = page.getByRole("combobox", { name: "시간대" });
  await trigger.click();
  await searchbox(page).fill("asia");
  await page.getByText("아시아", { exact: true }).click();
  await expect(searchbox(page)).toBeFocused();

  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "저장" })).toBeFocused();
  await expect(searchbox(page)).toBeHidden();

  await trigger.click();
  await expect(searchbox(page)).toBeFocused();
  await expect(searchbox(page)).toHaveValue("");
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("combobox", { name: "검토자(서버 검색)" })).toBeFocused();
});

test("글자 키로 열면 그 글자는 검색어에 들어가지 않고, 친 뒤 Enter가 첫 결과를 고른다", async ({ page }) => {
  await open(page, "search-demo");
  const trigger = page.getByRole("combobox", { name: "담당자" });
  await trigger.press("p");
  await expect(searchbox(page)).toBeFocused();
  await expect(searchbox(page)).toHaveValue("");
  await page.keyboard.type("데이터");
  await expect(page.getByRole("option")).toHaveCount(2);
  await page.keyboard.press("Enter");
  await expect(trigger).toHaveText("최철호");
  await expect(trigger).toBeFocused();
  await expect(page.locator('input[name="assignee"]')).toHaveValue("choi");
});

test("검색어를 붙여 치고 바로 Enter를 눌러도 그 검색어의 첫 결과를 고른다", async ({ page }) => {
  await open(page, "search-demo");
  const trigger = page.getByRole("combobox", { name: "시간대" });
  // 마지막 글자가 첫 결과를 바꾸는 검색어다 — 한 글자 전의 활성 옵션을 고르면 값이 다르다.
  for (const [query, zone] of [["asia/t", "Asia/Tokyo"], ["europe/r", "Europe/Rome"], ["america/v", "America/Vancouver"]] as const) {
    await trigger.click();
    await expect(searchbox(page)).toBeFocused();
    await page.keyboard.type(query);
    await page.keyboard.press("Enter");
    await expect(trigger).toHaveText(zone);
    await expect(searchbox(page)).toBeHidden();
  }
});

test("고른 직후 퇴장 중에 다시 열어도 검색어가 비어 있다", async ({ page }) => {
  await open(page, "search-demo");
  const trigger = page.getByRole("combobox", { name: "시간대" });
  // 다시 열기 전에 퇴장이 끝나 버리지 않게 늘린다.
  await page.addStyleTag({ content: ".dds-select__content { animation-duration: 60s !important; }" });
  await trigger.click();
  await expect(searchbox(page)).toBeFocused();
  await page.keyboard.type("tokyo");
  await expect(page.getByRole("option")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(trigger).toBeFocused();
  await expect(searchbox(page)).toHaveValue("tokyo");
  await page.keyboard.press("Enter");
  await expect(searchbox(page)).toBeFocused();
  await expect(searchbox(page)).toHaveValue("");
  await expect(page.getByRole("option")).toHaveCount(30);
  await expect(active(page)).toHaveText("Asia/Tokyo");
});

test("서버 검색: 불러오는 동안 Enter는 옛 옵션을 고르지 않고, 고른 이름은 결과에서 빠져도 남는다", async ({ page }) => {
  await page.clock.install();
  await open(page, "search-demo");
  const trigger = page.getByRole("combobox", { name: "검토자(서버 검색)" });
  await trigger.click();
  await expect(searchbox(page)).toBeFocused();
  await expect(active(page)).toHaveText("김철수");
  // 응답(300ms 타이머)이 오기 전 상태를 보려고 시간을 멈춘다.
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.keyboard.type("영");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toHaveText("불러오는 중…");
  await expect(trigger).toHaveText("김철수");
  await page.clock.runFor(300);
  await expect(active(page)).toHaveText("이영희");
  await page.keyboard.press("Enter");
  await expect(trigger).toHaveText("이영희");
});

test("모바일 밀도 Sheet: 결과가 줄어도 입력과 닫기 버튼이 움직이지 않고 글자는 16px다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "search-demo", "&globals=density:mobile");
  await page.getByRole("combobox", { name: "담당자" }).click();
  const input = searchbox(page);
  await expect(input).toBeFocused();
  await expect(input).toHaveCSS("font-size", "16px");
  const close = page.getByRole("button", { name: "닫기" });
  const top = async (target: Locator) => Math.round((await target.boundingBox())!.y);
  const before = [await top(input), await top(close)];
  expect((await input.boundingBox())!.height).toBeGreaterThanOrEqual(44);

  await input.fill("없음");
  const status = page.getByText("검색 결과가 없습니다.");
  await expect(status).toBeVisible();
  expect([await top(input), await top(close)]).toEqual(before);
  // 안내는 입력 바로 아래, 닫기는 화면 맨 아래에 있다.
  expect((await top(status)) - before[0]!).toBeLessThan(100);
  expect(before[1]!).toBeGreaterThan(740);

  await page.getByRole("dialog").getByText("담당자", { exact: true }).click();
  await expect(input).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await close.click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("combobox", { name: "담당자" })).toBeFocused();
});

test("고대비 모드에서 활성 옵션에 외곽선이 있다", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "search-demo");
  await page.getByRole("combobox", { name: "담당자" }).click();
  await expect(active(page)).toHaveCSS("outline-style", "solid");
  await expect(active(page)).toHaveCSS("outline-width", "2px");
});

test('fieldset이 끈 MultiSelect search="trigger"는 disabled를 직접 준 것과 같은 모양이고, 풀면 돌아온다', async ({ page }) => {
  await open(page, "fieldset-disabled-demo");
  const input = page.getByRole("combobox", { name: "fieldset 태그" });
  const box = page.locator("fieldset .dds-select__trigger");
  const look = (target: Locator) =>
    target.evaluate((node) => {
      const { backgroundColor, borderColor, color, cursor } = getComputedStyle(node);
      return { backgroundColor, borderColor, color, cursor };
    });
  // 전환 도중의 색을 읽지 않게 끈다.
  await page.addStyleTag({ content: ".dds-select__trigger { transition: none !important; }" });
  const disabled = await look(page.locator(".dds-select__trigger[data-disabled]"));
  expect(await look(box)).toEqual(disabled);

  // 화살표 쪽 빈 자리를 누른다. 꺼진 입력은 클릭 자체가 오지 않는다.
  await box.click({ position: { x: 300, y: 10 } });
  await expect(page.getByRole("listbox")).toBeHidden();
  expect(await look(box)).toEqual(disabled);

  await page.getByRole("button", { name: "잠금 바꾸기" }).click();
  await expect(input).toBeEnabled();
  expect((await look(box)).backgroundColor).not.toBe(disabled.backgroundColor);
  await box.click({ position: { x: 300, y: 10 } });
  await expect(page.getByRole("listbox")).toBeVisible();
});

test("값을 골라도 목록과 검색 입력의 이름은 고른 값이 아니라 트리거의 이름이다", async ({ page }) => {
  await open(page, "search-demo");
  await page.getByRole("combobox", { name: "시간대" }).click();
  await expect(searchbox(page)).toHaveAccessibleName("시간대");
  await expect(page.getByRole("listbox")).toHaveAccessibleName("시간대");

  await open(page, "form-demo");
  const goods = page.getByRole("combobox", { name: "상품" });
  await goods.click();
  await expect(page.getByRole("listbox")).toHaveAccessibleName("상품");
  await page.getByRole("option", { name: "짧은 이름" }).click();
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await goods.click();
  await expect(page.getByRole("listbox")).toHaveAccessibleName("상품");
  await page.keyboard.press("Escape");
  await page.getByRole("combobox", { name: "긴 시트" }).click();
  await expect(page.getByRole("dialog")).toHaveAccessibleName("긴 시트");
});
