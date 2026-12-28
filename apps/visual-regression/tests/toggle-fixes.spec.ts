import { expect, test, type Locator, type Page } from "@playwright/test";

/** Checkbox·Radio·Switch·ToggleGroup·Chip·Slider 레이아웃·포커스 회귀 — jsdom은 레이아웃이 없어 여기서 잰다. */
const open = async (page: Page, id: string, query = "") => {
  await page.goto(`/iframe.html?id=${id}&viewMode=story${query}`);
  await expect(page.locator("#storybook-root > *").first()).toBeVisible();
};
const MOBILE_DENSITY = "&globals=density:mobile";
const LONG_WORD = "https://example.com/" + "a".repeat(140);
const LONG_TEXT = "설명이 길어서 좁은 폭에서는 여러 줄로 접히는 선택지입니다";

const box = async (locator: Locator) => (await locator.boundingBox())!;
const width = (locator: Locator, px: number) => locator.evaluate((el, w) => (el.style.width = `${w}px`), px);
const setText = (locator: Locator, text: string) => locator.evaluate((el, t) => void (el.textContent = t), text);
const documentWidth = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth);

/** 요소를 찍어 가로 비율 x 지점(세로 가운데)의 색을 읽는다 — 벤더 의사요소는 computed style로 못 읽는다. */
const pixel = async (page: Page, locator: Locator, x: number) => {
  const png = (await locator.screenshot()).toString("base64");
  return page.evaluate(
    async ([data, ratio]) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0);
      const [r, g, b] = context.getImageData(Math.floor(image.width * ratio), Math.floor(image.height / 2), 1, 1).data;
      return `rgb(${r}, ${g}, ${b})`;
    },
    [png, x] as const,
  );
};
/** 토큰이 지금 테마에서 어떤 색인지 rgb로 읽는다. */
const token = (locator: Locator, name: string) =>
  locator.evaluate((el, n) => {
    const probe = el.ownerDocument.createElement("i");
    probe.style.color = `var(${n})`;
    el.parentElement!.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, name);
const background = (locator: Locator) => locator.evaluate((el) => getComputedStyle(el).backgroundColor);

test("RadioGroup: 스크롤 영역 안에서 방향키로 옮겨도 페이지가 늘어나거나 움직이지 않는다", async ({ page }) => {
  await open(page, "radiogroup--functional-demo");
  await page.addStyleTag({
    content: ".dds-radio-group { height: 100px; overflow: auto } .dds-radio { min-height: 900px }",
  });
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);

  const group = page.getByRole("radiogroup");
  await group.getByRole("radio").first().focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(group.getByRole("radio").last()).toBeChecked();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  expect(await group.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
});

test("RadioGroup segmented: 좁으면 안에서만 스크롤되고 선택한 항목과 포커스 링이 보인다", async ({ page }) => {
  await open(page, "radiogroup--motion-demo");
  const frame = page.getByTestId("motion-segmented");
  await frame.evaluate((el) => el.scrollIntoView());
  await width(frame, 140);
  const group = frame.getByRole("radiogroup");
  const item = (name: string) => frame.locator(".dds-radio", { hasText: name });
  expect((await box(group)).width).toBe(140);

  await group.getByRole("radio", { name: "전체" }).focus();
  for (const [key, name] of [["ArrowRight", "보관함"], ["ArrowLeft", "전체"]] as const) {
    await page.keyboard.press(key);
    await page.keyboard.press(key);
    await expect(frame.getByRole("radio", { name })).toBeChecked();
    const [view, target] = [await box(group), await box(item(name))];
    // 긴 항목은 보이는 폭보다 넓을 수 있다 — 시작 쪽이 보이면 된다.
    expect(target.x).toBeGreaterThanOrEqual(view.x + 3);
    expect(target.x).toBeLessThan(view.x + view.width / 2);
    // 링 2px가 트랙의 위아래 여백 3px 안에 들어간다.
    expect(await item(name).evaluate((el) => getComputedStyle(el).outlineOffset)).toBe("0px");
    expect(target.y - view.y).toBe(3);
    expect(view.y + view.height - target.y - target.height).toBe(3);
  }
});

test("RadioGroup segmented: 큰 글자에서는 트랙이 자라고 옆의 높은 요소에는 맞춰 늘어나지 않는다", async ({ page }) => {
  await open(page, "radiogroup--motion-demo");
  const frame = page.getByTestId("motion-segmented");
  const group = frame.getByRole("radiogroup");
  await frame.evaluate((el) => (el.style.cssText = "display: flex; height: 200px"));
  expect((await box(group)).height).toBe(40);
  await page.evaluate(() => (document.documentElement.style.fontSize = "48px"));
  const label = await box(group.locator(".dds-radio__label").first());
  const view = await box(group);
  expect(view.height).toBeGreaterThan(40);
  expect(label.y).toBeGreaterThanOrEqual(view.y);
  expect(label.y + label.height).toBeLessThanOrEqual(view.y + view.height);
});

test("RadioGroup 가로: 좁으면 글자를 찌그러뜨리지 않고 다음 줄로 넘긴다", async ({ page }) => {
  await open(page, "radiogroup--state-matrix-story");
  const group = page.getByRole("radiogroup", { name: "horizontal enabled" });
  const labels = group.locator(".dds-radio__label");
  for (const label of await labels.all()) await setText(label, "이번 주 전체");
  await width(group, 220);
  const rows = await group.locator(".dds-radio").evaluateAll((els) => els.map((el) => el.getBoundingClientRect()));
  expect(rows.map((row) => row.height)).toEqual([19, 19, 19]);
  expect(rows[2]!.top).toBeGreaterThan(rows[0]!.top);
});

test("RadioGroup segmented: 선택한 항목이 나중에 나타나도 보이는 곳까지 스크롤한다", async ({ page }) => {
  await open(page, "radiogroup--motion-demo");
  const frame = page.getByTestId("motion-segmented");
  const group = frame.getByRole("radiogroup");
  const late = frame.locator(".dds-radio", { hasText: "휴지통" });
  const toggle = page.getByTestId("toggle-extra");
  await toggle.click();
  await late.click();
  await toggle.click();
  await expect(late).toHaveCount(0);
  await width(frame, 140);
  await group.evaluate((el) => (el.scrollLeft = 0));

  await toggle.click();
  await expect(late).toHaveAttribute("data-state", "checked");
  const [view, target] = [await box(group), await box(late)];
  expect(target.x).toBeGreaterThanOrEqual(view.x);
  expect(target.x + target.width).toBeLessThanOrEqual(view.x + view.width);

  // 선택이 그대로면 사용자가 옮긴 스크롤 위치를 건드리지 않는다.
  await group.evaluate((el) => (el.scrollLeft = 0));
  await page.getByTestId("toggle-wide").click();
  await expect(group).toContainText("아주 긴 내 항목 라벨");
  expect(await group.evaluate((el) => el.scrollLeft)).toBe(0);
});

test("RadioGroup: 여러 줄 라벨이면 원이 첫 줄 가운데에 있다", async ({ page }) => {
  await open(page, "radiogroup--functional-demo");
  const item = page.locator(".dds-radio").first();
  const label = item.locator(".dds-radio__label");
  const offset = async () => (await box(item.locator(".dds-radio__box"))).y - (await box(item)).y;
  const single = await offset();
  await width(page.getByRole("radiogroup"), 160);
  await setText(label, LONG_TEXT);
  expect((await box(label)).height).toBeGreaterThan(38);
  expect(await offset()).toBe(single);
});

for (const theme of ["light", "dark"]) {
  test(`RadioGroup segmented: 선택 칸이 트랙보다 밝다 — ${theme}`, async ({ page }) => {
    await open(page, "radiogroup--motion-demo", `&globals=theme:${theme}`);
    const group = page.getByTestId("motion-segmented").getByRole("radiogroup");
    const thumb = group.locator(".dds-radio-group__indicator");
    const light = (color: string) => color.match(/\d+/g)!.slice(0, 3).reduce((sum, n) => sum + Number(n), 0);
    const isRaised = async () => light(await background(thumb)) > light(await background(group));
    expect(await isRaised()).toBe(true);
    // 반대 테마 스코프로 감싸도 가장 가까운 스코프를 따른다.
    await page.getByTestId("motion-segmented").evaluate((el, t) => (el.dataset.ddsTheme = t), theme === "light" ? "dark" : "light");
    expect(await isRaised()).toBe(true);
  });
}

for (const [id, item, desktop] of [
  ["checkbox--with-label", ".dds-checkbox", 19],
  ["switch--with-label", ".dds-switch", 22],
  ["radiogroup--functional-demo", ".dds-radio", 19],
] as const) {
  test(`${item} 라벨 행: 모바일 밀도 44, 데스크톱 ${desktop}`, async ({ page }) => {
    await open(page, id);
    expect((await box(page.locator(item).first())).height).toBe(desktop);
    await open(page, id, MOBILE_DENSITY);
    const row = await box(page.locator(item).first());
    expect(row.height).toBe(44);
    // 위아래 가장자리도 이 행을 누른다.
    for (const y of [row.y + 1, row.y + row.height - 1]) {
      const hit = await page.evaluate(([x, top]) => Boolean(document.elementFromPoint(x, top)?.closest("label")), [row.x + 4, y] as const);
      expect(hit).toBe(true);
    }
  });

  test(`${item} 라벨: 공백 없는 긴 글자가 상자를 넘지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await open(page, id);
    await setText(page.locator(`${item}__label`).first(), LONG_WORD);
    expect(await documentWidth(page)).toBe(320);
  });
}

test("RadioGroup 세로: 모바일 밀도에서 행 사이에 눌리지 않는 틈이 없다", async ({ page }) => {
  await open(page, "radiogroup--functional-demo", MOBILE_DENSITY);
  const [first, second] = [await box(page.locator(".dds-radio").nth(0)), await box(page.locator(".dds-radio").nth(1))];
  expect(second.y).toBe(first.y + first.height);
});

test("RadioGroup 세로: 모바일 밀도에서도 라벨 없는 항목과 감싼 항목은 맞닿지 않는다", async ({ page }) => {
  const gap = (selector: string) =>
    page.locator(selector).evaluateAll(([a, b]) => b!.getBoundingClientRect().top - a!.getBoundingClientRect().bottom);

  await open(page, "radiogroup--functional-demo", MOBILE_DENSITY);
  await page.locator(".dds-radio__label").evaluateAll((els) => els.forEach((el) => el.remove()));
  expect(await gap(".dds-radio")).toBe(12);

  await open(page, "radiogroup--functional-demo", MOBILE_DENSITY);
  await page.locator(".dds-radio").evaluateAll((els) =>
    els.forEach((el) => {
      const card = document.createElement("div");
      card.className = "card";
      el.replaceWith(card);
      card.append(el);
    }),
  );
  expect(await gap(".card")).toBe(12);
});

for (const [id, item] of [
  ["checkbox--with-label", ".dds-checkbox"],
  ["switch--with-label", ".dds-switch"],
  ["radiogroup--functional-demo", ".dds-radio"],
  ["radiogroup--motion-demo", ".dds-radio"],
] as const) {
  test(`${id}: hidden이면 라벨과 상자까지 사라진다`, async ({ page }) => {
    await open(page, id);
    const label = page.locator(item).first();
    await label.evaluate((el: HTMLElement) => (el.hidden = true));
    await expect(label).toBeHidden();
  });
}

test("ToggleGroup 가로: 포커스 링이 스크롤 영역 안에 다 보이고 모바일 조작 영역은 44다", async ({ page }) => {
  await open(page, "togglegroup--functional-demo", MOBILE_DENSITY);
  await page.getByRole("button", { name: "데모 열기" }).click();
  const group = page.getByRole("radiogroup", { name: "미리보기 너비" });
  const item = group.getByRole("radio", { name: "좁게" });
  await page.getByRole("button", { name: "데모 닫기" }).focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Home");
  await expect(item).toBeFocused();
  // 링의 바깥 끝 = outline-offset + 두께. 0 이하라야 잘리는 변이 없다.
  expect(await item.evaluate((el) => parseFloat(getComputedStyle(el).outlineOffset) + parseFloat(getComputedStyle(el).outlineWidth))).toBeLessThanOrEqual(0);

  const reach = await item.evaluate((el) => {
    const r = el.getBoundingClientRect();
    let count = 0;
    for (let y = r.top - 9.5; y < r.bottom + 10; y += 1) {
      if (el.contains(document.elementFromPoint(r.left + r.width / 2, y))) count += 1;
    }
    return count;
  });
  expect(reach).toBeGreaterThanOrEqual(44);
  // 넓힌 만큼 되당겨 배치 높이는 보이는 40 그대로고, 세로 스크롤은 생기지 않는다.
  expect((await box(group.locator(".."))).height - (await box(group.locator("../p"))).height - 8).toBe(40);
  expect(await group.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
});

test("FilterChip: 긴 글자는 말줄임하고, 켜고 꺼도 폭이 같고, 켜진 채 비활성이면 회색이다", async ({ page }) => {
  await open(page, "chip--functional-demo");
  const chip = page.getByRole("button", { name: "내 글" });
  const off = (await box(chip)).width;
  await chip.click();
  await expect(chip).toHaveAttribute("aria-pressed", "true");
  expect((await box(chip)).width).toBeCloseTo(off, 1);

  await chip.evaluate((el: HTMLButtonElement) => (el.disabled = true));
  await expect(chip).toHaveCSS("background-color", await token(chip, "--dds-color-bg-disabled"));
  await expect(chip).toHaveCSS("color", await token(chip, "--dds-color-fg-disabled"));

  await width(chip.locator(".."), 200);
  await chip.evaluate((el, text) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    walker.nextNode()!.textContent = text;
  }, LONG_WORD);
  expect(await page.locator(".dds-chip--filter").evaluate((el) => [el.clientWidth, el.scrollWidth])).toEqual([200, 200]);
});

test("Switch labelPlacement=start: 폭이 늘어나면 라벨은 앞, 트랙은 끝에 선다", async ({ page }) => {
  await open(page, "switch--state-matrix-story");
  const row = page.locator(".dds-switch--label_start");
  const [view, label, track] = [await box(row), await box(row.locator(".dds-switch__label")), await box(row.locator(".dds-switch__track"))];
  expect(view.width).toBe(240);
  expect(label.x).toBe(view.x);
  expect(track.x + track.width).toBe(view.x + view.width);
});

test("Switch·Slider: 오류면 컨트롤에 critical 선이 생기고 비활성이면 생기지 않는다", async ({ page }) => {
  await open(page, "switch--with-label");
  const control = page.getByRole("switch");
  const track = page.locator(".dds-switch__track");
  const critical = await token(track, "--dds-color-stroke-critical");
  const line = (color: string) => new RegExp(`^${color.replace(/[()]/g, "\\$&")} 0px 0px 0px 1px`);
  await expect(track).not.toHaveCSS("box-shadow", line(critical));
  await control.evaluate((el) => el.setAttribute("aria-invalid", "true"));
  await expect(track).toHaveCSS("box-shadow", line(critical));
  await control.evaluate((el: HTMLInputElement) => (el.disabled = true));
  await expect(track).toHaveCSS("box-shadow", "none");

  await open(page, "slider--state-matrix");
  const slider = page.getByRole("slider", { name: "값 0", exact: true });
  // 값 0의 엄지는 왼쪽 끝에 붙는다 — 1px 안쪽은 엄지 테두리다.
  const edge = async () => pixel(page, slider, 1 / (await box(slider)).width);
  const normal = await edge();
  await slider.evaluate((el) => el.setAttribute("aria-invalid", "true"));
  expect(await edge()).toBe(critical);
  await slider.evaluate((el) => el.setAttribute("aria-invalid", "false"));
  expect(await edge()).toBe(normal);
});

test("Slider: RTL에서 채움이 손잡이와 같은 쪽에 있다", async ({ page }) => {
  await open(page, "slider--state-matrix");
  const slider = page.getByRole("slider", { name: "투명도" });
  const fill = await token(slider, "--dds-color-bg-brand-solid");
  // 값 75 — 시작 쪽 10%는 채워지고 끝 쪽 10%는 비어 있다.
  expect([(await pixel(page, slider, 0.1)) === fill, (await pixel(page, slider, 0.9)) === fill]).toEqual([true, false]);
  await page.evaluate(() => (document.documentElement.dir = "rtl"));
  expect([(await pixel(page, slider, 0.1)) === fill, (await pixel(page, slider, 0.9)) === fill]).toEqual([false, true]);
});

test("Slider controlled: step에 안 맞는 값이면 채움이 브라우저가 맞춘 값을 따른다", async ({ page }) => {
  await open(page, "slider--off-step-demo");
  const slider = page.getByRole("slider");
  await expect(slider).toHaveValue("60");
  await expect(slider).toHaveAttribute("style", /--dds-slider-fill: 60%/);
});
