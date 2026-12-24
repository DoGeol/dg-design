import { expect, test, type Locator, type Page } from "@playwright/test";

/** ColorField의 누르는 순서·레이아웃과 브라우저의 색 고르기 창 — jsdom에는 셋 다 없어 여기서 잰다. */
async function open(page: Page) {
  await page.goto("/iframe.html?id=colorfield--form-demo&viewMode=story");
  const input = field(page, "강조색");
  await expect(input).toHaveValue("#e5484d");
  return input;
}

// Playwright는 네이티브 색 칸도 textbox로 본다.
const field = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });
const swatchIn = (page: Page, name: string) => page.getByRole("textbox", { name: `${name} 색 고르기` });
/** 콜백과 저장이 불린 순서. "change #aabbcc" 꼴이다. */
const log = async (page: Page) => (await page.getByTestId("log").textContent())!.split("\n").filter(Boolean);
const events = async (page: Page) => (await log(page)).map((line) => line.split(" ")[0]);

test("친 색은 저장을 누를 때 한 번 확정되고 새 색이 제출된다", async ({ page }) => {
  const input = await open(page);
  await input.fill("");
  await input.pressSequentially("ABC");
  await expect(input).toHaveValue("ABC");
  expect(await log(page)).toEqual([]);
  await page.getByRole("button", { name: "저장" }).click();
  await expect.poll(() => log(page)).toEqual(["change #aabbcc", "commit #aabbcc", "save #aabbcc"]);
  await expect(input).toHaveValue("#aabbcc");
});

test("읽을 수 없는 글자를 두고 바로 아래 버튼을 눌러도 클릭이 되고, 저장은 막힌다", async ({ page }) => {
  const input = await open(page);
  const error = page.getByText("#2b7fff처럼 입력하세요.");
  await input.fill("파랑");
  await page.getByRole("button", { name: "미리보기 0" }).hover();
  await page.mouse.down();
  await expect(input).not.toBeFocused();
  await expect(error).toBeHidden();
  await page.mouse.up();
  await expect(page.getByRole("button", { name: "미리보기 1" })).toBeVisible();
  await expect(error).toBeVisible();
  await expect(input).toHaveValue("파랑");

  await page.getByRole("button", { name: "저장" }).click();
  await expect(input).toBeFocused();
  expect(await log(page)).toEqual([]);
});

test("라벨을 누르면 고르기 창을 열지 않고 글자 칸으로 간다", async ({ page }) => {
  const input = await open(page);
  await page.getByText("강조색", { exact: true }).click();
  await expect(input).toBeFocused();
  expect(await isOpen(swatchIn(page, "강조색"))).toBe(false);
});

for (const [density, size] of [["desktop", 24], ["mobile", 44]] as const) {
  test(`${density}: 네모 칸을 누르는 자리는 ${size}px이고 320px 폭에서 넘치지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    const input = await open(page);
    if (density === "mobile") await page.evaluate(() => (document.documentElement.dataset.ddsDensity = "mobile"));
    const box = (await swatchIn(page, "강조색").boundingBox())!;
    expect([box.width, box.height]).toEqual([size, size]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  });
}

const isOpen = (swatch: Locator) => swatch.evaluate((el) => el.matches(":open"));

async function openPicker(swatch: Locator) {
  await swatch.press("Enter");
  await expect.poll(() => isOpen(swatch)).toBe(true);
}

/** 창은 열린 뒤에 늦게 키를 받는다 — 색이 바뀔 때까지 화살표를 누른다. */
async function move(page: Page, swatch: Locator, key = "ArrowDown") {
  const before = await swatch.inputValue();
  await expect(async () => {
    await page.keyboard.press(key);
    await expect(swatch).not.toHaveValue(before, { timeout: 250 });
  }).toPass({ timeout: 10_000 });
}

/** 첫 Escape는 연 때의 색으로 되돌리고 다음이 창을 닫는다. 닫힌 뒤의 Escape는 Dialog로 가니 보고 누른다. */
async function cancel(page: Page, swatch: Locator, opened: string) {
  await page.keyboard.press("Escape");
  await expect(swatch).toHaveValue(opened);
  await page.keyboard.press("Escape");
  await expect.poll(() => isOpen(swatch)).toBe(false);
}

test.describe("브라우저의 고르기 창", () => {
  test.beforeEach(async ({ page }) => {
    // 부품이 아니라 맨 네이티브 칸으로 잰다 — 부품이 망가진 것을 건너뛰지 않는다.
    await page.setContent('<input type="color" value="#e5484d">');
    const plain = page.locator("input");
    const drivable = await openPicker(plain)
      .then(() => move(page, plain))
      .then(() => true, () => false);
    test.skip(!drivable, "이 엔진의 고르기 창은 키보드 이벤트를 받지 않는다");
  });

  test("고르는 동안 onValueChange만, Enter로 닫으면 onValueCommit이 한 번 불린다", async ({ page }) => {
    const input = await open(page);
    const swatch = swatchIn(page, "강조색");
    await openPicker(swatch);
    await move(page, swatch);
    await move(page, swatch);
    expect(new Set(await events(page))).toEqual(new Set(["change"]));
    await page.keyboard.press("Enter");
    await expect.poll(() => isOpen(swatch)).toBe(false);
    const color = await input.inputValue();
    expect(color).toBe(await swatch.inputValue());
    await expect.poll(async () => (await log(page)).slice(-2)).toEqual([`change ${color}`, `commit ${color}`]);
    expect((await events(page)).filter((name) => name === "commit")).toHaveLength(1);
  });

  test("Dialog 안: Escape로 취소하면 처음 값으로 돌아가고 Dialog는 열린 채다", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "창에서 고르기" }).click();
    const input = field(page, "제목색");
    const swatch = swatchIn(page, "제목색");
    await openPicker(swatch);
    await move(page, swatch);
    await cancel(page, swatch, "#e5484d");
    await expect(input).toHaveValue("#e5484d");
    await expect(page.getByRole("dialog")).toBeVisible();
    expect((await log(page)).at(-1)).toBe("change #e5484d");
    expect(await events(page)).not.toContain("commit");
  });

  for (const [name, shown] of [["강조색", "#2b7fff"], ["배경색", "#000000"]] as const) {
    test(`빈 칸에서 고르다 취소하면 ${shown}이 아니라 빈 칸이다`, async ({ page }) => {
      await open(page);
      const input = field(page, name);
      const swatch = swatchIn(page, name);
      await input.fill("");
      await input.blur();
      await expect(swatch).toHaveValue(shown);
      await openPicker(swatch);
      // 검은색에서 아래로는 더 어두워지지 않는다.
      await move(page, swatch, shown === "#000000" ? "ArrowUp" : "ArrowDown");
      await expect(input).not.toHaveValue("");
      await cancel(page, swatch, shown);
      await expect(input).toHaveValue("");
      expect((await log(page)).at(-1)).toBe("change 없음");
    });
  }

  test("글자를 치다 네모 칸을 누르면 그 글자가 먼저 확정되고, 취소하면 그 색으로 돌아간다", async ({ page }) => {
    const input = await open(page);
    const swatch = swatchIn(page, "강조색");
    await input.fill("abc");
    await swatch.click();
    await expect.poll(() => isOpen(swatch)).toBe(true);
    expect(await log(page)).toEqual(["change #aabbcc", "commit #aabbcc"]);
    await move(page, swatch);
    await cancel(page, swatch, "#aabbcc");
    await expect(input).toHaveValue("#aabbcc");
  });

  test("창을 연 채 저장을 눌러도 새 색이 저장된다", async ({ page }) => {
    const input = await open(page);
    const swatch = swatchIn(page, "강조색");
    await openPicker(swatch);
    await move(page, swatch);
    await page.getByRole("button", { name: "저장" }).click();
    await expect.poll(() => isOpen(swatch)).toBe(false);
    const color = await input.inputValue();
    expect(color).not.toBe("#e5484d");
    // onValueCommit은 대개 저장보다 늦지만 창이 닫히는 때에 달려 있어 순서는 보지 않는다.
    await expect.poll(async () => (await log(page)).slice(-2).sort()).toEqual([`commit ${color}`, `save ${color}`]);
  });
});
