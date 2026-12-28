import { expect, test, type Locator, type Page } from "@playwright/test";

import { hasStory } from "./motion-helpers";

/**
 * 전체 화면 요소와 네이티브 `<dialog>`는 브라우저의 최상위 레이어라 그 밖에 붙은 패널은 보이지도 눌리지도 않는다.
 * 그 안에서 연 오버레이가 그 안에 붙는지, 그리고 `role="alertdialog"` 창의 바깥 누름을 실제 브라우저에서 본다.
 */

const CONTAINER = "dialog--container-demo";
const CONFIRM = "dialog--confirm-demo";

async function open(page: Page, id: string) {
  test.skip(!hasStory(id), `스토리 없음: ${id}`);
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await expect(page.locator("#storybook-root button").first()).toBeVisible();
}

const HOSTS = {
  "전체 화면": async (page: Page) => {
    const editor = page.getByTestId("editor");
    await editor.getByRole("button", { name: "전체 화면 (F2)" }).click();
    await expect.poll(() => editor.evaluate((el) => document.fullscreenElement === el)).toBe(true);
    return editor;
  },
  "네이티브 dialog": async (page: Page) => {
    await page.getByRole("button", { name: "네이티브 dialog 열기" }).click();
    const native = page.locator("dialog");
    await expect(native).toBeVisible();
    return native;
  },
};

/** 화면에서 실제로 맨 위에 그려져 눌리는지. toBeVisible은 최상위 레이어에 가려진 것을 모른다. */
async function expectOnTop(target: Locator) {
  await expect(target).toBeVisible();
  await expect
    .poll(() =>
      target.evaluate((el) => {
        const { left, top, width, height } = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(left + width / 2, top + height / 2));
      }),
    )
    .toBe(true);
}

for (const [name, enter] of Object.entries(HOSTS)) {
  test.describe(`${name} 안에서 연 오버레이`, () => {
    test("비모달 패널 8종이 그 안에서 보이고 눌린다", async ({ page }) => {
      await open(page, CONTAINER);
      const host = await enter(page);
      const before = await host.evaluate((el) => el.scrollHeight);
      const button = (label: string) => host.getByRole("button", { name: label, exact: true });

      await host.getByRole("combobox", { name: "상태" }).click();
      await expectOnTop(page.getByRole("option", { name: "완료" }));
      // 패널의 컨테이너가 앱 요소의 자식이 돼도 배치(gap)를 밀지 않는다.
      expect(await host.evaluate((el) => el.scrollHeight)).toBe(before);
      // 테마는 트리거 구역의 것을 따른다.
      const panel = page.locator(".dds-select__content");
      await expect(panel).toHaveCSS("color-scheme", "dark");
      await page.getByRole("option", { name: "완료" }).click();
      await expect(host.getByRole("combobox", { name: "상태" })).toHaveText("완료");

      await host.getByRole("combobox", { name: "태그" }).click();
      await expectOnTop(page.getByRole("option", { name: "개발" }));
      await page.keyboard.press("Escape");
      await expect(page.getByRole("option")).toHaveCount(0);

      await host.locator(".dds-date-picker__trigger").click();
      await expectOnTop(page.getByRole("grid"));
      await page.keyboard.press("Escape");
      await expect(page.getByRole("grid")).toHaveCount(0);

      await button("DropdownMenu").click();
      await expectOnTop(page.getByRole("menuitem", { name: "복제" }));
      await page.getByRole("menuitem", { name: "복제" }).click();
      await expect(page.getByRole("menu")).toHaveCount(0);

      await button("ContextMenu").click({ button: "right" });
      await expectOnTop(page.getByRole("menuitem", { name: "이름 바꾸기" }));
      await page.getByRole("menuitem", { name: "이름 바꾸기" }).click();
      await expect(page.getByRole("menu")).toHaveCount(0);

      await button("Popover").click();
      await expectOnTop(page.getByRole("button", { name: "Popover 안 Dialog" }));
      await page.keyboard.press("Escape");
      await expect(page.locator(".dds-popover__content")).toHaveCount(0);

      await button("Tooltip").hover();
      await expectOnTop(page.getByRole("tooltip"));

      await host.getByRole("link", { name: "HoverCard" }).hover();
      await expectOnTop(page.locator(".dds-hover-card__content"));

      // 여기까지 Escape를 여러 번 눌렀어도 감싼 쪽은 그대로다.
      await expect(host).toBeVisible();
    });

    test("Dialog·Sheet도 그 안에 뜨고, 뒤만 막고, 겹쳐도 맨 위만 닫힌다", async ({ page }) => {
      await open(page, CONTAINER);
      const host = await enter(page);
      await host.getByRole("button", { name: "Sheet", exact: true }).click();
      const close = page.getByRole("button", { name: "닫기", exact: true });
      await expectOnTop(close);
      await expect(host.getByTestId("overlays")).toHaveAttribute("inert");
      await close.click();
      await expect(host.getByRole("button", { name: "Sheet", exact: true })).toBeFocused();
      await expect(host.getByTestId("overlays")).not.toHaveAttribute("inert");

      await host.getByRole("button", { name: "Popover", exact: true }).click();
      await page.getByRole("button", { name: "Popover 안 Dialog" }).click();
      const dialog = page.getByRole("dialog", { name: "겹친 창" });
      await expectOnTop(dialog.getByRole("combobox"));
      await dialog.getByRole("combobox").click();
      await expectOnTop(page.getByRole("option", { name: "김하나" }));

      await page.keyboard.press("Escape");
      await expect(page.getByRole("option")).toHaveCount(0);
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      await expect(page.locator(".dds-popover__content")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.locator(".dds-popover__content")).toHaveCount(0);
      await expect(host).toBeVisible();
    });
  });
}

test("목록을 연 채로 전체 화면을 켜고 꺼도 목록과 포커스가 따라온다", async ({ page }) => {
  await open(page, CONTAINER);
  const editor = page.getByTestId("editor");
  await editor.getByRole("button", { name: "DropdownMenu", exact: true }).click();
  const item = page.getByRole("menuitem", { name: "복제" });
  await expect(item).toBeFocused();
  await expect(page.locator("body > div > [role=menu]")).toHaveCount(1);

  await page.keyboard.press("F2");
  await expect(editor.getByRole("menu")).toHaveCount(1);
  await expectOnTop(item);
  await expect(item).toBeFocused();

  await page.keyboard.press("F2");
  await expect(page.locator("body > div > [role=menu]")).toHaveCount(1);
  await expectOnTop(item);
  await expect(item).toBeFocused();
});

test("전체 화면을 켜고 꺼도 열린 목록의 스크롤 위치가 남는다", async ({ page }) => {
  await open(page, CONTAINER);
  await page.addStyleTag({ content: ".dds-select__content { max-height: 48px !important; overflow-y: auto !important; }" });
  const editor = page.getByTestId("editor");
  await editor.getByRole("combobox", { name: "상태" }).click();
  // 목록이 포커스를 받기 전에 누른 키는 트리거로 간다.
  await expect(page.getByRole("option", { name: "초안" })).toBeFocused();
  await page.keyboard.press("End");
  const list = page.locator(".dds-select__content");
  await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBeGreaterThan(20);
  const before = await list.evaluate((el) => el.scrollTop);

  await page.keyboard.press("F2");
  await expect(editor.locator(".dds-select__content")).toHaveCount(1);
  expect(await list.evaluate((el) => el.scrollTop)).toBe(before);
  await page.keyboard.press("F2");
  await expect(editor.locator(".dds-select__content")).toHaveCount(0);
  expect(await list.evaluate((el) => el.scrollTop)).toBe(before);
});

for (const css of ["transform: translateX(10px)", "filter: opacity(1)"]) {
  test(`네이티브 dialog에 ${css}가 있어도 목록이 트리거 바로 아래 선다`, async ({ page }) => {
    await open(page, CONTAINER);
    // 이 속성들은 position: fixed의 기준을 화면에서 dialog로 바꾼다.
    await page.addStyleTag({ content: `dialog { ${css}; height: 480px; }` });
    const host = await HOSTS["네이티브 dialog"](page);
    const trigger = host.getByRole("combobox", { name: "상태" });
    await trigger.click();
    await expectOnTop(page.getByRole("option", { name: "완료" }));
    // 진입 모션이 끝나야 제자리다.
    await expect
      .poll(async () => {
        const at = await trigger.boundingBox();
        const list = await page.locator(".dds-select__content").boundingBox();
        return Math.max(Math.abs(list!.x - at!.x), Math.abs(list!.y - (at!.y + at!.height + 4)));
      })
      .toBeLessThanOrEqual(1);
  });
}

for (const hasTouch of [false, true]) {
  test.describe(`삭제 확인 창의 바깥 누름: ${hasTouch ? "탭" : "마우스"}`, () => {
    test.use({ hasTouch });
    const press = (page: Page) => (hasTouch ? page.touchscreen.tap(8, 8) : page.mouse.click(8, 8));

    test("닫히지 않고 취소 버튼이 포커스를 지켜 Enter로 취소된다", async ({ page }) => {
      await open(page, CONFIRM);
      await page.getByRole("button", { name: "프로젝트 삭제" }).click();
      const confirm = page.getByRole("alertdialog", { name: "프로젝트를 삭제할까요?" });
      const cancel = confirm.getByRole("button", { name: "취소" });
      await expect(cancel).toBeFocused();
      await press(page);
      await expect(cancel).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(confirm).toHaveCount(0);
      await expect(page.getByRole("button", { name: "프로젝트 삭제" })).toBeFocused();
    });

    test("위에 열린 목록만 닫히고 포커스는 그 트리거에 남는다", async ({ page }) => {
      await open(page, CONFIRM);
      await page.getByRole("button", { name: "프로젝트 삭제" }).click();
      const confirm = page.getByRole("alertdialog");
      await confirm.getByRole("combobox").click();
      await expect(page.getByRole("listbox")).toBeVisible();
      await press(page);
      await expect(page.getByRole("listbox")).toHaveCount(0);
      await expect(confirm).toBeVisible();
      await expect(confirm.getByRole("combobox")).toBeFocused();
    });
  });
}
