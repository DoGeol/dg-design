import { expect, test, type Locator, type Page } from "@playwright/test";

import { hasStory } from "./motion-helpers";

/**
 * 오버레이 공통 배선(use-overlay·use-modal-root·dialog-stack) 가운데 실제 브라우저의 스크롤·포커스·
 * 히트 테스트가 있어야 보이는 것만 둔다. 나머지는 `use-modal-root.test.tsx`·`popover-boundary.test.tsx`가 본다.
 */

const DIALOG = "dialog--functional-demo";
const STACK = "dialog--overlay-stack-demo";
const SHEET = "sheet--functional-demo";
const POPOVER = "popover--functional-demo";
const MENU = "dropdownmenu--functional-demo";
const SELECT = "select--functional-demo";
const TITLED_FORM = "dialog--titled-form-demo";
const LONG_FORM = "sheet--long-form-demo";
const HANDLE = "sheet--drag-demo";
const HANDLE_WORK = "sheet--handle-work-demo";
const LONG_POPOVER = "popover--long-content-demo";

const popover = (page: Page) => page.locator(".dds-popover__content");
const dialog = (page: Page) => page.locator(".dds-dialog__content");

async function open(page: Page, id: string) {
  test.skip(!hasStory(id), `스토리 없음: ${id}`);
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await expect(page.locator("#storybook-root button").first()).toBeVisible();
}

/** 버튼을 눌러 모달을 열고 진입 모션이 끝난 뒤 돌려준다. */
async function openPanel(page: Page, trigger: string) {
  await page.getByRole("button", { name: trigger, exact: true }).click();
  const panel = page.getByRole("dialog");
  await expect(panel).toBeVisible();
  await panel.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  return panel;
}

const rect = (locator: Locator) => locator.evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect);

/** 누른 횟수를 세는 버튼을 body에 둔다. */
async function addButton(page: Page, name: string, style: string, attribute?: string) {
  await page.evaluate(
    ([label, css, attr]) => {
      const button = document.createElement("button");
      button.textContent = label!;
      button.addEventListener("click", () => {
        button.dataset.count = String(Number(button.dataset.count ?? 0) + 1);
      });
      const layer = document.createElement("div");
      layer.style.cssText = css!;
      if (attr) layer.setAttribute(attr, "");
      layer.append(button);
      document.body.append(layer);
    },
    [name, style, attribute ?? ""] as const,
  );
  return page.getByRole("button", { name });
}

test.describe("닫히는 패널", () => {
  for (const [id, trigger, close, selector] of [
    [DIALOG, "다이얼로그 열기", "해지하기", ".dds-dialog__content"],
    [SHEET, "시트 열기", "닫기", ".dds-sheet__content"],
    [POPOVER, "메모 추가", "취소", ".dds-popover__content"],
  ] as const) {
    test(`${id}: 더블클릭해도 안쪽 버튼은 한 번만 눌린다`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await open(page, id);
      await page.getByRole("button", { name: trigger }).click();
      await expect(page.locator(selector)).toBeVisible();
      await page.evaluate((panel) => {
        document.addEventListener(
          "click",
          (event) => {
            const target = event.target as Element;
            if (!target.closest(`${panel}, .dds-dialog__overlay, .dds-sheet__overlay`)) document.body.dataset.behind = "";
            if (!target.closest(panel)) return;
            document.body.dataset.clicks = String(Number(document.body.dataset.clicks ?? 0) + 1);
          },
          true,
        );
      }, selector);

      await page.getByRole("button", { name: close }).dblclick();
      await expect(page.locator(selector)).toHaveCount(0);
      await expect(page.locator("body")).toHaveAttribute("data-clicks", "1");
      // 모달은 배경을 덮고 있는 동안 두 번째 누름을 뒤 화면에 흘리지 않는다.
      if (id !== POPOVER) await expect(page.locator("body")).not.toHaveAttribute("data-behind");
    });
  }

  for (const id of [POPOVER, MENU]) {
    test(`${id}: 트리거가 페이지의 마지막 자리여도 Tab이 닫히는 패널로 들어가지 않는다`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await open(page, id);
      await page.locator("#storybook-root button").last().focus();
      await page.keyboard.press("Enter");
      const panel = page.locator(".dds-popover__content, .dds-dropdown-menu__content");
      await expect(panel).toBeVisible();
      if (id === POPOVER) await panel.getByRole("button", { name: "저장" }).focus();
      else await expect(panel.getByRole("menuitem").first()).toBeFocused();
      await panel.evaluate((el) =>
        el.addEventListener("focusin", () => {
          if (el.dataset.state === "closed") document.body.dataset.reentered = "";
        }),
      );
      await page.keyboard.press("Tab");
      await expect(panel).toHaveCount(0);
      await expect(page.locator("body")).not.toHaveAttribute("data-reentered");
    });
  }
});

test.describe("겹친 오버레이", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, STACK);
    await page.getByRole("button", { name: "빠른 작업" }).click();
    await page.getByRole("button", { name: "담당자 바꾸기" }).click();
    await page.getByRole("textbox", { name: "메모" }).fill("초안");
    await page.getByRole("combobox", { name: "담당자" }).click();
    await expect(page.getByRole("listbox")).toBeVisible();
  });

  test("Popover 안 Dialog에서 Select를 열어도 조상과 입력값이 남는다", async ({ page }) => {
    await expect(dialog(page)).toHaveAttribute("data-state", "open");
    await expect(popover(page)).toHaveAttribute("data-state", "open");
    await expect(page.getByRole("textbox", { name: "메모" })).toHaveValue("초안");
  });

  test("배경을 누르면 맨 위 목록만, 한 번 더 누르면 Dialog가 닫힌다", async ({ page }) => {
    await page.mouse.click(4, 4);
    await expect(page.getByRole("listbox")).toHaveCount(0);
    await expect(dialog(page)).toHaveAttribute("data-state", "open");
    await page.mouse.click(4, 4);
    await expect(dialog(page)).toHaveCount(0);
  });
});

test.describe("스크롤 잠금", () => {
  for (const css of [
    "html { overflow-y: scroll }",
    "html, body { overflow-x: hidden }",
    // body 높이를 고정한 앱 — body까지 잠그면 내용이 잘리고 보던 위치를 잃는다.
    "html { overflow-y: scroll } body { height: 100% }",
  ]) {
    test(`${css}: 배경이 스크롤되지 않고 보던 위치가 남는다`, async ({ page }) => {
      await open(page, DIALOG);
      await page.addStyleTag({ content: `${css} #storybook-root { height: 4000px }` });
      await page.evaluate(() => window.scrollTo(0, 10));
      await page.getByRole("button", { name: "다이얼로그 열기" }).click();
      await expect(dialog(page)).toBeVisible();

      const wheeled = page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            // 스크롤은 wheel 뒤 몇 프레임 안에 반영된다.
            const settle = (left: number) =>
              left ? requestAnimationFrame(() => settle(left - 1)) : resolve(window.scrollY);
            window.addEventListener("wheel", () => settle(20), { once: true });
            document.body.dataset.ready = "";
          }),
      );
      await expect(page.locator("body")).toHaveAttribute("data-ready", "");
      await page.mouse.move(8, 300);
      await page.mouse.wheel(0, 600);
      expect(await wheeled).toBe(10);

      await page.keyboard.press("Escape");
      await expect(dialog(page)).toHaveCount(0);
      expect(await page.evaluate(() => [window.scrollY, document.documentElement.style.overflow])).toEqual([10, ""]);
    });
  }
});

test("data-dds-inert-exempt를 단 노드는 모달이 열려도 눌린다", async ({ page }) => {
  await open(page, DIALOG);
  const layer = "position:fixed;top:4px;right:4px;z-index:9999";
  const option = await addButton(page, "외부 목록 항목", layer, "data-dds-inert-exempt");
  await page.getByRole("button", { name: "다이얼로그 열기" }).click();
  await expect(dialog(page)).toBeVisible();
  await option.click();
  await expect(option).toHaveAttribute("data-count", "1");
  await expect(dialog(page)).toHaveAttribute("data-state", "open");
});

test.describe("비모달 패널", () => {
  test("스크롤한 뒤 바깥 버튼을 눌러도 화면이 튀지 않고 그 버튼이 눌린다", async ({ page }) => {
    await open(page, POPOVER);
    await page.addStyleTag({ content: "#storybook-root { height: 4000px }" });
    const outside = await addButton(page, "바깥 버튼", "position:absolute;top:1400px;left:40px");
    await page.getByRole("button", { name: "메모 추가" }).click();
    await expect(popover(page)).toBeFocused();
    await page.evaluate(() => window.scrollTo(0, 1200));

    await outside.click();
    await expect(popover(page)).toHaveCount(0);
    await expect(outside).toHaveAttribute("data-count", "1");
    expect(await page.evaluate(() => window.scrollY)).toBe(1200);
  });

  for (const [id, selector] of [
    [POPOVER, ".dds-popover__content"],
    [MENU, ".dds-dropdown-menu__content"],
    [SELECT, ".dds-select__content"],
  ] as const) {
    test(`${id}: iframe을 누르면 닫힌다`, async ({ page }) => {
      await open(page, id);
      await page.evaluate(() => {
        const frame = document.createElement("iframe");
        frame.title = "미리보기";
        frame.srcdoc = "<button>미리보기 버튼</button>";
        frame.style.cssText = "position:fixed;right:0;bottom:0;width:200px;height:80px";
        document.body.append(frame);
      });
      const inFrame = page.frameLocator('iframe[title="미리보기"]').getByRole("button");
      await expect(inFrame).toBeVisible();
      await page.locator("#storybook-root button").first().click();
      await expect(page.locator(selector)).toBeVisible();
      await inFrame.click();
      await expect(page.locator(selector)).toHaveCount(0);
    });
  }

  test("Tab으로 패널을 지나면 닫히고 트리거 다음 요소로 이어진다", async ({ page }) => {
    await open(page, POPOVER);
    const after = await addButton(page, "다음 버튼", "");
    await page.getByRole("button", { name: "메모 추가" }).focus();
    await page.keyboard.press("Enter");
    await expect(popover(page)).toBeFocused();
    // 제목·메모·취소·저장
    for (let step = 0; step < 4; step += 1) await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "저장" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(after).toBeFocused();
    await expect(popover(page)).toHaveCount(0);
  });

  test("어두운 구역에서 연 패널은 그 구역의 표면색을 쓴다", async ({ page }) => {
    await open(page, POPOVER);
    const surface = await page.evaluate(() => {
      const root = document.getElementById("storybook-root")!;
      const read = () => {
        const probe = document.createElement("i");
        probe.style.backgroundColor = "var(--dds-color-bg-layer-floating)";
        root.append(probe);
        const color = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return color;
      };
      const light = read();
      root.dataset.ddsTheme = "dark";
      return { light, dark: read() };
    });
    expect(surface.dark).not.toBe(surface.light);
    await page.getByRole("button", { name: "메모 추가" }).click();
    await expect(popover(page)).toHaveCSS("background-color", surface.dark);
  });

  test("트리거가 스크롤 영역에 가려지면 패널도 가려지고, 돌아오면 포커스까지 그대로다", async ({ page }) => {
    await open(page, MENU);
    await page.addStyleTag({
      content: "#storybook-root { height: 200px; overflow: auto } #storybook-root > * { height: 1500px }",
    });
    await page.locator("#storybook-root button").first().click();
    const menu = page.locator(".dds-dropdown-menu__content");
    await expect(menu.getByRole("menuitem").first()).toBeFocused();
    const scrollTo = (top: number) =>
      page.evaluate((y) => document.getElementById("storybook-root")!.scrollTo(0, y), top);
    /** 메뉴 자리의 한가운데를 눌렀을 때 메뉴가 받는지. */
    const reachable = () =>
      menu.evaluate((node) => {
        const box = node.getBoundingClientRect();
        return node.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
      });

    await expect.poll(reachable).toBe(true);
    await scrollTo(150);
    await expect.poll(reachable).toBe(false);
    await scrollTo(0);
    await expect.poll(reachable).toBe(true);
    await expect(menu.getByRole("menuitem").first()).toBeFocused();
  });

  test("아래에 자리가 없으면 트리거 위로 뒤집힌다", async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 600 });
    await open(page, SELECT);
    await page.addStyleTag({ content: "#storybook-root { padding-top: 480px }" });
    const trigger = page.getByRole("combobox").first();
    await trigger.click();
    const panel = page.locator(".dds-select__content");
    await expect(panel).toBeVisible();
    // floating-ui는 다음 microtask에 자리를 정한다.
    await expect
      .poll(async () => {
        const [above, below] = [(await panel.boundingBox())!, (await trigger.boundingBox())!];
        return above.y >= 0 && above.y + above.height <= below.y;
      })
      .toBe(true);
  });
});

test.describe("작업형 패널", () => {
  for (const width of [390, 1280]) {
    test(`Toolbar 없이 둔 제목·설명은 Body 위에 같은 여백으로 선다: ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      await open(page, TITLED_FORM);
      const panel = await openPanel(page, "폼 열기");
      const text = (selector: string) =>
        panel.locator(selector).evaluate((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return range.getBoundingClientRect().toJSON() as DOMRect;
        });
      const [title, description] = [await text(".dds-dialog__title"), await text(".dds-dialog__description")];
      const [input, outer] = [await rect(panel.getByRole("textbox").first()), await rect(panel)];
      expect(title.left).toBe(input.left);
      expect(description.left).toBe(input.left);
      expect(title.top - outer.top).toBeGreaterThanOrEqual(20);
      expect(description.top).toBeGreaterThanOrEqual(title.bottom);
      expect(input.top).toBeGreaterThan(description.bottom);
    });
  }

  test("밀도를 켜지 않은 휴대폰에서도 Dialog 본문 좌우 여백은 20이다", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await open(page, TITLED_FORM);
    const body = (await openPanel(page, "폼 열기")).locator(".dds-panel__body");
    await expect(body).toHaveCSS("padding-left", "20px");
    await page.setViewportSize({ width: 1280, height: 700 });
    await expect(body).toHaveCSS("padding-left", "40px");
  });

  for (const [id, trigger, width] of [
    [LONG_FORM, "right 폼 열기", 1280],
    [LONG_FORM, "right 폼 열기", 390],
    [LONG_FORM, "bottom 폼 열기", 390],
    [TITLED_FORM, "폼 열기", 390],
    [TITLED_FORM, "전체 화면 폼 열기", 390],
  ] as const) {
    test(`Tab으로 옮긴 입력이 고정 줄 뒤에 숨지 않는다: ${trigger} ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      await open(page, id);
      const panel = await openPanel(page, trigger);
      const fields = panel.getByRole("textbox");
      await fields.first().focus();
      /** 포커스된 입력의 위·가운데·아래가 모두 직접 눌리는지. */
      const reachable = () =>
        page.evaluate(() => {
          const el = document.activeElement!;
          const { top, bottom, left, width } = el.getBoundingClientRect();
          return [top + 2, (top + bottom) / 2, bottom - 2].every(
            (y) => document.elementFromPoint(left + width / 2, y) === el,
          );
        });
      const hidden: string[] = [];
      for (const key of ["Tab", "Shift+Tab"]) {
        for (let i = 0; i < 13; i += 1) {
          await page.keyboard.press(key);
          if (!(await reachable())) hidden.push(`${key} ${i + 1}`);
        }
      }
      expect(hidden).toEqual([]);
      await expect(fields.first()).toBeFocused();
    });
  }

  test("고정 줄 옆에 다 보이는 컨트롤은 라벨을 누르거나 목록을 닫아도 본문이 밀리지 않는다", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 700 });
    await open(page, LONG_FORM);
    const panel = await openPanel(page, "right 폼 열기");
    const scrollTop = () => panel.evaluate((el) => el.scrollTop);
    /** 컨트롤을 Footer 바로 위(6px)에 둔다. */
    const park = async (control: Locator) => {
      const gap = (await rect(panel.locator(".dds-panel__footer"))).top - (await rect(control)).bottom;
      await panel.evaluate((el, by) => el.scrollBy(0, by), 6 - gap);
      return scrollTop();
    };

    const field = panel.getByRole("textbox", { name: "항목 9" });
    let before = await park(field);
    await panel.getByText("항목 9", { exact: true }).click();
    await expect(field).toBeFocused();
    expect(await scrollTop()).toBe(before);

    const select = panel.getByRole("combobox", { name: "배송 방법" });
    before = await park(select);
    await select.click();
    await page.getByRole("option", { name: "택배" }).click();
    await expect(select).toBeFocused();
    expect(await scrollTop()).toBe(before);
  });
});

test.describe("노치·홈 표시줄", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 59, bottom: 34 } });
  });

  test("전체 화면 Dialog는 제목과 저장 버튼이 안전 영역 안에 선다", async ({ page }) => {
    await open(page, TITLED_FORM);
    const panel = await openPanel(page, "전체 화면 폼 열기");
    expect((await rect(panel.locator(".dds-dialog__title"))).top).toBe(0);
    await expect(panel.locator(".dds-dialog__title")).toHaveCSS("padding-top", "59px");
    expect((await rect(panel.getByRole("button", { name: "저장" }))).bottom).toBeLessThanOrEqual(844 - 34);
  });

  for (const side of ["left", "right", "top", "bottom"] as const) {
    test(`Sheet 작업형은 화면 끝에 닿는 변만 비운다: ${side}`, async ({ page }) => {
      await open(page, LONG_FORM);
      const panel = await openPanel(page, `${side} 폼 열기`);
      const [toolbar, footer] = [panel.locator(".dds-panel__toolbar"), panel.locator(".dds-panel__footer")];
      await expect(toolbar).toHaveCSS("padding-top", side === "bottom" ? "8px" : "59px");
      await expect(footer).toHaveCSS("padding-bottom", side === "top" ? "16px" : "34px");
    });

    test(`손잡이가 있으면 그 변은 손잡이가 비운다: ${side}`, async ({ page }) => {
      await open(page, HANDLE_WORK);
      const panel = await openPanel(page, `${side} 시트 열기`);
      const handle = panel.getByTestId("sheet-handle");
      await expect(handle).toHaveCSS("height", side === "left" || side === "right" ? "79px" : "20px");
      await expect(panel.locator(".dds-panel__toolbar")).toHaveCSS("padding-top", side === "top" ? "59px" : "8px");
    });
  }

  test("부품 없는 오른쪽 Sheet도 위아래를 비운다", async ({ page }) => {
    await open(page, SHEET);
    const panel = await openPanel(page, "시트 열기");
    await expect(panel).toHaveCSS("padding-top", "59px");
    await expect(panel).toHaveCSS("padding-bottom", "34px");
  });
});

test.describe("Sheet 손잡이", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
  });

  test("패널 위 끝부터 44px이 잡힌다", async ({ page }) => {
    await open(page, HANDLE);
    const panel = await openPanel(page, "하단 시트 열기");
    const handle = panel.getByTestId("sheet-handle");
    const [outer, before] = [await rect(panel), await rect(handle)];
    expect(before.height).toBe(44);
    expect(before.top - outer.top).toBeLessThanOrEqual(1);
  });

  test("부품 없는 Sheet에서 소비자가 올린 닫기·고정 머리글을 덮지 않고, 여백을 0으로 줘도 가로로 넘치지 않는다", async ({ page }) => {
    await open(page, HANDLE);
    const panel = await openPanel(page, "하단 시트 열기");
    await panel.evaluate((el) => {
      el.style.padding = "0";
      const head = document.createElement("div");
      head.className = "head";
      head.style.cssText = "position: sticky; top: 0; flex: none; height: 32px";
      const long = document.createElement("div");
      long.style.cssText = "flex: none; height: 2000px";
      el.append(head, long);
    });
    expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
    await panel.evaluate((el) => el.scrollTo(0, 400));
    expect(
      await panel.locator(".head").evaluate((el) => {
        const { left, top } = el.getBoundingClientRect();
        return document.elementFromPoint(left + 195, top + 16) === el;
      }),
    ).toBe(true);

    await panel.evaluate((el) => el.scrollTo(0, 0));
    const close = panel.getByRole("button", { name: "닫기" });
    await close.evaluate((el) => (el.style.cssText = "position: absolute; top: 12px; right: 12px"));
    await close.click();
    await expect(panel).toHaveCount(0);
  });

  test("한 열 작업형에서도 손잡이와 Toolbar가 함께 고정된다", async ({ page }) => {
    await open(page, HANDLE_WORK);
    const panel = await openPanel(page, "bottom 시트 열기");
    await panel.locator(".dds-panel__body").evaluate((el) => (el.style.height = "2000px"));
    await panel.evaluate((el) => el.scrollTo(0, 400));
    expect(await panel.evaluate((el) => el.scrollTop)).toBe(400);
    const [outer, handle] = [await rect(panel), await rect(panel.getByTestId("sheet-handle"))];
    expect(handle.top - outer.top).toBeLessThanOrEqual(1);
    expect((await rect(panel.locator(".dds-panel__toolbar"))).top).toBe(handle.bottom);
  });

  test("닫히는 반대쪽으로 끌어도 패널과 화면 끝 사이에 배경이 드러나지 않는다", async ({ page }) => {
    await open(page, HANDLE);
    const panel = await openPanel(page, "하단 시트 열기");
    // 그림자는 히트 테스트에 안 잡혀 화면 맨 아래 한 줄의 색을 본다.
    const edge = () => page.screenshot({ clip: { x: 0, y: 840, width: 390, height: 4 } });
    const resting = await edge();
    const handle = await rect(panel.getByTestId("sheet-handle"));
    await page.mouse.move(195, handle.top + 22);
    await page.mouse.down();
    await page.mouse.move(195, 10, { steps: 5 });
    expect((await rect(panel)).bottom).toBeLessThan(844 - 150);
    expect((await edge()).equals(resting)).toBe(true);
    await page.mouse.up();
  });
});

for (const [width, height] of [
  [390, 664],
  [844, 390],
] as const) {
  test(`긴 Popover는 래퍼로 높이를 묶으면 적용 버튼이 화면 안에 남는다: ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, LONG_POPOVER);
    await page.getByRole("button", { name: "담당 부서" }).click();
    const apply = page.getByRole("button", { name: "적용" });
    // floating-ui는 다음 microtask에 자리를 정한다.
    await expect.poll(async () => (await rect(apply)).bottom).toBeLessThanOrEqual(height - 8);
    expect((await rect(popover(page))).top).toBeGreaterThanOrEqual(0);
    expect((await rect(apply)).height).toBe(36);
    await popover(page).getByText("부서 30", { exact: true }).click();
    await expect(popover(page).getByRole("checkbox").last()).toBeChecked();
    await apply.click();
    await expect(popover(page)).toHaveCount(0);
  });
}
