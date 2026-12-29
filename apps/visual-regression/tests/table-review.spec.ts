import { expect, test, type Locator, type Page } from "@playwright/test";

async function openPinnedActions(page: Page) {
  await page.goto("/iframe.html?id=datatable--pinned-actions&viewMode=story");
  const region = page.getByRole("region", { name: "작업 목록 스크롤" });
  await expect(region.getByRole("button", { name: "U-00001 편집" })).toBeVisible();
  return region;
}

/** 버튼 네 귀퉁이 안쪽을 눌렀을 때 모두 그 버튼이면 고정 열·머리글에 가리지 않은 것이다. */
function isUncovered(target: Locator) {
  return target.evaluate((element) => {
    const { left, right, top, bottom } = element.getBoundingClientRect();
    return [[left + 4, top + 4], [right - 4, top + 4], [left + 4, bottom - 4], [right - 4, bottom - 4]]
      .every(([x, y]) => element.contains(document.elementFromPoint(x!, y!)));
  });
}

test("Tab으로 옮긴 포커스가 고정 열 뒤에 숨지 않는다", async ({ page }) => {
  const region = await openPinnedActions(page);
  await region.getByRole("checkbox", { name: "작업 목록 U-00001 선택" }).focus();
  for (const label of ["편집", "복제", "공유"]) {
    await page.keyboard.press("Tab");
    const button = region.getByRole("button", { name: `U-00001 ${label}` });
    await expect(button).toBeFocused();
    await expect.poll(() => isUncovered(button), label).toBe(true);
  }
  for (const label of ["복제", "편집"]) {
    await page.keyboard.press("Shift+Tab");
    const button = region.getByRole("button", { name: `U-00001 ${label}` });
    await expect(button).toBeFocused();
    await expect.poll(() => isUncovered(button), `뒤로 ${label}`).toBe(true);
  }
});

test("위로 옮긴 포커스가 고정 머리글 뒤에 숨지 않고, 고정 칸의 포커스는 표를 옆으로 되감지 않는다", async ({ page }) => {
  const region = await openPinnedActions(page);
  // U-00012는 고정 머리글 바로 아래에 걸치게 두고 그 위 행으로 되돌아간다.
  await region.evaluate((element) => { element.scrollTop = 400; });
  const lower = region.getByRole("button", { name: "U-00014 편집" });
  await lower.focus();
  for (let step = 0; step < 12; step++) {
    await page.keyboard.press("Shift+Tab");
    const focused = region.locator("tbody button:focus");
    if (await focused.count()) await expect.poll(() => isUncovered(focused)).toBe(true);
  }

  const last = region.getByRole("button", { name: /공유$/ }).nth(4);
  await last.focus();
  const left = await region.evaluate((element) => element.scrollLeft);
  expect(left).toBeGreaterThan(0);
  await region.getByRole("button", { name: "이름 정렬" }).focus();
  expect(await region.evaluate((element) => element.scrollLeft)).toBe(left);
});

test("부모가 새 data 배열을 넘겨도 스크롤 위치와 누른 행의 포커스가 남는다", async ({ page }) => {
  const region = await openPinnedActions(page);
  await region.evaluate((element) => { element.scrollTop = 3000 * 44; });
  const row = region.locator('tr[data-row-index="3003"]').getByRole("checkbox");
  await expect(row).toBeVisible();
  const before = await region.evaluate((element) => element.scrollTop);
  await row.locator("..").click();
  await expect(row).toBeChecked();
  await expect(row).toBeFocused();
  expect(await region.evaluate((element) => element.scrollTop)).toBe(before);
});

async function openStory(page: Page, id: string, globals = "") {
  await page.goto(`/iframe.html?id=${id}&viewMode=story&globals=${globals}`);
  const table = page.locator("#storybook-root").getByRole("table").first();
  await expect(table).toBeVisible();
  return table;
}

const background = (target: Locator) => target.evaluate((element) => getComputedStyle(element).backgroundColor);

test("휴대폰 폭에서는 열 고정이 풀려 가운데 열을 볼 수 있고, 넓어지면 다시 고정된다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const id of ["datatable--functional-demo", "datatable--virtualized"]) {
    const table = await openStory(page, id);
    const region = table.locator("..");
    await region.evaluate((element) => { element.scrollLeft = 190; });
    await expect.poll(() => isUncovered(table.getByRole("button", { name: "이메일 필터" })), id).toBe(true);
  }

  await page.setViewportSize({ width: 700, height: 844 });
  const table = await openStory(page, "datatable--functional-demo");
  const region = table.locator("..");
  const name = table.getByRole("columnheader", { name: /이름/ });
  const before = (await name.boundingBox())!.x;
  await region.evaluate((element) => { element.scrollLeft = 20; });
  await expect.poll(() => region.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  expect((await name.boundingBox())!.x).toBe(before);
});

test("고정 열 경계선은 그 밑으로 내용이 지나가는 쪽에만 보인다", async ({ page }) => {
  const region = await openPinnedActions(page);
  const row = region.locator('tr[data-row-index="0"]');
  const line = (cell: Locator) => cell.evaluate((element) => getComputedStyle(element).boxShadow !== "none");
  const [name, status] = [row.locator("td").nth(1), row.locator("td").last()];
  const edges = async () => [await line(name), await line(status)];
  await expect.poll(edges).toEqual([false, true]);
  await region.evaluate((element) => { element.scrollLeft = 100; });
  await expect.poll(edges).toEqual([true, true]);
  await region.evaluate((element) => { element.scrollLeft = element.scrollWidth; });
  await expect.poll(edges).toEqual([true, false]);
  // 붙어 있는 고정 칸끼리는 선을 긋지 않는다.
  expect(await line(row.locator("td").first())).toBe(false);
});

test("빈 문구는 좁은 화면에서도 보이는 폭의 가운데에 있다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const table = await openStory(page, "datatable--empty");
  const region = table.locator("..");
  const offCenter = () => region.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element.querySelector("tbody td")!);
    const text = range.getClientRects();
    const last = text[text.length - 1]!;
    const view = element.getBoundingClientRect();
    return Math.abs((last.left + last.right) / 2 - (view.left + view.right) / 2);
  });
  await expect.poll(offCenter).toBeLessThanOrEqual(1);
  await region.evaluate((element) => { element.scrollLeft = 120; });
  await expect.poll(offCenter).toBeLessThanOrEqual(1);
});

test("0건이 된 표가 옆 패널을 누르지 않고 화면을 따라 다시 줄어든다", async ({ page }) => {
  const table = await openStory(page, "datatable--beside-panel");
  const panel = page.getByRole("complementary", { name: "상세" });
  const widths = async () => [
    (await panel.boundingBox())!.width,
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ];
  expect(await widths()).toEqual([200, 0]);
  await table.getByRole("button", { name: "이름 필터" }).click();
  await page.getByRole("textbox", { name: "이름 필터" }).fill("zz");
  await expect(table.getByText("조건에 맞는 사용자가 없습니다.")).toBeVisible();
  await expect.poll(widths).toEqual([200, 0]);
  await page.setViewportSize({ width: 600, height: 844 });
  await expect.poll(widths).toEqual([200, 0]);
});

test("빈 표의 폭이 바뀌어도 ResizeObserver loop 오류가 나지 않는다", async ({ page }) => {
  const table = await openStory(page, "datatable--empty");
  const errors = await table.locator("..").evaluate(async (region) => {
    const found: string[] = [];
    window.addEventListener("error", (event) => found.push(event.message));
    const text = region.querySelector(".dds-data-table__empty-text")!;
    const heights: number[] = [];
    // 창 크기를 바꾸면 resize 이벤트가 먼저 폭을 재서 드러나지 않는다 — 부모 폭만 바꾼다.
    for (const width of [400, 150, 400, 150]) {
      region.parentElement!.style.width = `${width}px`;
      for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame);
      heights.push(text.clientHeight);
    }
    return { found, wrapped: heights[1]! > heights[0]! };
  });
  expect(errors).toEqual({ found: [], wrapped: true });
});

test("고정 열에 반쯤 덮인 필터 버튼을 마우스로 누르면 표가 움직이지 않고 열린다", async ({ page }) => {
  await page.setViewportSize({ width: 570, height: 844 });
  const table = await openStory(page, "datatable--functional-demo");
  const region = table.locator("..");
  const filter = table.getByRole("button", { name: "이메일 필터" });
  const pinned = (await table.getByRole("columnheader", { name: /이름/ }).boundingBox())!;
  const start = (await filter.boundingBox())!;
  await region.evaluate((element, by) => { element.scrollLeft = by; }, start.x + start.width / 2 - pinned.x - pinned.width);
  await expect.poll(() => isUncovered(filter)).toBe(false);
  const left = await region.evaluate((element) => element.scrollLeft);
  const box = (await filter.boundingBox())!;
  await page.mouse.click(box.x + box.width - 4, box.y + box.height / 2);
  await expect(page.getByRole("textbox", { name: "이메일 필터" })).toBeFocused();
  expect(await region.evaluate((element) => element.scrollLeft)).toBe(left);
});

test("필터에 입력하고 표를 옆으로 옮긴 뒤 다른 버튼을 누르면, 표가 되감기지 않고 그 버튼이 눌린다", async ({ page }) => {
  for (const press of [/^상태 필터/, "요금제 정렬"]) {
    const table = await openStory(page, "datatable--filter-headers");
    const region = table.locator("..");
    await region.evaluate((element) => { element.style.width = "360px"; });
    const email = table.getByRole("button", { name: /이메일 주소 필터/ });
    await email.click();
    await expect(page.getByRole("textbox", { name: /이메일 주소 필터/ })).toBeFocused();
    await page.keyboard.type("example");
    // 방금 쓴 버튼이 화면 밖으로 나가야 닫힐 때 표를 되감을 이유가 생긴다.
    await region.evaluate((element) => { element.scrollLeft = element.scrollWidth; });
    await expect.poll(() => isUncovered(email)).toBe(false);
    const left = await region.evaluate((element) => element.scrollLeft);
    const box = (await table.getByRole("button", { name: press }).boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    if (press === "요금제 정렬") await expect(table.getByRole("columnheader", { name: /요금제/ })).toHaveAttribute("aria-sort", "ascending");
    else await expect(page.getByRole("radio", { name: "대기" })).toBeFocused();
    expect(await region.evaluate((element) => element.scrollLeft)).toBe(left);
  }
});

test("칸 안 버튼의 포커스 링이 잘리지 않는다", async ({ page }) => {
  const region = await openPinnedActions(page);
  const clipped = await region.getByRole("button", { name: "U-00001 편집" }).evaluate((button) => {
    const ring = 4;
    const box = button.getBoundingClientRect();
    const found: string[] = [];
    for (let parent = button.parentElement!; !parent.matches("table"); parent = parent.parentElement!) {
      if (getComputedStyle(parent).overflow === "visible") continue;
      const clip = parent.getBoundingClientRect();
      if (box.left - ring < clip.left || box.top - ring < clip.top || box.right + ring > clip.right || box.bottom + ring > clip.bottom) found.push(parent.className);
    }
    return found;
  });
  expect(clipped).toEqual([]);
});

test("칸 안 xsmall 버튼: 모바일 밀도에서 이웃 행을 덮지 않고 조작 영역이 44다", async ({ page }) => {
  const table = await openStory(page, "datatable--pinned-actions", "density:mobile");
  const button = table.getByRole("button", { name: "U-00002 편집" });
  await button.scrollIntoViewIfNeeded();
  const hits = await button.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return [-23, -21, 21, 23].map((dy) => element.contains(document.elementFromPoint(x + width / 2, y + height / 2 + dy)));
  });
  expect(hits).toEqual([false, true, true, false]);
});

test("말줄임된 칸에 마우스를 올리면 전체 글을 툴팁으로 보인다", async ({ page }) => {
  const table = await openStory(page, "datatable--long-content");
  const long = table.getByText("a.very.long.address");
  await long.first().hover();
  await expect(long.first()).toHaveAttribute("title", "a.very.long.address.that.does.not.fit.in.the.column@partners.example.com");
  const short = table.getByText("김도경", { exact: true });
  await short.hover();
  await expect(short).not.toHaveAttribute("title");
});

test("마우스를 올린 행에서도 중립 배지의 배경이 보인다", async ({ page }) => {
  for (const theme of ["light", "dark"]) {
    const table = await openStory(page, "datatable--functional-demo", `theme:${theme}`);
    const badge = table.getByRole("row", { name: /이서준/ }).getByText("정지");
    await expect.poll(() => background(badge)).not.toBe("rgba(0, 0, 0, 0)");
    const rest = await background(badge);
    await badge.hover();
    await expect.poll(() => background(badge), theme).not.toBe(rest);
    expect(await background(badge)).not.toBe(await background(badge.locator("xpath=ancestor::td")));
  }
});

test("Table의 한글 칸은 좁아도 글자마다 끊기지 않고, hover 배경은 본문 행에만 있다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const table = await openStory(page, "table--state-matrix");
  for (const target of [table.getByRole("cell", { name: "김도경" }), table.getByRole("columnheader", { name: "이름" })]) {
    expect(await target.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return range.getClientRects().length;
    })).toBe(1);
  }

  // 일본어는 띄어쓰기가 없어 글자 단위로 줄을 바꿔야 표가 화면에 남는다.
  const width = await table.evaluate((element) => element.scrollWidth);
  await table.getByRole("cell", { name: "김도경" }).evaluate((cell) => {
    const text = document.createElement("span");
    text.textContent = "この製品は会社の新しい管理画面から設定を変更した場合にのみ利用できます";
    cell.lang = "ja";
    cell.replaceChildren(text);
  });
  expect(await table.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(width);

  const rows = table.getByRole("row");
  const rest = "rgba(0, 0, 0, 0)";
  await rows.nth(1).getByRole("cell").first().hover();
  await expect.poll(() => background(rows.nth(1))).not.toBe(rest);
  for (const row of [rows.first(), rows.last()]) {
    await row.locator("th, td").first().hover();
    await expect.poll(() => background(rows.nth(1))).toBe(rest);
    expect(await background(row)).toBe(rest);
  }
});

test("창 안의 표는 칸을 한 글자 폭까지 누르지 않고 가로로 스크롤한다", async ({ page }) => {
  await page.goto("/iframe.html?id=table--functional-demo&viewMode=story");
  const wrapper = page.locator(".dds-table__wrapper").first();
  // Dialog·Sheet·Popover의 본문과 같은 줄바꿈 규칙을 물려준다.
  await page.locator("#storybook-root").evaluate((root) => {
    root.style.cssText = "width: 200px; word-break: keep-all; overflow-wrap: anywhere";
  });
  expect(await wrapper.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
});
