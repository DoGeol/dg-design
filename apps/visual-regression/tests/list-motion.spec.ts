import { expect, test, type Page } from "@playwright/test";

import { recordAnimations, takeAnimations } from "./motion-helpers";

const GHOST = "[data-dds-list-ghost]";
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const list = (page: Page) => page.getByRole("list", { name: "목록", exact: true });

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await recordAnimations(page);
  await page.goto("/iframe.html?id=list-motion--functional-demo&viewMode=story");
  await expect(list(page)).toBeVisible();
  // 전역 전환 기록에 섞이지 않게 처음 그릴 때의 것은 버린다. 처음에는 아무것도 움직이지 않는다.
  expect((await takeAnimations(page)).filter(({ ghost, from }) => ghost || from.translate)).toEqual([]);
});

test("가운데를 지우면 지운 것은 제자리에서 옅어지고 나머지가 옮겨 가며, 끝나면 복제본이 남지 않는다", async ({ page }) => {
  // 복제본이 지운 항목의 자리에 있는지 보려고 멈춰 둔다.
  const second = await list(page).getByRole("listitem").nth(1).boundingBox();
  const chip = await page.getByTestId("chips").locator("> .dds-chip").nth(1).boundingBox();
  await page.evaluate(() => {
    const { animate } = Element.prototype;
    Element.prototype.animate = function (keyframes, options) {
      const animation = animate.call(this, keyframes, options);
      animation.pause();
      return animation;
    };
  });
  await press(page, "둘째 지우기");
  const ghosts = await page.locator(GHOST).evaluateAll((layers) =>
    layers.map((layer) => {
      const { x, y, width, height } = layer.getBoundingClientRect();
      return { x, y, width, height, parent: layer.parentElement!.className, hidden: layer.ariaHidden, inert: (layer as HTMLElement).inert, ids: layer.querySelectorAll("[id]").length };
    }),
  );
  expect(ghosts).toHaveLength(3);
  for (const ghost of ghosts) expect(ghost).toMatchObject({ hidden: "true", inert: true, ids: 0 });
  const near = (a: { x: number; y: number }, b: { x: number; y: number } | null) => {
    expect(Math.abs(a.x - b!.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(a.y - b!.y)).toBeLessThanOrEqual(1);
  };
  near(ghosts.find(({ parent }) => parent === "dds-list")!, second);
  near(ghosts.find(({ parent }) => parent === "")!, chip);

  const started = await takeAnimations(page);
  expect(started.filter(({ ghost }) => ghost)).toHaveLength(3);
  // 칩은 가로로도 옮긴다.
  const chips = started.filter(({ target, from }) => target.includes("dds-chip") && from.translate);
  expect(chips.some(({ from }) => parseFloat(from.translate!) > 10)).toBe(true);
  expect(started.filter(({ target, from }) => target === "dds-list__item" && from.translate)).not.toHaveLength(0);
  await expect(list(page).getByRole("listitem")).toHaveCount(7);

  await page.evaluate(() => document.getAnimations().forEach((animation) => animation.finish()));
  await expect(page.locator(GHOST)).toHaveCount(0);
});

test("더한 것은 나타나고, 순서만 바꾸거나 여섯 개를 한 번에 지우면 움직이지 않는다", async ({ page }) => {
  await press(page, "둘째에 더하기");
  const added = (await takeAnimations(page)).filter(({ from, target }) => from.opacity === "0" || (Number(from.opacity) === 0 && !target.includes("dds-button")));
  expect(added.filter(({ duration }) => duration === 200)).toHaveLength(3);
  await press(page, "순서만 바꾸기");
  await press(page, "여섯 개 지우기");
  expect(await takeAnimations(page)).toEqual([]);
  await expect(page.locator(GHOST)).toHaveCount(0);
  await expect(list(page).getByRole("listitem")).toHaveCount(3);
});

test("움직이는 중에 또 지우고 더해도 보이는 자리에서 이어지고 순서가 맞다", async ({ page }) => {
  // 스프링을 늘려 중간을 볼 수 있게 한다.
  await page.addStyleTag({ content: ":root { --dds-duration-spring: 4200ms; --dds-duration-fast: 1500ms; }" });
  await press(page, "둘째 지우기");
  const last = list(page).getByRole("listitem").last();
  const topOf = () => last.evaluate((item) => item.getBoundingClientRect().top - item.closest("[data-testid]")!.getBoundingClientRect().top);
  await page.waitForTimeout(120);
  const gap = await page.evaluate(() => {
    const items = document.querySelectorAll<HTMLElement>(".dds-list > .dds-list__item");
    const third = items[2]!;
    const before = third.getBoundingClientRect().top;
    [...document.querySelectorAll("button")].find((button) => button.textContent === "둘째 지우기")!.click();
    return new Promise<number>((resolve) => requestAnimationFrame(() => resolve(third.getBoundingClientRect().top - before)));
  });
  expect(Math.abs(gap)).toBeLessThan(6);
  await press(page, "지우며 더하기");
  await expect(list(page).getByRole("listitem")).toHaveText(["하나", "다섯", "여섯", "일곱", "여덟", "새 항목 1"]);
  await page.evaluate(() => document.getAnimations().forEach((animation) => animation.finish()));
  await expect(page.locator(GHOST)).toHaveCount(0);
  expect(await topOf()).toBeGreaterThan(0);
});

test("칩을 지우면 초점이 다음 칩의 버튼으로 가고, 움직임 줄이기에서는 옅어지기만 한다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "둘 빼기" }).click();
  await expect(page.getByRole("button", { name: "셋 빼기" })).toBeFocused();
  const started = await takeAnimations(page);
  expect(started.filter(({ ghost }) => ghost)).toHaveLength(3);
  expect(started.filter(({ from }) => from.translate || from.transform)).toEqual([]);
  await expect(page.locator(GHOST)).toHaveCount(0);
});

test("motion을 끄면 부품은 움직이지 않는다", async ({ page }) => {
  await press(page, "부품의 움직임 끄기");
  await takeAnimations(page);
  await press(page, "둘째 지우기");
  const started = await takeAnimations(page);
  expect(started.length).toBeGreaterThan(0);
  expect(started.filter(({ target }) => /list|sortable/.test(target))).toEqual([]);
});

test("MultiSelect: 칩을 지우고 바로 검색어를 칠 수 있다", async ({ page }) => {
  await page.goto("/iframe.html?id=multiselect--search-trigger-demo&viewMode=story");
  const trigger = page.locator(".dds-multi-select__trigger--search").first();
  await trigger.getByRole("combobox").click();
  const options = page.getByRole("option");
  await options.nth(0).click();
  await options.nth(1).click();
  await takeAnimations(page);
  const chips = trigger.locator("> .dds-chip");
  const before = await chips.count();
  await chips.first().getByRole("button").click();
  await expect(chips).toHaveCount(before - 1);
  expect((await takeAnimations(page)).some(({ ghost }) => ghost)).toBe(true);
  while (await chips.count()) await chips.first().getByRole("button").click();
  await page.keyboard.type("ap");
  await expect(trigger.getByRole("combobox")).toHaveValue("ap");
});
