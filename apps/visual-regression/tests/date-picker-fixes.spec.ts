import { expect, test, type Page } from "@playwright/test";

const story = (id: string) => `/iframe.html?id=${id}&viewMode=story`;
const trigger = (page: Page) => page.locator("#storybook-root .dds-date-picker__trigger");

async function openPicker(page: Page, id: string, params = "") {
  await page.goto(story(id) + params);
  await trigger(page).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator('[data-date][tabindex="0"]')).toBeFocused();
  await dialog.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
  return dialog;
}

test.describe("DatePicker 트리거 요약", () => {
  for (const [id, width] of [
    ["daterangepicker--zoned-date-time-range", 390], ["daterangepicker--zoned-date-time-range", 320],
    ["daterangepicker--local-date-time-range", 320],
  ] as const) {
    test(`${id}: ${width}px에서 줄바꿈하고 페이지를 넘치지 않는다`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(story(id));
      const size = await trigger(page).evaluate((element) => ({
        client: element.clientWidth, scroll: element.scrollWidth,
        clientHeight: element.clientHeight, scrollHeight: element.scrollHeight,
        page: document.documentElement.scrollWidth,
      }));
      expect(size.scroll).toBeLessThanOrEqual(size.client);
      expect(size.scrollHeight).toBeLessThanOrEqual(size.clientHeight);
      expect(size.page).toBe(width);
    });
  }

  test("한 줄 요약의 높이는 필드 높이 그대로다", async ({ page }) => {
    await page.goto(story("datepicker--functional-demo"));
    const { height, field } = await trigger(page).evaluate((element) => ({
      height: element.getBoundingClientRect().height,
      field: parseFloat(getComputedStyle(element).getPropertyValue("--dds-size-field-height")),
    }));
    expect(height).toBe(field);
  });
});

test("라벨의 높이와 입력 상자까지의 간격이 Field와 같다", async ({ page }) => {
  await page.goto(story("datepicker--field-states"));
  const measure = async (label: string, control: string) => {
    const top = (await page.locator(label).first().boundingBox())!;
    const box = (await page.locator(control).first().boundingBox())!;
    return { label: top.height, gap: box.y - top.y - top.height };
  };
  expect(await measure(".dds-date-picker__label", ".dds-date-picker__trigger")).toEqual(
    await measure(".dds-field__label", ".dds-field > .dds-date-picker"),
  );
});

test.describe("DatePicker 직접 입력", () => {
  test("ko-KR에서 한 글자씩 친 날짜를 확정한다", async ({ page }) => {
    const dialog = await openPicker(page, "datepicker--functional-demo");
    const input = dialog.getByRole("textbox");
    await input.click();
    await input.press("ControlOrMeta+a");
    await input.pressSequentially("2026-10-15", { delay: 10 });
    await expect(input).toHaveValue("2026-10-15");
    await input.press("Enter");
    await expect(dialog).toBeHidden();
    await expect(page.locator('input[name="visitDate"]')).toHaveValue("2026-10-15");
  });

  test("중간 글자를 고쳐도 커서가 끝으로 튀지 않는다", async ({ page }) => {
    const dialog = await openPicker(page, "datepicker--local-date-time");
    const input = dialog.getByRole("textbox", { name: "Date" });
    await input.click();
    await input.evaluate((element: HTMLInputElement) => element.setSelectionRange(5, 5));
    await page.keyboard.press("Backspace");
    await page.keyboard.type("5");
    await expect(input).toHaveValue("09/25/2026");
    expect(await input.evaluate((element: HTMLInputElement) => element.selectionStart)).toBe(5);
  });

  for (const [name, width] of [["팝오버", 1280], ["시트", 375]] as const) {
    test(`${name}: Escape는 단일 날짜 초안을 버린다`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      const dialog = await openPicker(page, "datepicker--functional-demo");
      await dialog.getByRole("textbox").fill("2026.09.03");
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(trigger(page)).toBeFocused();
      await expect(trigger(page)).toContainText("27");
      await expect(page.locator('input[name="visitDate"]')).toHaveValue("2026-09-27");
    });
  }
});

test.describe("DatePicker 낮은 화면", () => {
  test.describe("터치", () => {
    test.use({ hasTouch: true });
    for (const id of ["daterangepicker--local-date-time-range", "datepicker--local-date-time", "daterangepicker--functional-demo"]) {
      for (const [width, height] of [[390, 844], [375, 667], [320, 568]] as const) {
        test(`시트 ${id} ${width}x${height}: 달력이 줄지 않고 함께 스크롤하며 제목·행동 줄은 고정`, async ({ page }) => {
          await page.setViewportSize({ width, height });
          const dialog = await openPicker(page, id, "&globals=density:mobile");
          // 달력이 눌려 안에서 따로 스크롤되지 않는다.
          const calendar = await dialog.locator(".dds-date-picker__calendar-scroll")
            .evaluate((element) => ({ visible: element.clientHeight, content: element.scrollHeight }));
          expect(calendar.visible).toBeGreaterThanOrEqual(calendar.content);
          const metrics = () => dialog.evaluate((element) => {
            const box = (selector: string) => {
              const { top, bottom } = element.querySelector(selector)!.getBoundingClientRect();
              return { top, bottom };
            };
            return {
              scroll: box(".dds-date-picker__scroll"), title: box(".dds-sheet__title"), nav: box(".dds-date-picker-calendar__nav"),
              actions: box(".dds-date-picker__actions"), focused: box('[data-date][tabindex="0"]'),
              overflow: element.scrollHeight - element.clientHeight,
            };
          });
          const opened = await metrics();
          expect(opened.overflow).toBe(0);
          // 선택일은 보이고, 달력이 들어가는 높이라면 월 제목도 잘리지 않는다.
          expect(opened.focused.top).toBeGreaterThanOrEqual(opened.scroll.top - 0.5);
          expect(opened.focused.bottom).toBeLessThanOrEqual(opened.scroll.bottom + 0.5);
          if (opened.scroll.bottom - opened.scroll.top >= calendar.content) {
            expect(opened.nav.top).toBeGreaterThanOrEqual(opened.scroll.top - 0.5);
          }

          // 맨 위로 올리면 첫 입력칸이, 어디서든 제목과 행동 줄이 화면 안에 있다.
          await dialog.locator(".dds-date-picker__scroll").evaluate((element) => { element.scrollTop = 0; });
          await expect(dialog.getByRole("textbox").first()).toBeInViewport({ ratio: 1 });
          const top = await metrics();
          expect(top.title).toEqual(opened.title);
          expect(top.actions).toEqual(opened.actions);
          expect(top.actions.bottom).toBeLessThanOrEqual(height);
        });
      }
    }
  });

  for (const height of [720, 600]) {
    test(`팝오버: 1280x${height}에서 트리거가 가운데여도 입력칸과 적용 버튼에 닿는다`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height });
      await page.goto(story("daterangepicker--local-date-time-range"));
      await page.addStyleTag({ content: `#storybook-root { padding-top: ${height / 2 - 60}px; }` });
      await trigger(page).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog.locator('[data-date][tabindex="0"]')).toBeFocused();
      await dialog.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
      const box = (await dialog.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
      for (const target of [dialog.getByRole("textbox").first(), dialog.getByRole("button", { name: "Apply" })]) {
        await target.scrollIntoViewIfNeeded();
        await expect(target).toBeInViewport({ ratio: 1 });
      }
    });
  }

  for (const id of ["datepicker--local-date-time", "daterangepicker--local-date-time-range", "daterangepicker--functional-demo"]) {
    for (const density of ["desktop", "mobile"]) {
      test(`팝오버 ${id} · ${density}: 화면보다 크면 행동 줄은 남고 입력·달력만 스크롤한다`, async ({ page }) => {
        await page.setViewportSize({ width: 1024, height: 460 });
        const dialog = await openPicker(page, id, `&globals=density:${density}`);
        const metrics = () => dialog.evaluate((element) => {
          const box = (target: Element) => {
            const { top, bottom } = target.getBoundingClientRect();
            return { top, bottom };
          };
          const buttons = [...element.querySelectorAll(".dds-date-picker__actions button")];
          return {
            panel: box(element), actions: box(element.querySelector(".dds-date-picker__actions")!),
            focused: box(document.activeElement!), hidden: element.scrollHeight - element.clientHeight,
            // 스크롤되는 내용에 덮이지 않고 눌린다.
            pressable: buttons.every((button) => {
              const { x, y, width, height } = button.getBoundingClientRect();
              return button.contains(document.elementFromPoint(x + width / 2, y + height / 2));
            }),
          };
        });
        const opened = await metrics();
        expect(opened.hidden).toBeGreaterThan(0);
        expect(opened.pressable).toBe(true);
        expect(opened.actions.bottom).toBeLessThanOrEqual(opened.panel.bottom);
        // 선택일이 행동 줄 뒤에 숨지 않는다.
        expect(opened.focused.top).toBeGreaterThanOrEqual(opened.panel.top);
        expect(opened.focused.bottom).toBeLessThanOrEqual(opened.actions.top + 0.5);
        for (const edge of [0, 9999]) {
          await dialog.evaluate((element, top) => { element.scrollTop = top; }, edge);
          const scrolled = await metrics();
          expect(scrolled.actions).toEqual(opened.actions);
          expect(scrolled.pressable).toBe(true);
        }
      });
    }
  }

  for (const [name, target] of [["선택일", '[data-date][tabindex="0"]'], ["프리셋", ".dds-date-picker__presets button"]] as const) {
    test(`팝오버: 행동 줄이 높아져도 포커스된 ${name}을 덮지 않는다`, async ({ page }) => {
      await page.setViewportSize({ width: 1024, height: 460 });
      const dialog = await openPicker(page, "datepicker--functional-demo");
      const focused = dialog.locator(target);
      await focused.focus();
      const footer = dialog.locator(".dds-date-picker__footer");
      const before = (await footer.boundingBox())!.height;
      // 이 스토리에는 거부되는 프리셋이 없어, 오류 문구나 긴 버튼 글자가 높이를 늘린 것을 흉내 낸다.
      await footer.evaluate((element) => { element.style.minHeight = "140px"; });
      expect((await footer.boundingBox())!.height).toBeGreaterThan(before + 60);
      await expect.poll(async () => {
        const box = (await focused.boundingBox())!;
        return box.y + box.height - (await footer.boundingBox())!.y;
      }).toBeLessThanOrEqual(0);
      await expect(focused).toBeFocused();
    });
  }

  test("팝오버: 자리를 차지하는 스크롤바가 생겨도 두 달이 가로로 남는다", async ({ playwright, baseURL }) => {
    // Playwright는 스크롤바를 숨긴 채 브라우저를 띄운다 — Windows처럼 폭을 차지하는 스크롤바를 따로 만든다.
    const browser = await playwright.chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] });
    const page = await browser.newPage({ baseURL, viewport: { width: 1280, height: 400 } });
    await page.goto(story("daterangepicker--functional-demo"));
    await page.addStyleTag({ content: ".dds-date-picker__popover::-webkit-scrollbar { width: 15px; }" });
    await trigger(page).click();
    const dialog = page.getByRole("dialog");
    expect(await dialog.evaluate((element) => element.offsetWidth - element.clientWidth)).toBeGreaterThan(10);
    const [first, second] = await Promise.all([0, 1].map((index) => dialog.getByRole("grid").nth(index).boundingBox()));
    expect(second!.x).toBeGreaterThan(first!.x);
    expect(Math.abs(second!.y - first!.y)).toBeLessThan(2);
    await browser.close();
  });
});

test.describe("DatePicker 달력 표시", () => {
  for (const theme of ["light", "dark"]) {
    test(`선택일의 키보드 포커스에 대비색 안쪽 링이 있다 · ${theme}`, async ({ page }) => {
      await page.goto(`${story("daterangepicker--functional-demo")}&globals=theme:${theme}`);
      await trigger(page).focus();
      await page.keyboard.press("Enter");
      const dialog = page.getByRole("dialog");
      const style = (date: string) => dialog.locator(`[data-date="${date}"]`).first().evaluate((element) => {
        const { backgroundColor, color, boxShadow } = getComputedStyle(element);
        return { backgroundColor, color, boxShadow };
      });
      await expect(dialog.locator('[data-date="2026-09-27"]').first()).toBeFocused();
      const focused = await style("2026-09-27");
      expect(focused.boxShadow).toContain(focused.color);
      expect(focused.boxShadow).toContain("4px inset");
      expect(focused.color).not.toBe(focused.backgroundColor);
      // 범위 안에서 옮겨도 링이 따라간다.
      await page.keyboard.press("ArrowRight");
      await expect(dialog.locator('[data-date="2026-09-28"]').first()).toBeFocused();
      expect((await style("2026-09-28")).boxShadow).toBe(focused.boxShadow);
      expect((await style("2026-09-27")).boxShadow).toBe("none");
    });
  }

  test("고대비 모드에서 범위·비활성·포커스가 구분된다", async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
    await page.goto(story("datepicker--functional-demo"));
    const system = await page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement("div"));
      const read = (color: string) => { probe.style.color = color; return getComputedStyle(probe).color; };
      const colors = { highlight: read("Highlight"), highlightText: read("HighlightText"), gray: read("GrayText"), text: read("CanvasText") };
      probe.remove();
      return colors;
    });
    await trigger(page).focus();
    await page.keyboard.press("Enter");
    const day = (date: string) => page.getByRole("dialog").locator(`[data-date="${date}"]`).first();
    await expect(day("2026-09-27")).toBeFocused();
    await expect(day("2026-09-27")).toHaveCSS("background-color", system.highlight);
    await expect(day("2026-09-27")).toHaveCSS("color", system.highlightText);
    await expect(day("2026-09-27")).toHaveCSS("outline-color", system.highlightText);
    await expect(day("2026-09-26")).toHaveCSS("color", system.text);
    // minValue(9월 1일) 이전 날짜
    await expect(day("2026-08-31")).toHaveCSS("color", system.gray);

    await page.goto(story("daterangepicker--functional-demo"));
    await trigger(page).click();
    // 10월 날짜는 9월 표 끝에도 흐리게 나온다 — 둘째 달 표에서 본다.
    const october = (date: string) => page.getByRole("grid").last().locator(`[data-date="${date}"]`);
    for (const cell of [day("2026-09-27"), day("2026-09-29"), october("2026-10-02")]) {
      await expect(cell).toHaveCSS("background-color", system.highlight);
    }
    await expect(october("2026-10-03")).not.toHaveCSS("background-color", system.highlight);
  });
});
