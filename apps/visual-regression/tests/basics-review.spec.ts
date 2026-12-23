import { expect, test, type Locator, type Page } from "@playwright/test";

/** Button·Badge·Card·Alert·StatePanel·SaveStatus·FilterChip의 배치·터치·글자 확대. jsdom이 재지 못하는 것만 둔다. */
async function open(page: Page, id: string, globals = "") {
  await page.goto(`/iframe.html?id=${id}&viewMode=story&globals=${globals}`);
  await expect(page.locator('#storybook-root [class*="dds-"]').first()).toBeVisible();
}
const box = (target: Locator) =>
  target.evaluate((el) => {
    const { x, y, width, height, right, bottom } = el.getBoundingClientRect();
    return { x, y, width, height, right, bottom };
  });
/** 글자가 실제로 그려진 범위(요소 상자가 아니라 글자)가 요소 안에 있는가. */
const textInside = (target: Locator) =>
  target.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const text = range.getBoundingClientRect();
    const { left, right, top, bottom } = el.getBoundingClientRect();
    return text.left >= left - 0.5 && text.right <= right + 0.5 && text.top >= top - 0.5 && text.bottom <= bottom + 0.5;
  });
const background = (target: Locator) => target.evaluate((el) => getComputedStyle(el).backgroundColor);
/** 글자를 200%로. 토큰 글자·줄 높이는 rem이라 루트만 키우면 된다. */
const zoomText = (page: Page) => page.addStyleTag({ content: "html { font-size: 32px }" });

const LONG = "a".repeat(140);

test.describe("Button 배치", () => {
  test("긴 라벨은 부모 안에서 줄바꿈하고 글자 확대에서도 넘치지 않는다", async ({ page }) => {
    await open(page, "button--long-label-demo");
    for (const zoomed of [false, true]) {
      if (zoomed) await zoomText(page);
      for (const id of ["block", "full", "icon", "phone", "pair"]) {
        const row = page.getByTestId(id);
        const long = row.getByRole("button").last();
        const [outer, inner] = [await box(row), await box(long)];
        expect(inner.x, id).toBeGreaterThanOrEqual(outer.x - 0.5);
        expect(inner.right, id).toBeLessThanOrEqual(outer.right + 0.5);
        expect(inner.height, id).toBeGreaterThan(40);
        expect(await textInside(long), id).toBe(true);
      }
      // 라벨이 줄바꿈해도 크기만 준 svg가 가로로 눌리지 않는다.
      const icon = await box(page.getByTestId("icon").locator("svg"));
      expect([icon.width, icon.height]).toEqual([16, 16]);
    }
  });

  test("이웃이 많은 줄에서도 버튼은 한 줄 폭과 제 높이를 지킨다", async ({ page }) => {
    await open(page, "button--long-label-demo");
    for (const [id, name] of [["toolbar", "새로 만들기"], ["grid", "상세 보기"]] as const) {
      const row = page.getByTestId(id);
      const button = await box(row.getByRole("button", { name }));
      const sibling = await box(row.locator("> span"));
      // 줄 높이 80에 늘어나지 않고, 줄바꿈으로 커지지도 않는다.
      expect(button.height, id).toBe(36);
      expect(button.width, id).toBeGreaterThan(60);
      expect(sibling.right, id).toBeLessThanOrEqual(button.x);
      expect(button.right, id).toBeLessThanOrEqual((await box(row)).right + 0.5);
    }
    // 고정 폭이 라벨보다 좁아도 좌우 여백까지 쓰면 한 줄에 선다.
    const fixed = await box(page.getByTestId("fixed").getByRole("button"));
    expect([fixed.width, fixed.height]).toEqual([80, 40]);
  });

  test("모바일 밀도의 조작 영역은 small·medium도 44이고 보이는 크기는 그대로다", async ({ page }) => {
    await open(page, "button--all-combinations", "density:mobile");
    for (const [size, height] of [["xsmall", 28], ["small", 36], ["medium", 40], ["large", 52]] as const) {
      const button = page.locator(`.dds-button--size_${size}`).first();
      expect((await box(button)).height, size).toBe(height);
      const hits = await button.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return [-21, 21].map((dy) => el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2 + dy)));
      });
      expect(hits, size).toEqual([true, true]);
    }
  });
});

test("Button outline은 중성 weak 표면 위에서 3:1 이상인 테두리를 갖고 크기는 weak와 같다", async ({ page }) => {
  for (const theme of ["light", "dark"]) {
    await open(page, "button--all-combinations", `theme:${theme}`);
    const outline = page.locator(".dds-button--intent_neutral.dds-button--variant_outline.dds-button--size_medium");
    const weak = page.locator(".dds-button--intent_neutral.dds-button--variant_weak.dds-button--size_medium");
    const [a, b] = [await box(outline), await box(weak)];
    expect([a.width, a.height]).toEqual([b.width, b.height]);

    // weak 버튼의 배경이 곧 StatePanel·중성 Toast의 표면 색이다.
    const contrast = await outline.evaluate((el, surface) => {
      const luminance = (color: string) => {
        const [r, g, b] = color.match(/[\d.]+/g)!.slice(0, 3).map((v) => {
          const c = Number(v) / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const [x, y] = [luminance(getComputedStyle(el).boxShadow), luminance(surface)].sort((p, q) => q - p);
      return (x! + 0.05) / (y! + 0.05);
    }, await background(weak));
    expect(contrast, theme).toBeGreaterThan(3);
  }
});

test("저장 중에도 버튼 포커스가 남고, 비활성 링크는 이동하지 않는다", async ({ page }) => {
  await open(page, "button--loading-form-demo");
  const save = page.getByRole("button", { name: "저장", exact: true });
  await save.focus();
  await page.keyboard.press("Enter");
  await expect(save).toHaveAttribute("aria-busy", "true");
  await expect(save).toBeFocused();
  await page.keyboard.press("Enter");
  await page.getByRole("textbox", { name: "이름" }).press("Enter");
  await expect(page.locator("output")).toHaveText("1");

  await page.getByRole("button", { name: "저장 끝내기" }).click();
  await save.press("Enter");
  await expect(page.locator("output")).toHaveText("2");

  const link = page.getByRole("link", { name: "비활성 링크" });
  await expect(link).toHaveAttribute("aria-disabled", "true");
  await link.click({ force: true });
  expect(new URL(page.url()).hash).toBe("");
});

test.describe("터치", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("누르고 난 버튼·칩에 hover 색이 남지 않는다", async ({ page }) => {
    await open(page, "chip--functional-demo");
    const chip = page.getByRole("button", { name: "내 글" });
    const off = await background(chip);
    await chip.tap();
    await expect(chip).toHaveAttribute("aria-pressed", "true");
    await chip.tap();
    await expect(chip).toHaveAttribute("aria-pressed", "false");
    await expect.poll(() => background(chip)).toBe(off);

    await open(page, "button--playground");
    const button = page.getByRole("button", { name: "Button" });
    const rest = await background(button);
    await button.tap();
    await expect.poll(() => background(button)).toBe(rest);
  });
});

test("마우스에서는 hover 색이 그대로 바뀐다", async ({ page }) => {
  await open(page, "button--playground");
  const button = page.getByRole("button", { name: "Button" });
  const rest = await background(button);
  await button.hover();
  await expect.poll(() => background(button)).not.toBe(rest);
});

test("글자를 200%로 키워도 배지 글자가 배경 안에 있다", async ({ page }) => {
  for (const [id, selector] of [
    ["badge--all-combinations", ".dds-badge"],
    ["notificationbadge--state-matrix", ".dds-notification-badge--pill"],
  ] as const) {
    await open(page, id);
    await zoomText(page);
    const badges = page.locator(selector);
    for (let i = 0; i < (await badges.count()); i++) {
      const overflow = await badges.nth(i).evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return range.getBoundingClientRect().height - el.getBoundingClientRect().height;
      });
      expect(overflow, `${id} ${i}`).toBeLessThanOrEqual(0.5);
    }
  }
});

test("공백 없는 긴 글자가 Badge·Card·Alert·StatePanel·SaveStatus를 뚫지 않는다", async ({ page }) => {
  for (const [id, text] of [
    ["badge--playground", ".dds-badge"],
    ["card--state-matrix", ".dds-card"],
    ["alert--playground", ".dds-alert__description"],
    ["statepanel--playground", ".dds-state-panel__title"],
    ["savestatus--playground", ".dds-save-status__label"],
  ] as const) {
    await open(page, id);
    const overflow = await page.locator(text).first().evaluate((el, long) => {
      const root = document.querySelector<HTMLElement>("#storybook-root")!;
      root.style.width = "280px";
      el.textContent = long;
      return root.scrollWidth - root.clientWidth;
    }, LONG);
    expect(overflow, id).toBeLessThanOrEqual(0);
  }
});

test("아이콘 크기 부모 모서리에 절대 배치한 Badge·Button은 제 폭을 지킨다", async ({ page }) => {
  for (const [id, selector, label] of [
    ["badge--playground", ".dds-badge", "New feature 출시"],
    ["button--playground", '.dds-button > [data-layer="content"]', "새로 만들기"],
  ] as const) {
    await open(page, id);
    const [before, after] = await page.locator(selector).evaluate((target, text) => {
      target.textContent = text;
      const el = target.closest(".dds-badge, .dds-button")!;
      const width = el.getBoundingClientRect().width;
      const parent = document.createElement("span");
      parent.style.cssText = "position: relative; display: inline-block; width: 24px; height: 24px";
      el.replaceWith(parent);
      parent.append(el);
      (el as HTMLElement).style.position = "absolute";
      return [width, el.getBoundingClientRect().width];
    }, label);
    expect(after, id).toBe(before);
  }
});

test("한글 안내문은 단어 중간에서 끊기지 않는다", async ({ page }) => {
  for (const [id, text] of [
    ["alert--playground", ".dds-alert__description"],
    ["statepanel--playground", ".dds-state-panel__description"],
    ["savestatus--playground", ".dds-save-status__label"],
  ] as const) {
    await open(page, id);
    const broken = await page.locator(text).first().evaluate((el) => {
      el.textContent = "저장하지 않은 변경 사항은 이 화면을 벗어나면 모두 사라지며 다시 복원할 수 없습니다";
      const node = el.firstChild!;
      const range = document.createRange();
      const top = (i: number) => {
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        return range.getBoundingClientRect().top;
      };
      const words = new Set<string>();
      const root = document.querySelector<HTMLElement>("#storybook-root")!;
      for (let width = 160; width <= 320; width += 8) {
        root.style.width = `${width}px`;
        const value = node.textContent!;
        for (let i = 1; i < value.length; i++) {
          if (value[i] !== " " && value[i - 1] !== " " && top(i) > top(i - 1) + 2) words.add(value.slice(i - 1, i + 1));
        }
      }
      return [...words];
    });
    expect(broken, id).toEqual([]);
  }
});

test("Alert 닫기 X는 제목 줄 가운데에 서고 높이를 늘리지 않는다", async ({ page }) => {
  await open(page, "alert--state-matrix");
  await page.locator(".dds-alert__description").first().waitFor();
  await page.evaluate(() => document.querySelectorAll(".dds-alert__description").forEach((el) => el.remove()));
  const [plain, closable] = [page.locator(".dds-alert").nth(0), page.locator(".dds-alert").nth(1)];
  expect((await box(closable)).height).toBe((await box(plain)).height);
  const [title, close] = [await box(closable.locator(".dds-alert__title")), await box(closable.getByRole("button"))];
  expect(Math.abs(title.y + title.height / 2 - (close.y + close.height / 2))).toBeLessThanOrEqual(0.5);
});

test("비활성 버튼 카드는 배경과 글자색이 활성 카드와 다르다", async ({ page }) => {
  await open(page, "card--state-matrix");
  const card = page.getByRole("button", { name: "asChild로 렌더한 button 카드" });
  const look = () => card.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color]);
  const [enabledBackground, enabledColor] = await look();
  await card.evaluate((el) => el.setAttribute("disabled", ""));
  const [disabledBackground, disabledColor] = await look();
  expect(disabledBackground).not.toBe(enabledBackground);
  expect(disabledColor).not.toBe(enabledColor);
});

test("StatePanel 버튼은 좁은 폭에서 줄바꿈해 패널 여백을 지킨다", async ({ page }) => {
  await open(page, "statepanel--playground");
  const panel = page.locator(".dds-state-panel");
  await panel.evaluate((el) => {
    el.style.width = "280px";
    const button = el.querySelector(".dds-button")!;
    for (const label of ["새 프로젝트 만들기", "검색 조건을 모두 지우고 처음부터 다시 찾아보기"]) {
      const copy = button.cloneNode(true) as HTMLElement;
      copy.querySelector('[data-layer="content"]')!.textContent = label;
      button.after(copy);
    }
  });
  const outer = await box(panel);
  const buttons = panel.getByRole("button");
  await expect(buttons).toHaveCount(3);
  for (let i = 0; i < 3; i++) {
    const inner = await box(buttons.nth(i));
    expect(inner.x).toBeGreaterThanOrEqual(outer.x + 16);
    expect(inner.right).toBeLessThanOrEqual(outer.right - 16);
  }
});
