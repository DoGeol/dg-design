import { expect, test, type Locator, type Page } from "@playwright/test";

/** 고대비(forced-colors) — 배경·그림자가 지워져도 상태가 시스템 색과 테두리로 남아야 한다. */
const open = (page: Page, id: string) => page.goto(`/iframe.html?id=${id}&viewMode=story`);
const style = (l: Locator, prop: string) =>
  l.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);

/** 시스템 색이 이 환경에서 실제로 어떤 값인지 읽는다. */
const systemColors = (page: Page) =>
  page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement("i"));
    const read = (name: string) => {
      probe.style.color = name;
      return getComputedStyle(probe).color;
    };
    const colors = {
      canvas: read("Canvas"),
      text: read("CanvasText"),
      highlight: read("Highlight"),
      gray: read("GrayText"),
    };
    probe.remove();
    return colors;
  });

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`고대비 ${colorScheme}`, () => {
    test.beforeEach(({ page }) => page.emulateMedia({ forcedColors: "active", colorScheme }));

    test("Switch: 켜짐·꺼짐·비활성의 트랙과 썸이 보인다", async ({ page }) => {
      await open(page, "switch--state-matrix-story");
      const c = await systemColors(page);
      const track = (name: string) =>
        page.locator(".dds-switch", { has: page.getByRole("switch", { name, exact: true }) }).locator(".dds-switch__track");
      const look = async (name: string) => ({
        border: await style(track(name), "border-top-color"),
        fill: await style(track(name), "background-color"),
        thumb: await style(track(name).locator(".dds-switch__thumb"), "background-color"),
        width: await style(track(name), "border-top-width"),
      });

      expect(await look("medium unchecked enabled")).toEqual({ border: c.text, fill: c.canvas, thumb: c.text, width: "1px" });
      expect(await look("medium unchecked disabled")).toEqual({ border: c.gray, fill: c.canvas, thumb: c.gray, width: "1px" });
      expect(await look("medium checked disabled")).toEqual({ border: c.gray, fill: c.canvas, thumb: c.gray, width: "1px" });

      const on = await look("medium checked enabled");
      expect(on.fill).toBe(c.highlight);
      expect(on.thumb).not.toBe(on.fill);

      // 테두리를 더해도 썸은 트랙 좌우 2px 안에 그대로 있다.
      for (const [name, side] of [["medium unchecked enabled", "left"], ["medium checked enabled", "right"]] as const) {
        const gap = await track(name).evaluate((el, s) => {
          const t = el.getBoundingClientRect();
          const k = el.querySelector(".dds-switch__thumb")!.getBoundingClientRect();
          return Math.abs(t[s] - k[s]);
        }, side);
        expect(gap, name).toBe(2);
      }
    });

    test("Switch: 켜진 채 hover해도 채움이 남는다", async ({ page }) => {
      await open(page, "switch--with-label");
      const c = await systemColors(page);
      await page.locator(".dds-switch__label").click();
      await page.locator(".dds-switch__label").hover();
      await expect(page.locator(".dds-switch__track")).toHaveCSS("background-color", c.highlight);
    });

    test("RadioGroup: 선택 점과 segmented 선택 테두리가 보인다", async ({ page }) => {
      await open(page, "radiogroup--motion-demo");
      const c = await systemColors(page);
      const checked = page.getByTestId("motion-default").locator('.dds-radio[data-state="checked"] .dds-radio__dot');
      expect(await style(checked, "background-color")).toBe(c.highlight);

      const indicator = (id: string) => page.getByTestId(id).locator(".dds-radio-group__indicator");
      expect(await style(indicator("motion-segmented"), "border-top-width")).toBe("2px");
      expect(await style(indicator("motion-segmented"), "border-top-color")).toBe(c.highlight);
      expect(await style(indicator("motion-disabled-segmented"), "border-top-color")).toBe(c.gray);
      // 비활성 항목의 배경이 그 아래 선택 표시를 덮지 않는다.
      const item = page.getByTestId("motion-disabled-segmented").locator('.dds-radio[data-state="checked"]');
      expect(await style(item, "background-color")).toMatch(/, 0\)$/);
    });

    test("Tabs: 활성 탭에만 밑줄이 있고 높이는 그대로다", async ({ page }) => {
      await open(page, "tabs--state-matrix");
      const c = await systemColors(page);
      await expect(page.getByRole("tab")).toHaveCount(3);
      expect(await style(page.getByRole("tablist"), "border-bottom-width")).toBe("1px");
      for (const tab of await page.getByRole("tab").all()) {
        expect(await style(tab, "border-bottom-width")).toBe("0px");
        expect(await tab.evaluate((el) => (el as HTMLElement).offsetHeight)).toBe(40);
      }
      expect(await style(page.locator(".dds-tabs__indicator"), "border-bottom-color")).toBe(c.highlight);
    });

    test("Pagination: 현재 쪽만 테두리가 있다", async ({ page }) => {
      await open(page, "pagination--functional-demo");
      const c = await systemColors(page);
      const current = page.locator('[aria-current="page"]');
      expect(await style(current, "border-top-width")).toBe("2px");
      expect(await style(current, "border-top-color")).toBe(c.highlight);
      expect(await style(page.getByRole("link", { name: "4", exact: true }), "border-top-width")).toBe("0px");
    });

    test("Progress·Skeleton·Spinner·NotificationBadge·Button: 배경 없이도 그려진다", async ({ page }) => {
      await open(page, "progress--state-matrix");
      const c = await systemColors(page);
      expect(await style(page.locator(".dds-progress").first(), "border-top-width")).toBe("1px");
      expect(await style(page.locator(".dds-progress__indicator").first(), "background-color")).toBe(c.highlight);

      await open(page, "skeleton--state-matrix");
      expect(await style(page.locator(".dds-skeleton").first(), "border-top-color")).toBe(c.gray);

      await open(page, "spinner--playground");
      expect(await style(page.locator(".dds-spinner"), "border-top-color")).toBe(c.canvas);
      expect(await style(page.locator(".dds-spinner"), "border-bottom-color")).toBe(c.text);

      await open(page, "notificationbadge--state-matrix");
      expect(await style(page.locator(".dds-notification-badge--dot").first(), "background-color")).toBe(c.highlight);
      expect(await style(page.locator(".dds-notification-badge--pill").first(), "border-top-width")).toBe("1px");

      await open(page, "button--all-combinations");
      for (const [variant, width] of [["solid", "1px"], ["weak", "1px"], ["ghost", "0px"]] as const) {
        expect(await style(page.locator(`.dds-button--variant_${variant}`).first(), "border-top-width"), variant).toBe(width);
      }
    });

    test("Slider: 트랙이 보이고 채운 쪽과 남은 쪽이 다르다", async ({ page }) => {
      await open(page, "slider--state-matrix");
      const slider = page.getByRole("slider", { name: "값 50", exact: true });
      await slider.scrollIntoViewIfNeeded();
      const box = (await slider.boundingBox())!;
      // 트랙 배경은 가상 요소라 computed로 읽을 수 없다 — 같은 크기 조각의 픽셀을 비교한다.
      const patch = (x: number, y: number) =>
        page.screenshot({ clip: { x: Math.round(x), y: Math.round(y), width: 8, height: 8 } });
      const middle = box.y + box.height / 2 - 4;
      const filled = await patch(box.x + box.width * 0.25, middle);
      const rest = await patch(box.x + box.width * 0.75, middle);
      const blank = await patch(box.x + box.width * 0.25, box.y);
      expect(filled.equals(blank)).toBe(false);
      expect(rest.equals(blank)).toBe(false);
      expect(filled.equals(rest)).toBe(false);
    });
  });
}

test("고대비 모드: 구분선, 켜진 칩, 입력 포커스가 보인다", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  const style = (selector: string, prop: "backgroundColor" | "borderTopWidth" | "outlineStyle") =>
    page.locator(selector).first().evaluate((el, name) => getComputedStyle(el)[name], prop);

  await page.goto("/iframe.html?id=separator--state-matrix&viewMode=story");
  const canvas = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(await style(".dds-separator", "backgroundColor")).not.toBe(canvas);

  await page.goto("/iframe.html?id=filtertoolbox--state-matrix&viewMode=story");
  expect(await style(".dds-chip--filter[aria-pressed='true']", "borderTopWidth")).toBe("2px");
  expect(await style(".dds-chip--filter[aria-pressed='false']", "borderTopWidth")).toBe("1px");
  expect(await style(".dds-select__trigger--variant_chip[data-active]", "borderTopWidth")).toBe("2px");
  expect(await style(".dds-select__trigger--variant_chip:not([data-active])", "borderTopWidth")).toBe("1px");

  await page.goto("/iframe.html?id=textfield--state-matrix-story&viewMode=story");
  await page.getByRole("textbox").first().focus();
  expect(await style(".dds-text-field:focus-visible", "outlineStyle")).toBe("solid");
});
