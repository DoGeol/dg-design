import { expect, test, type Locator, type Page } from "@playwright/test";

/** 토큰·스타일 리뷰 회귀 — 색·크기·미디어 쿼리는 실제 브라우저의 계산값이 있어야 잰다. */
const open = async (page: Page, id: string, query = "") => {
  await page.goto(`/iframe.html?id=${id}&viewMode=story${query}`);
  await expect(page.locator("#storybook-root > *").first()).toBeVisible();
};
const MOBILE_DENSITY = "&globals=density:mobile";
const DARK = "&globals=theme:dark";

const css = (locator: Locator, name: string) =>
  locator.evaluate((el, prop) => getComputedStyle(el).getPropertyValue(prop), name);
const height = (locator: Locator) => locator.evaluate((el) => (el as HTMLElement).offsetHeight);
/** 색 토큰을 지금 테마의 rgb로 읽는다. */
const token = (page: Page, name: string) =>
  page.evaluate((n) => {
    const probe = document.body.appendChild(document.createElement("i"));
    probe.style.color = `var(${n})`;
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, name);
/** 요소를 찍어 한 점의 색을 읽는다 — Slider 트랙은 벤더 의사요소라 computed style로 못 읽는다. */
const pixel = async (page: Page, locator: Locator, x: number, fromMiddle = 0) => {
  const png = (await locator.screenshot()).toString("base64");
  return page.evaluate(
    async ([data, ratio, offset]) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0);
      const [r, g, b] = context.getImageData(Math.floor(image.width * ratio), image.height / 2 + offset, 1, 1).data;
      return `rgb(${r}, ${g}, ${b})`;
    },
    [png, x, fromMiddle] as const,
  );
};

test.describe("밀도 속성이 없는 터치 기기", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("입력 글자는 16px 이상이고 데스크톱 높이는 그대로다", async ({ page }) => {
    await open(page, "textfield--state-matrix-story");
    for (const [size, px] of [["xsmall", 28], ["medium", 40], ["large", 52]] as const) {
      const input = page.getByRole("textbox", { name: `${size} default`, exact: true });
      expect(parseFloat(await css(input, "font-size")), size).toBeGreaterThanOrEqual(16);
      expect(await height(input), size).toBe(px);
    }

    await open(page, "textarea--state-matrix-story");
    for (const size of ["xsmall", "medium", "large"]) {
      const area = page.getByRole("textbox", { name: `${size} default`, exact: true });
      expect(parseFloat(await css(area, "font-size")), size).toBeGreaterThanOrEqual(16);
      // 글자만 커지고 줄이 그대로면 여러 줄 본문이 붙는다.
      expect(parseFloat(await css(area, "line-height")) / parseFloat(await css(area, "font-size")), size).toBeGreaterThan(1.3);
    }

    await open(page, "multiselect--search-trigger-demo");
    await expect(page.locator(".dds-multi-select__search").first()).toHaveCSS("font-size", "16px");
  });
});

test("마우스 기기의 입력 글자는 14px 그대로다", async ({ page }) => {
  await open(page, "textfield--state-matrix-story");
  await expect(page.getByRole("textbox", { name: "medium default", exact: true })).toHaveCSS("font-size", "14px");
});

test("모바일 밀도: 펼친 옵션과 트리거의 글자 크기가 같다", async ({ page }) => {
  await open(page, "select--state-matrix-story", MOBILE_DENSITY);
  await expect(page.locator(".dds-select__trigger")).toHaveCSS("font-size", "16px");
  await expect(page.locator(".dds-select__option").first()).toHaveCSS("font-size", "16px");
  await expect(page.locator(".dds-select__option").first()).toHaveCSS("min-height", "48px");
});

test("떠 있는 면은 다크에서 페이지보다 밝고 라이트에서는 같다", async ({ page }) => {
  for (const [query, same] of [["", true], [DARK, false]] as const) {
    await open(page, "select--state-matrix-story", query);
    const panel = page.locator(".dds-select__content");
    await expect(panel).toBeVisible();
    await expect(panel).toHaveCSS("background-color", await token(page, "--dds-color-bg-layer-floating"));
    const page_ = await css(page.locator("body"), "background-color");
    expect((await css(panel, "background-color")) === page_, query).toBe(same);
  }
});

test("color-scheme이 테마와 중첩 스코프를 따른다", async ({ page }) => {
  await open(page, "textfield--with-field");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await open(page, "textfield--with-field", DARK);
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await page.locator("#storybook-root").evaluate((el) => el.setAttribute("data-dds-theme", "light"));
  await expect(page.getByRole("textbox").first()).toHaveCSS("color-scheme", "light");
});

for (const [name, query] of [["light", ""], ["dark", DARK]] as const) {
  test(`Switch ${name}: 꺼진 트랙에 경계가 있고, 잠긴 스위치도 켜짐과 꺼짐이 다르게 보인다`, async ({ page }) => {
    await open(page, "switch--state-matrix-story", query);
    const part = (label: string, selector: string) =>
      page.locator(".dds-switch", { has: page.getByRole("switch", { name: label, exact: true }) }).locator(selector);
    const edge = await token(page, "--dds-color-stroke-neutral");

    await expect(part("medium unchecked enabled", ".dds-switch__track")).toHaveCSS("box-shadow", `${edge} 0px 0px 0px 1px inset`);
    for (const label of ["medium checked enabled", "medium unchecked disabled", "medium checked disabled"])
      await expect(part(label, ".dds-switch__track"), label).toHaveCSS("box-shadow", "none");

    const thumb = (label: string) => css(part(label, ".dds-switch__thumb"), "background-color");
    expect(await thumb("medium checked disabled")).toBe(await token(page, "--dds-color-fg-disabled"));
    // 꺼진 채 잠긴 노브가 활성 노브보다 진하면 비활성이 더 눈에 띈다.
    expect(await thumb("medium unchecked disabled")).toBe(await thumb("medium unchecked enabled"));
  });

  test(`Slider ${name}: 남은 구간은 옅은 면에 진한 경계, 잠긴 값도 채움으로 보인다`, async ({ page }) => {
    await open(page, "slider--state-matrix", query);
    const slider = page.getByRole("slider", { name: "값 50", exact: true });
    // 트랙 6px: 가운데는 면, 맨 윗줄(가운데 −3)은 경계.
    expect(await pixel(page, slider, 0.25)).toBe(await token(page, "--dds-color-bg-brand-solid"));
    expect(await pixel(page, slider, 0.25, -3)).toBe(await token(page, "--dds-color-bg-brand-solid"));
    expect(await pixel(page, slider, 0.75)).toBe(await token(page, "--dds-color-bg-neutral-weak-pressed"));
    expect(await pixel(page, slider, 0.75, -3)).toBe(await token(page, "--dds-color-stroke-neutral"));

    const locked = page.getByRole("slider", { name: "비활성화", exact: true });
    expect(await pixel(page, locked, 0.2)).toBe(await token(page, "--dds-color-fg-disabled"));
    expect(await pixel(page, locked, 0.75)).toBe(await token(page, "--dds-color-bg-disabled"));
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`고대비 ${colorScheme}: Slider의 채운 구간과 남은 구간이 3:1 이상 갈리고 잠겨도 그렇다`, async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active", colorScheme });
    await open(page, "slider--state-matrix");
    const luminance = (rgb: string) => {
      const [r, g, b] = rgb.match(/\d+/g)!.map((v) => {
        const c = Number(v) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a: string, b: string) => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    for (const name of ["값 50", "비활성화"]) {
      const slider = page.getByRole("slider", { name, exact: true });
      const rest = await pixel(page, slider, 0.75);
      expect(contrast(await pixel(page, slider, 0.2), rest), `${name} 채움`).toBeGreaterThanOrEqual(3);
      expect(contrast(await pixel(page, slider, 0.75, -3), rest), `${name} 경계`).toBeGreaterThanOrEqual(3);
    }
  });
}

test("TextArea 글자 수는 고정폭 숫자다", async ({ page }) => {
  await open(page, "textarea--state-matrix-story");
  await expect(page.locator(".dds-text-area__count").first()).toHaveCSS("font-variant-numeric", "tabular-nums");
});
