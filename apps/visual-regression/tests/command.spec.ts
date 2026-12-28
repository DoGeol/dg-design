import { expect, test, type Page } from "@playwright/test";

const go = async (page: Page) => {
  await page.goto("/iframe.html?id=command--functional-demo&viewMode=story");
  await expect(trigger(page)).toBeVisible();
};
const trigger = (page: Page) => page.getByRole("button", { name: "찾기" });
const input = (page: Page) => page.getByRole("searchbox", { name: "명령 찾기" });
const openPalette = async (page: Page) => {
  await trigger(page).click();
  await expect(input(page)).toBeFocused();
};
const active = (page: Page) => page.locator('[role="option"][aria-selected="true"]');
const focused = (page: Page) =>
  page.evaluate(() => document.activeElement!.getAttribute("aria-label") ?? document.activeElement!.textContent!.trim());

test("단축키로 여닫는다. Enter로 연 뒤의 반복 입력도, 실행한 Enter도 창을 다시 열지 않는다", async ({ page }) => {
  await go(page);
  await page.keyboard.press("Control+k");
  await expect(input(page)).toBeFocused();
  await page.keyboard.press("Control+k");
  await expect(input(page)).toBeHidden();

  await trigger(page).focus();
  await page.keyboard.down("Enter");
  await expect(input(page)).toBeFocused();
  for (let i = 0; i < 3; i++) await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(page.getByTestId("last")).toHaveText("없음");
  await expect(input(page)).toBeFocused();

  await page.keyboard.type("새 글");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("last")).toHaveText("새 글 쓰기");
  await expect(input(page)).toBeHidden();
  await expect(trigger(page)).toBeFocused();
});

test("Tab은 입력과 닫기 사이만 돌고 목록에는 멈추지 않는다", async ({ page, browserName }) => {
  await go(page);
  await openPalette(page);
  // Safari는 기본 설정의 Tab에서 버튼을 건너뛰고 Option+Tab으로 버튼까지 옮긴다.
  const keys = browserName === "webkit" ? ["Tab", "Alt+Tab", "Alt+Shift+Tab"] : ["Tab", "Shift+Tab"];
  for (const key of keys) {
    const seen = new Set<string>();
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press(key);
      seen.add(await focused(page));
    }
    expect([...seen].filter((name) => !["명령 찾기", "닫기"].includes(name)), key).toEqual([]);
  }
  await page.keyboard.press("Escape");
  await expect(trigger(page)).toBeFocused();
});

test("긴 목록에서 고른 줄이 늘 보이고, 묶음 제목을 눌러도 포커스는 입력에 있다", async ({ page }) => {
  await go(page);
  await openPalette(page);
  await page.keyboard.press("ArrowUp");
  await expect(active(page)).toContainText("회원 20");
  await expect(active(page)).toBeInViewport({ ratio: 1 });
  await page.getByText("회원", { exact: true }).click();
  await expect(input(page)).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(active(page)).toHaveText("주문");
  await expect(active(page)).toBeInViewport({ ratio: 1 });
});

test("결과가 줄어도 입력과 창은 제자리다. 안내는 입력 바로 아래에 온다", async ({ page }) => {
  await go(page);
  await openPalette(page);
  const dialog = page.getByRole("dialog");
  const before = [await input(page).boundingBox(), await dialog.boundingBox()];
  await page.keyboard.type("없는 이름");
  const status = page.getByText("검색 결과가 없습니다.");
  await expect(status).toBeVisible();
  expect([await input(page).boundingBox(), await dialog.boundingBox()]).toEqual(before);
  const gap = (await status.boundingBox())!.y - (before[0]!.y + before[0]!.height);
  expect(gap).toBeGreaterThan(0);
  expect(gap).toBeLessThan(40);
});

test("닫히는 중에 다시 열어도 입력에 포커스가 있고 검색어가 비어 있다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await go(page);
  await page.keyboard.press("Control+k");
  await expect(input(page)).toBeFocused();
  await page.keyboard.type("주문");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+k");
  await expect(input(page)).toBeFocused();
  await expect(input(page)).toHaveValue("");
});

test("링크 항목은 옮겨 가고, 명령이 연 창을 닫으면 처음 버튼으로 돌아온다", async ({ page }) => {
  await go(page);
  await openPalette(page);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#orders$/);
  await openPalette(page);
  await page.keyboard.type("모두 지우기");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "취소" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(trigger(page)).toBeFocused();
});

test("커서 아래 줄과 고른 줄의 색이 다르다", async ({ page }) => {
  await go(page);
  await openPalette(page);
  const other = page.getByRole("option", { name: "모두 지우기" });
  await other.hover();
  const color = (node: Element) => getComputedStyle(node).backgroundColor;
  expect(await other.evaluate(color)).not.toBe(await active(page).evaluate(color));
  expect(await other.evaluate(color)).not.toBe("rgba(0, 0, 0, 0)");
});

test("모바일 밀도는 입력 글자 16·항목 48이고 단축키를 숨긴다. 낮은 화면에서도 목록이 보인다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await go(page);
  await page.evaluate(() => document.documentElement.setAttribute("data-dds-density", "mobile"));
  await openPalette(page);
  await expect(input(page)).toHaveCSS("font-size", "16px");
  expect((await page.getByRole("option", { name: "주문" }).boundingBox())!.height).toBe(48);
  await expect(page.getByRole("option", { name: "새 글 쓰기" }).locator("kbd")).toBeHidden();
  await page.setViewportSize({ width: 390, height: 200 });
  expect((await page.getByRole("listbox").boundingBox())!.height).toBeGreaterThan(48);
  await expect(active(page)).toBeInViewport({ ratio: 1 });
});

for (const [name, story, open] of [
  ["Dialog", "dialog--functional-demo", "다이얼로그 열기"],
  ["Sheet", "sheet--functional-demo", undefined],
  ["Sheet로 뜬 MultiSelect", "multiselect--sheet-state-matrix", null],
] as const) {
  test(`${name}: Tab을 여러 번 눌러도 초점이 창 밖으로 나가지 않는다`, async ({ page, browserName }) => {
    await page.goto(`/iframe.html?id=${story}&viewMode=story`);
    if (open !== null) {
      const button = page.locator("#storybook-root").getByRole("button", open ? { name: open } : {});
      await button.first().click();
    }
    await expect(page.getByRole("dialog")).toBeVisible();
    const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
    for (const key of [tab, tab.replace("Tab", "Shift+Tab")]) {
      for (let i = 0; i < 6; i++) {
        await page.keyboard.press(key);
        expect(await page.evaluate(() => document.activeElement!.closest('[role="dialog"]') !== null), key).toBe(true);
      }
    }
  });
}
