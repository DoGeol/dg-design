import { expect, test, type Locator, type Page } from "@playwright/test";

const open = (page: Page, story = "form-demo", globals = "") =>
  page.goto(`/iframe.html?id=multiselect--${story}&viewMode=story${globals && `&globals=${globals}`}`);
const listbox = (page: Page) => page.getByRole("listbox");
const combobox = (page: Page, name: string) => page.getByRole("combobox", { name, exact: true });
const box = async (locator: Locator) => (await locator.boundingBox())!;
/** 검색 입력을 품은 트리거 상자. */
const frame = (input: Locator) => input.locator("xpath=..");

test("Field 오류면 검색 트리거 테두리가 빨갛고, hover·포커스 중에도 그대로다", async ({ page }) => {
  await open(page);
  await page.addStyleTag({ content: ".dds-select__trigger { transition: none !important; }" });
  const critical = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement("i"));
    probe.style.color = "var(--dds-color-stroke-critical)";
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  });
  const input = combobox(page, "오류 태그");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(frame(input)).toHaveCSS("border-color", critical);
  await frame(input).hover();
  await expect(frame(input)).toHaveCSS("border-color", critical);
  await input.focus();
  await expect(frame(input)).toHaveCSS("border-color", critical);
  expect(await frame(input).evaluate((node) => getComputedStyle(node).boxShadow)).toContain(critical);
  await expect(frame(combobox(page, "좁은 태그"))).not.toHaveCSS("border-color", critical);
});

test("large 검색 트리거는 Select large와 높이가 같다", async ({ page }) => {
  await open(page);
  const select = await box(combobox(page, "큰 단일"));
  expect((await box(frame(combobox(page, "큰 태그")))).height).toBe(select.height);
});

test("좁은 트리거에 칩이 줄을 채워도 빈 줄이 생기지 않고 화살표는 첫 줄에 있다", async ({ page }) => {
  await open(page);
  const input = combobox(page, "좁은 태그");
  const trigger = frame(input);
  const caret = trigger.locator(".dds-select__caret");
  expect((await box(trigger)).height).toBe(40);
  const offset = async () => (await box(caret)).y - (await box(trigger)).y;
  const first = await offset();
  expect(first).toBe(12);

  await input.pressSequentially("가나다라마바사");
  expect((await box(trigger)).height).toBeGreaterThan(40);
  expect(await offset()).toBe(first);
});

test("검색 입력을 누르면 열리고, 목록의 옵션 아닌 곳을 눌러도 입력에서 포커스가 빠지지 않는다", async ({ page }) => {
  await open(page);
  const input = combobox(page, "태그");
  await input.click();
  await expect(listbox(page)).toBeVisible();
  await expect(input).toBeFocused();
  await input.click();
  await expect(listbox(page)).toBeVisible();
  await page.getByText("과일", { exact: true }).click();
  await expect(input).toBeFocused();
});

test("검색 결과가 없으면 안내를 보이고, 결과 없는 묶음의 제목은 숨긴다", async ({ page }) => {
  await open(page);
  await combobox(page, "긴 목록").click();
  const search = page.getByRole("searchbox", { name: "긴 목록 검색" });
  await expect(page.getByText("글자", { exact: true })).toBeVisible();
  await search.fill("옵션 7");
  await expect(page.getByText("숫자", { exact: true })).toBeVisible();
  await expect(page.getByText("글자", { exact: true })).toBeHidden();
  await search.fill("zzz");
  await expect(page.getByText("숫자", { exact: true })).toBeHidden();
  await expect(page.locator(".dds-select__content").getByRole("status")).toHaveText("검색 결과가 없습니다.");
});

for (const [name, search] of [
  ["긴 목록", "긴 목록 검색"],
  ["시트 목록", "시트 검색"],
] as const) {
  test(`${name}: 목록을 내려도 검색 입력은 제자리에 있다`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await open(page);
    await combobox(page, name).click();
    const input = page.getByRole("searchbox", { name: search });
    await expect(input).toBeFocused();
    const last = page.getByRole("option").last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
    await expect(input).toBeInViewport({ ratio: 1 });
    expect(await listbox(page).evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
    // 두 줄이 된 옵션이 눌려 글자가 상자 밖으로 나오지 않는다.
    expect(await last.evaluate((node) => node.scrollHeight <= node.clientHeight)).toBe(true);
  });
}

test("모바일 Sheet: 검색 입력은 44px 이상·16px이고, 완료 버튼으로 닫는다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await open(page, "form-demo", "density:mobile");
  const trigger = combobox(page, "시트 목록");
  await trigger.click();
  const search = page.getByRole("searchbox", { name: "시트 검색" });
  await expect(search).toHaveCSS("font-size", "16px");
  expect((await box(search)).height).toBeGreaterThanOrEqual(44);

  await page.getByRole("option", { name: "옵션 1", exact: true }).click();
  const done = page.getByRole("dialog").getByRole("button", { name: "완료" });
  await expect(done).toBeInViewport({ ratio: 1 });
  await done.click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveText("옵션 1");
});

test("Tab은 목록을 닫고 다음 칸으로 가고, 패널 안 Shift+Tab은 검색 입력으로 돌아간다", async ({ page }) => {
  await open(page);
  await combobox(page, "태그").press("ArrowDown");
  await expect(listbox(page)).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(combobox(page, "오류 태그")).toBeFocused();
  await expect(listbox(page)).toBeHidden();

  await combobox(page, "긴 목록").click();
  await page.getByRole("searchbox", { name: "긴 목록 검색" }).press("ArrowDown");
  await expect(page.getByRole("option", { name: "옵션 1", exact: true })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("searchbox", { name: "긴 목록 검색" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(combobox(page, "시트 목록")).toBeFocused();
  await expect(listbox(page)).toBeHidden();
});

test("필수인데 비면 제출을 막고 검색 입력으로 포커스를 보낸다", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "제출" }).click();
  const input = combobox(page, "태그");
  await expect(input).toBeFocused();
  await expect(page.locator("output")).toBeEmpty();

  await input.pressSequentially("app");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "제출" }).click();
  await expect(page.locator("output")).toHaveText("apple");
});

test("아직 옵션이 없는 묶음은 제목과 불러오는 중 문구를 보인다", async ({ page }) => {
  await open(page);
  await combobox(page, "팀").click();
  await expect(page.getByText("우리 팀")).toBeVisible();
  await expect(page.getByText("불러오는 중")).toBeVisible();
});

test("Sheet에서 새 옵션: 만들기만 남으면 아래 버튼이 만들기가 되고, Enter로도 만든다. Sheet는 열린 채다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await open(page, "sheet-create-demo", "density:mobile");
  await combobox(page, "태그").click();
  const search = page.getByRole("searchbox", { name: "태그 검색" });
  const button = page.getByRole("dialog").getByRole("button");
  await search.fill("등산");
  await expect(button).toHaveText("완료");

  await search.fill("실패");
  await expect(button).toHaveText('"실패" 추가');
  const width = (await box(button)).width;
  await button.click();
  await expect(button).toHaveAttribute("aria-busy", "true");
  await expect(page.getByRole("alert")).toHaveText("실패 태그를 추가하지 못했습니다. 다시 누르세요.");
  await button.click();
  await expect(button).toHaveText("완료");
  expect((await box(button)).width).toBe(width);
  await expect(search).toHaveValue("");
  await expect(page.getByRole("option", { name: "실패", exact: true })).toHaveAttribute("aria-selected", "true");

  await search.fill("산책");
  await search.press("Enter");
  await expect(search).toHaveValue("");
  await search.fill("주말");
  await search.press("Enter");
  await search.press("Enter");
  await expect(page.getByRole("option", { name: "주말", exact: true })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.type("산책");
  await expect(search).toHaveValue("산책");
  await button.click();
  await expect(combobox(page, "태그")).toHaveText("3개 선택됨");
});

test("만들기 버튼의 긴 글자는 끝까지 보이고, 검색 입력과 버튼은 낮은 화면에서도 화면 안에 있다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 380 });
  await open(page, "sheet-create-demo", "density:mobile");
  await combobox(page, "태그").click();
  const search = page.getByRole("searchbox", { name: "태그 검색" });
  await search.fill("띄어쓰기없이아주길게적은새태그이름".repeat(3));
  const button = page.getByRole("dialog").getByRole("button");
  await expect(button).toContainText("추가");
  await expect(button).toBeInViewport({ ratio: 1 });
  await expect(search).toBeInViewport({ ratio: 1 });
  expect(await button.evaluate((node) => [node.scrollWidth - node.clientWidth, node.scrollHeight - node.clientHeight])).toEqual([0, 0]);
});
