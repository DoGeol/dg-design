import { expect, test, type Locator, type Page } from "@playwright/test";

/** 콘텐츠 부품(Breadcrumb·Pagination·List·목차·Progress·CodeBlock 등)의 레이아웃·스크롤·실제 입력 회귀. */
const open = async (page: Page, id: string, globals = "") => {
  await page.goto(`/iframe.html?id=${id}&viewMode=story${globals && `&globals=${globals}`}`);
  await expect(page.locator("#storybook-root > *").first()).toBeVisible();
};
const box = (locator: Locator) =>
  locator.evaluate((el) => {
    const { top, bottom, left, right, width, height } = el.getBoundingClientRect();
    return { top, bottom, left, right, width, height };
  });
const style = (locator: Locator, property: string) =>
  locator.evaluate((el, name) => getComputedStyle(el).getPropertyValue(name), property);
/** 요소 가운데를 지나는 세로선에서 실제로 그 요소가 눌리는 길이(px). */
const reach = (locator: Locator) =>
  locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    let count = 0;
    for (let y = r.top - 30; y < r.bottom + 30; y += 1) {
      if (document.elementFromPoint(r.left + r.width / 2, y) === el) count += 1;
    }
    return count;
  });

test("Breadcrumb: 공백 없는 긴 이름이 줄바꿈돼 페이지를 넘기지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page, "breadcrumb--functional-demo");
  await page.locator(".dds-breadcrumb__page").evaluate((el) => (el.textContent = "quarterly_report_".repeat(6)));
  await page.locator(".dds-breadcrumb__link").last().evaluate((el) => (el.textContent = "customer_accounts_".repeat(6)));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

for (const [density, size] of [["desktop", 24], ["mobile", 44]] as const) {
  test(`Breadcrumb: 링크의 누르는 높이는 ${size}이다: ${density}`, async ({ page }) => {
    await open(page, "breadcrumb--functional-demo", density === "mobile" ? "density:mobile" : "");
    // 루트 여백이 넓힌 영역보다 좁으면 화면 밖이라 못 잰다.
    await page.locator("#storybook-root").evaluate((el) => (el.style.paddingTop = "40px"));
    expect(await reach(page.getByRole("link", { name: "홈" }))).toBe(size);
  });
}

test("Breadcrumb: 넓은 이웃과 한 줄에 있어도 단어 중간에서 끊기지 않는다", async ({ page }) => {
  await open(page, "breadcrumb--functional-demo");
  const link = page.locator(".dds-breadcrumb__link").first();
  await link.evaluate((el) => {
    el.textContent = "Customers";
    const row = document.createElement("div");
    row.style.cssText = "display: flex; width: 240px";
    const text = document.createElement("p");
    text.textContent = "a longer paragraph of text that wants more room ".repeat(6);
    row.append(el.closest("nav")!, text);
    document.querySelector("#storybook-root")!.append(row);
  });
  expect((await box(link)).height).toBe(parseFloat(await style(link, "line-height")));
});

for (const density of ["desktop", "mobile"]) {
  test(`Breadcrumb: 바로 위아래 링크의 누름을 가로채지 않고 스크롤을 만들지 않는다: ${density}`, async ({ page }) => {
    await open(page, "breadcrumb--functional-demo", density === "mobile" ? "density:mobile" : "");
    const nav = page.locator(".dds-breadcrumb");
    await nav.evaluate((el) => {
      const neighbor = (id: string) => {
        const a = document.createElement("a");
        a.href = "#";
        a.textContent = "이웃 링크";
        a.dataset.testid = id;
        a.style.cssText = "display: block; line-height: 20px";
        return a;
      };
      el.before(neighbor("above"));
      el.after(neighbor("below"));
    });
    for (const id of ["above", "below"]) {
      const lost = await page.getByTestId(id).evaluate((el) => {
        const r = el.getBoundingClientRect();
        let count = 0;
        // 소수 좌표는 elementFromPoint가 반올림해 옆 요소를 짚는다.
        for (let y = Math.ceil(r.top); y < Math.floor(r.bottom); y += 1) {
          if (document.elementFromPoint(r.left + 8, y) !== el) count += 1;
        }
        return count;
      });
      expect(lost, id).toBe(0);
    }
    const [scroll, client] = await nav.evaluate((el) => {
      el.style.overflowX = "auto";
      return [el.scrollHeight, el.clientHeight];
    });
    expect(scroll).toBe(client);
  });
}

test("Breadcrumb: 줄바꿈돼도 윗줄 링크의 글자는 그 링크로 눌린다", async ({ page }) => {
  await open(page, "breadcrumb--functional-demo", "density:mobile");
  await page.locator(".dds-breadcrumb").evaluate((el) => (el.style.width = "90px"));
  const [first, second] = [page.getByRole("link", { name: "홈" }), page.getByRole("link", { name: "사용자 관리" })];
  const upper = await box(first);
  expect((await box(second)).top).toBeGreaterThan(upper.bottom);
  const owner = await page.evaluate(
    ([x, y]) => document.elementFromPoint(x!, y!)?.textContent,
    [upper.left + 4, upper.bottom - 2],
  );
  expect(owner).toBe("홈");
});

test("Breadcrumb: asChild button에 브라우저 기본 버튼 모양이 남지 않는다", async ({ page }) => {
  await open(page, "breadcrumb--state-matrix", "theme:dark");
  const [button, link] = [
    page.getByRole("button", { name: "홈" }),
    page.getByRole("link", { name: "사용자 관리" }),
  ];
  for (const property of ["background-color", "border-top-width", "padding-left", "font-size", "color"]) {
    expect(await style(button, property), property).toBe(await style(link, property));
  }
});

test("Pagination: asChild button은 키보드로 쪽을 바꾸고 끝에서 막힌다", async ({ page }) => {
  await open(page, "pagination--button-demo");
  const next = page.getByRole("button", { name: "다음 페이지" });
  await expect(page.getByRole("button", { name: "이전 페이지" })).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "1", exact: true })).toBeFocused();
  for (let i = 0; i < 3; i += 1) await page.keyboard.press("Tab");
  await expect(next).toBeFocused();
  await expect(next.locator("svg")).toBeVisible();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  const last = page.getByRole("button", { name: "3", exact: true });
  await expect(last).toHaveAttribute("aria-current", "page");
  await expect(next).toHaveAttribute("aria-disabled", "true");
  await expect(next).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(last).toHaveAttribute("aria-current", "page");
});

test("Pagination: RTL에서 이전·다음 화살표가 뒤집힌다", async ({ page }) => {
  await open(page, "pagination--functional-demo");
  const icon = page.getByRole("link", { name: "이전 페이지" }).locator("svg");
  expect(await style(icon, "transform")).toBe("none");
  await page.locator("html").evaluate((el) => (el.dir = "rtl"));
  expect(await style(icon, "transform")).toBe("matrix(-1, 0, 0, 1, 0, 0)");
});

test("스크롤 영역 안의 스크린 리더 전용 글자가 페이지 높이를 늘리지 않는다", async ({ page }) => {
  for (const [id, selector] of [
    ["pagination--functional-demo", ".dds-pagination"],
    ["codeblock--state-matrix", ".dds-copy-button:not(.dds-code-block__copy-button)"],
  ] as const) {
    await open(page, id);
    const heights = await page.evaluate((target) => {
      const part = document.querySelector(target)!;
      const live = part.nextElementSibling;
      const area = document.createElement("div");
      area.style.cssText = "height: 200px; overflow: auto";
      const spacer = document.createElement("div");
      spacer.style.height = "3000px";
      area.append(spacer, part, ...(live ? [live] : []));
      document.body.replaceChildren(area);
      return [document.documentElement.scrollHeight, innerHeight];
    }, selector);
    expect(heights[0], id).toBe(heights[1]);
  }
});

test("List: 비활성 행은 흐리고 hover에 반응하지 않으며, 현재 행은 hover에도 구분된다", async ({ page }) => {
  await open(page, "list--edge-rows-demo");
  const rows = page.getByRole("listitem");
  const backgrounds = async (index: number) => {
    const row = rows.nth(index);
    await row.hover();
    // 배경 전환이 끝난 값만 비교한다.
    await row.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
    return style(row, "background-color");
  };
  const disabled = page.getByRole("button", { name: "비활성 행" });
  const enabled = page.getByRole("button", { name: "보통 행" });
  expect(await style(disabled, "color")).not.toBe(await style(enabled, "color"));
  expect(await style(disabled, "cursor")).toBe("not-allowed");

  const rest = await style(rows.nth(2), "background-color");
  const normal = await backgrounds(0);
  expect(await backgrounds(1)).toBe("rgba(0, 0, 0, 0)");
  const current = await backgrounds(2);
  expect(current).not.toBe(normal);
  expect(current).not.toBe(rest);
});

test("List: 좁은 행의 넓은 trailing은 줄바꿈하고 제목 자리를 지킨다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page, "list--edge-rows-demo", "density:mobile");
  const row = page.getByRole("listitem").last();
  const title = await box(row.getByRole("button", { name: /다크 모드/ }));
  const badge = await box(row.getByText("외부 검토 진행 중"));
  expect(title.width).toBeGreaterThan(80);
  expect(badge.left - title.right).toBeGreaterThanOrEqual(15.5);
  expect((await box(row.getByRole("button", { name: "삭제" }))).right).toBeLessThanOrEqual((await box(row)).right);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("List: 줄바꿈할 수 없는 trailing은 제목을 덮지 않는다", async ({ page }) => {
  await open(page, "list--edge-rows-demo");
  const row = page.getByRole("listitem").filter({ hasText: "줄바꿈할 수 없는" });
  const gap = async () =>
    (await box(row.getByRole("button", { name: "외부 검토 요청 보내기" }))).left -
    (await box(row.locator(".dds-list__title"))).right;
  expect(await gap()).toBeCloseTo(16, 0);
  // 글자 200%
  await page.locator("html").evaluate((el) => (el.style.fontSize = "200%"));
  await page.getByRole("list").evaluate((el) => (el.parentElement!.style.width = "360px"));
  expect(await gap()).toBeCloseTo(16, 0);
});

test("List: 제목이 짧으면 남는 자리를 trailing이 써서 한 줄에 들어간다", async ({ page }) => {
  await open(page, "list--edge-rows-demo");
  const row = page.getByRole("listitem").filter({ hasText: "알림" });
  const badge = await box(row.getByText("외부 검토 중"));
  const button = await box(row.getByRole("button", { name: "삭제" }));
  expect(badge.top).toBeLessThan(button.bottom);
  expect(badge.bottom).toBeGreaterThan(button.top);
  const title = row.locator(".dds-list__title");
  expect(await title.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);

  await open(page, "list--state-matrix");
  const mobile = page.getByRole("listitem").filter({ hasText: "이력서 v2" }).last();
  const [edit, more] = [await box(mobile.getByRole("button").first()), await box(mobile.getByRole("button").last())];
  expect(edit.top).toBe(more.top);
});

test("List: trailing의 Select와 버튼은 자리가 있으면 한 줄이고, 모자라면 버튼만 내려가 제목을 덮지 않는다", async ({ page }) => {
  await open(page, "list--trailing-select-demo");
  const parts = async (list: string, index: number) => {
    const row = page.getByRole("list", { name: list }).getByRole("listitem").nth(index);
    return {
      row: await box(row),
      title: await box(row.locator(".dds-list__title")),
      select: await box(row.getByRole("combobox")),
      button: await box(row.getByRole("button", { name: "내보내기" })),
    };
  };
  for (const [list, index] of [["640px", 0], ["640px", 1], ["288px", 0]] as const) {
    const { select, button } = await parts(list, index);
    expect(select.top, `${list} ${index}`).toBe(button.top);
    expect(button.left - select.right, `${list} ${index}`).toBeCloseTo(8, 0);
  }
  const narrow = await parts("288px", 1);
  expect(narrow.select.left - narrow.title.right).toBeGreaterThanOrEqual(15.5);
  expect(narrow.button.top).toBeGreaterThanOrEqual(narrow.select.bottom);
  expect(narrow.select.right).toBeLessThanOrEqual(narrow.row.right);

  const limited = page.getByRole("list", { name: "폭을 준 trailing" });
  expect((await box(limited.getByRole("combobox"))).left).toBeGreaterThanOrEqual((await box(limited.locator(".dds-list__trailing"))).left);
});

for (const globals of ["", "density:mobile"]) {
  test(`FilterToolbox: 라벨 있는 입력이 한 줄을 다 쓰면 결과 수는 왼쪽, 초기화는 오른쪽 끝이다 ${globals}`, async ({ page }) => {
    await open(page, "filtertoolbox--labeled-fields-demo", globals);
    for (const name of ["주문 필터", "결과 수가 빈 주문 필터", "결과 수가 없는 주문 필터"]) {
      const root = page.getByRole("group", { name, exact: true });
      const [outer, reset] = [await box(root), await box(root.getByRole("button"))];
      expect(reset.right, name).toBeCloseTo(outer.right, 0);
      if (name !== "결과 수가 없는 주문 필터") expect((await box(root.getByRole("status"))).left, name).toBeCloseTo(outer.left, 0);
    }
  });
}

test("List: 아이콘 없는 행의 제목이 섹션 제목·구분선과 같은 선에서 시작한다", async ({ page }) => {
  await open(page, "list--edge-rows-demo");
  const row = page.getByRole("listitem").first();
  const inset = parseFloat(await style(row, "padding-left"));
  expect((await box(row.getByRole("button"))).left - (await box(row)).left).toBe(inset);
  // 아이콘이 있는 행은 간격 8을 지킨다.
  const last = page.getByRole("listitem").last();
  const [leading, title] = [
    await box(last.locator(".dds-list__leading")),
    await box(last.getByRole("button", { name: /다크 모드/ })),
  ];
  expect(title.left - leading.right).toBeCloseTo(8, 1);
});

test("TableOfContents: 누른 링크가 현재 위치가 된다(소수 픽셀)", async ({ page }) => {
  await open(page, "tableofcontents--follow-demo");
  for (const n of [2, 3, 4, 5, 6]) {
    const link = page.getByRole("link", { name: `제목 ${n}`, exact: true });
    await link.click();
    await expect(link).toHaveAttribute("aria-current", "location");
  }
});

test("TableOfContents: 긴 목차가 현재 항목을 따라 스크롤되고 본문은 움직이지 않는다", async ({ page }) => {
  await open(page, "tableofcontents--follow-demo");
  const sidebar = page.getByTestId("toc-sidebar");
  const active = page.locator('[aria-current="location"]');
  await expect(active).toHaveText("제목 1");
  const jump = (n: number) =>
    page.evaluate((id) => {
      document.getElementById(id)!.scrollIntoView();
      return scrollY;
    }, `follow-${n}`);

  const y = await jump(38);
  await expect(active).toHaveText("제목 38");
  await expect(active).toBeInViewport({ ratio: 1 });
  expect(await sidebar.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => scrollY)).toBe(y);

  // 목차에 포인터를 올려 직접 훑는 동안은 끌고 가지 않는다.
  await sidebar.hover();
  const kept = await sidebar.evaluate((el) => el.scrollTop);
  await jump(1);
  await expect(active).toHaveText("제목 1");
  expect(await sidebar.evaluate((el) => el.scrollTop)).toBe(kept);
});

test.describe("목차 터치", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 800, height: 600 } });

  test("TableOfContents: 링크를 탭한 뒤에도 현재 항목을 따라간다", async ({ page }) => {
    await open(page, "tableofcontents--follow-demo");
    const active = page.locator('[aria-current="location"]');
    await page.getByRole("link", { name: "제목 3", exact: true }).tap();
    await expect(active).toHaveText("제목 3");
    // 탭한 자리에 :hover가 남은 상태에서 본문만 움직인다. 에뮬레이션은 플랫폼마다 달라 포인터를 직접 올린다.
    await active.hover();
    expect(await page.getByRole("navigation").evaluate((el) => el.matches(":hover"))).toBe(true);
    await page.evaluate(() => document.getElementById("follow-38")!.scrollIntoView());
    await expect(active).toHaveText("제목 38");
    await expect(active).toBeInViewport({ ratio: 1 });
  });
});

test("Progress: 모션 줄이기의 indeterminate는 40% 막대로 멈추지 않는다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "progress--state-matrix");
  const bar = page.locator(".dds-progress[data-indeterminate]");
  const indicator = bar.locator(".dds-progress__indicator");
  expect((await box(indicator)).width).toBe((await box(bar)).width);
  // 이동 없이 투명도만 바뀐다.
  const moving = await indicator.evaluate((el) =>
    el.getAnimations().flatMap((animation) =>
      (animation.effect as KeyframeEffect).getKeyframes().flatMap((frame) => Object.keys(frame)),
    ),
  );
  expect(moving).toContain("opacity");
  expect(moving).not.toContain("transform");
});

test("Spinner는 좁은 flex 줄에서 찌그러지지 않는다", async ({ page }) => {
  await open(page, "spinner--state-matrix");
  const item = page.locator(".dds-spinner--size_medium");
  const before = (await box(item)).width;
  await item.evaluate((el) => {
    const row = document.createElement("div");
    row.style.cssText = "display: flex; width: 160px";
    const text = document.createElement("span");
    text.textContent = "내용을 불러오는 중입니다 ".repeat(6);
    el.replaceWith(row);
    row.append(el, text);
  });
  expect((await box(item)).width).toBe(before);
});

test("Skeleton: 폭 100% 알약 막대가 flex 줄을 넘치거나 이웃을 없애지 않는다", async ({ page }) => {
  await open(page, "skeleton--state-matrix");
  const bar = page.locator(".dds-skeleton--radius_full");
  const avatar = page.locator(".dds-skeleton--radius_medium");
  const row = await bar.evaluateHandle((el) => {
    const flex = document.createElement("div");
    flex.style.cssText = "display: flex; width: 300px";
    const other = document.querySelector<HTMLElement>(".dds-skeleton--radius_medium")!;
    other.style.width = "36px";
    (el as HTMLElement).style.width = "100%";
    el.replaceWith(flex);
    flex.append(other, el);
    return flex;
  });
  expect((await box(avatar)).width).toBeGreaterThan(24);
  expect(await row.evaluate((el) => el.scrollWidth)).toBe(300);
});

test.describe("터치", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("탭하고 난 자리에 hover 색이 남지 않는다", async ({ page }) => {
    for (const [id, selector, property] of [
      ["breadcrumb--functional-demo", ".dds-breadcrumb__link", "text-decoration-line"],
      ["list--edge-rows-demo", ".dds-list__item", "background-color"],
      ["list--functional-demo", ".dds-list-section-header__toggle", "background-color"],
      ["tableofcontents--state-matrix", ".dds-table-of-contents__link", "background-color"],
      ["tableofcontents--state-matrix", ".dds-table-of-contents__trigger", "background-color"],
      ["resizehandle--state-matrix", ".dds-resize-handle", "background-color"],
      ["codeblock--state-matrix", ".dds-copy-button", "background-color"],
    ] as const) {
      await open(page, id);
      expect(await page.evaluate(() => matchMedia("(hover: hover)").matches)).toBe(false);
      const target = page.locator(selector).first();
      const before = await style(target, property);
      // 이동하는 링크·펼치는 버튼을 누르지 않고 탭 뒤에 남는 :hover만 만든다.
      await target.hover();
      await target.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
      expect(await style(target, property), selector).toBe(before);
    }
  });
});
