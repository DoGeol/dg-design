import { expect, test, type Locator, type Page } from "@playwright/test";

/** 스크롤 영역에서 더 있는 쪽 끝만 흐린다(docs/decisions/2027-01-01-scroll-fade.md). */

/** 지금 흐린 쪽. 앞쪽 띠는 첫 장이 -148px일 때, 뒤쪽 띠는 둘째 장이 +248px일 때 완전히 상자 밖에 있다. 스크롤 폭이 소수면 1px쯤 못 미친다. */
const fades = (scroller: Locator) =>
  scroller.evaluate((el) => {
    const { maskImage, maskPosition, maskSize, animationName } = getComputedStyle(el);
    if (maskImage === "none") return "없음";
    const [first, last] = animationName.includes("-y-") ? ["위", "아래"] : ["왼쪽", "오른쪽"];
    const [before, after] = maskImage.split("linear-gradient(").slice(1).map((image) => image.includes("0.2"));
    const start = Math.min(...maskPosition.split(", ")[0]!.split(" ").map(parseFloat));
    const end = Math.max(...[...maskSize.matchAll(/([\d.]+)px/g)].map(([, px]) => Number(px)));
    const shown = [before && start > -146 && first, after && end < 246 && last];
    return shown.filter(Boolean).join("·");
  });

/** 폭이 바뀌면 고른 항목을 다시 보이려고 스크롤하는 부품이 있어, 잴 때마다 스크롤한다. */
const fadesAt = (scroller: Locator, left: number) => async () => {
  await scroller.evaluate((el, x) => el.scrollTo(x, 0), left);
  return fades(scroller);
};

test("Table: 옆으로 더 있는 쪽 끝만 흐리고, 넘치지 않는 표는 흐리지 않는다", async ({ page }) => {
  await page.goto("/iframe.html?id=table--state-matrix&viewMode=story");
  const wrappers = page.locator(".dds-table__wrapper");
  await expect.poll(() => fades(wrappers.nth(0))).toBe("없음");
  const wide = wrappers.nth(1);
  const along = async (steps: readonly (readonly [number, string])[]) => {
    for (const [left, want] of steps) {
      await expect.poll(fadesAt(wide, left), `scrollLeft ${left}`).toBe(want);
    }
  };
  await along([[0, "오른쪽"], [200, "왼쪽·오른쪽"], [9999, "왼쪽"]]);
  await wide.evaluate((el) => (el.parentElement!.dir = "rtl"));
  await along([[0, "왼쪽"], [-200, "왼쪽·오른쪽"], [-9999, "오른쪽"]]);
  await page.emulateMedia({ forcedColors: "active" });
  await expect.poll(() => fades(wide)).toBe("없음");
});

test("DataTable: 고정 열이 있는 쪽은 흐리지 않고, 고정이 풀리면 흐린다", async ({ page }) => {
  await page.goto("/iframe.html?id=datatable-columns--state-matrix&viewMode=story");
  const table = page.locator(".dds-data-table__wrapper").filter({ has: page.locator("thead th.dds-data-table__pinned:last-child") }).first();
  await table.evaluate((el) => (el.style.width = "300px"));
  // 넘치는 폭이 70px쯤이라 가운데 근처에서 재야 양쪽이 모두 보인다.
  await expect.poll(fadesAt(table, 35)).toBe("왼쪽");
  const unpinned = async () => {
    // 표가 폭을 다시 재면 이 표시를 지운다.
    await table.evaluate((el) => el.setAttribute("data-unpinned", ""));
    return fadesAt(table, 35)();
  };
  await expect.poll(unpinned).toBe("왼쪽·오른쪽");
});

const overflowX = [
  ["Tabs", "tabs--overflow-demo", ".dds-tabs__list"],
  ["ToggleGroup", "togglegroup--state-matrix", ".dds-toggle-group--orientation_horizontal"],
  ["RadioGroup", "radiogroup--state-matrix-story", ".dds-radio-group--variant_segmented"],
] as const;

for (const [name, story, selector] of overflowX) {
  test(`${name}: 항목이 옆으로 넘치면 더 있는 쪽 끝을 흐린다`, async ({ page }) => {
    await page.goto(`/iframe.html?id=${story}&viewMode=story`);
    const group = page.locator(selector).first();
    await group.evaluate((el) => (el.style.width = "2000px"));
    await expect.poll(() => fades(group), "넘치지 않을 때").toBe("없음");
    await group.evaluate((el) => (el.style.width = "60px"));
    for (const [left, want] of [[0, "오른쪽"], [60, "왼쪽·오른쪽"], [9999, "왼쪽"]] as const) {
      await expect.poll(fadesAt(group, left), `scrollLeft ${left}`).toBe(want);
    }
    await group.evaluate((el) => (el.style.width = "2000px"));
    await expect.poll(() => fades(group), "끝까지 스크롤한 뒤 넘치지 않게 됐을 때").toBe("없음");
  });
}

/** 띠의 진하기: 위, 아래. */
const bands = (scroller: Locator) =>
  scroller.evaluate((el) =>
    ["::before", "::after"].map((side) => {
      const { visibility, opacity } = getComputedStyle(el, side);
      return visibility === "visible" ? Number(opacity) : 0;
    }),
  );

const openLongList = async (page: Page) => {
  await page.goto("/iframe.html?id=select--long-list-demo&viewMode=story");
  await page.getByRole("combobox").first().click();
  const list = page.getByRole("listbox");
  await expect.poll(() => list.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(200);
  return list;
};

test("Select: 목록 위아래로 더 있는 쪽에만 바탕색 띠가 있고, 끝까지 스크롤된다", async ({ page }) => {
  const list = await openLongList(page);
  for (const [top, want] of [[0, [0, 1]], [150, [1, 1]], [99999, [1, 0]]] as const) {
    await list.evaluate((el, y) => el.scrollTo(0, y), top);
    await expect.poll(() => bands(list), `scrollTop ${top}`).toEqual(want);
  }
  // 띠의 높이가 목록 끝에 빈자리를 남기지 않는다.
  const last = await list.evaluate((el) => el.getBoundingClientRect().bottom - el.lastElementChild!.getBoundingClientRect().bottom);
  expect(last).toBeLessThan(16);
  // sticky는 안쪽 여백에서 멈추므로 그만큼 내어 둬야 끝에 또렷한 글자가 남지 않는다.
  const [bottom, padding] = await list.evaluate((el) => [getComputedStyle(el, "::after").bottom, getComputedStyle(el).paddingBottom]);
  expect(bottom).toBe(`-${padding}`);
  // 끝까지 내린 뒤 항목이 줄어도(검색) 띠가 남지 않는다.
  await list.evaluate((el) => [...el.children].slice(2).forEach((item) => ((item as HTMLElement).style.display = "none")));
  await expect.poll(() => bands(list)).toEqual([0, 0]);
});

test("Select: 화살표로 옮긴 항목이 흐린 띠에 걸리지 않는다", async ({ page }) => {
  const list = await openLongList(page);
  const room = () =>
    list.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const item = document.activeElement!.closest('[role="option"]') ?? el.querySelector("[data-active]")!;
      const { top, bottom } = item.getBoundingClientRect();
      return Math.min(top - box.top, box.bottom - bottom);
    });
  for (let i = 0; i < 14; i++) await page.keyboard.press("ArrowDown");
  await expect.poll(room).toBeGreaterThanOrEqual(47);
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowUp");
  await expect.poll(room).toBeGreaterThanOrEqual(47);
});

test("Dialog: 본문만 스크롤하면 본문을, 한 열로 접히면 Footer 위를 흐린다", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 420 });
  await page.goto("/iframe.html?id=dialog--work-state-matrix&viewMode=story");
  const body = page.locator(".dds-panel__body").first();
  await expect.poll(() => fades(body)).toBe("아래");
  await body.evaluate((el) => el.scrollTo(0, 9999));
  await expect.poll(() => fades(body)).toBe("위");

  await page.setViewportSize({ width: 390, height: 420 });
  await expect.poll(() => fades(body)).toBe("없음");
  const content = page.locator(".dds-dialog__content").first();
  const over = () => content.evaluate((el) => Number(getComputedStyle(el.querySelector(".dds-panel__footer")!, "::before").opacity));
  await content.evaluate((el) => el.scrollTo(0, 0));
  await expect.poll(over).toBe(1);
  await content.evaluate((el) => el.scrollTo(0, 9999));
  await expect.poll(over).toBe(0);
});

test("고대비 모드에서는 대화도 흐리지 않는다", async ({ page }) => {
  await page.goto("/iframe.html?id=chat--conversation&viewMode=story");
  const log = page.locator(".dds-chat__log").first();
  await log.evaluate((el) => {
    el.style.height = "160px";
    el.scrollTop = 60;
  });
  await expect.poll(() => fades(log)).toBe("위·아래");
  await page.emulateMedia({ forcedColors: "active" });
  await expect.poll(() => fades(log)).toBe("없음");
});

test("고대비 모드에서는 띠를 두지 않는다", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  const list = await openLongList(page);
  expect(await list.evaluate((el) => getComputedStyle(el, "::after").content)).toBe("none");
});
