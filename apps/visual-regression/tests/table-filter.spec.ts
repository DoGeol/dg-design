import { expect, test, type Locator, type Page } from "@playwright/test";

async function openTable(page: Page, id: string, globals = "") {
  await page.goto(`/iframe.html?id=${id}&viewMode=story&globals=${globals}`);
  const table = page.locator("#storybook-root").getByRole("table").first();
  await expect(table).toBeVisible();
  return table;
}

const color = (target: Locator, property: "color" | "fill" | "backgroundColor") =>
  target.evaluate((element, key) => getComputedStyle(element)[key], property);

test("필터는 버튼 아래 창에서 바로 반영되고, Escape로 닫으면 걸린 표시가 남는다", async ({ page }) => {
  const table = await openTable(page, "datatable--functional-demo");
  const filter = table.getByRole("button", { name: /^이름 필터/ });
  const icon = filter.locator("path");
  expect(await color(icon, "fill")).toBe("none");
  const idle = await color(filter, "color");

  await filter.click();
  const input = page.getByRole("textbox", { name: "이름 필터" });
  await expect(input).toBeFocused();
  await page.keyboard.type("김");
  await expect(table.getByRole("row")).toHaveCount(2);
  await expect(input).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: "필터 결과 1건" })).toHaveCount(1);

  await page.keyboard.press("Escape");
  await expect(input).toHaveCount(0);
  await expect(filter).toBeFocused();
  await expect(filter).toHaveAccessibleName("이름 필터: 김");
  expect(await color(icon, "fill")).not.toBe("none");
  expect(await color(filter, "color")).not.toBe(idle);
});

test("키보드만으로 선택 필터를 열고 고르고 지운다", async ({ page }) => {
  const table = await openTable(page, "datatable--functional-demo");
  await table.getByRole("button", { name: "상태 필터" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("radio", { name: "전체" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: "활성" })).toBeChecked();
  await expect(table.getByRole("row")).toHaveCount(3);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(table.getByRole("row")).toHaveCount(5);
  await expect(page.getByRole("radio", { name: "전체" })).toBeFocused();
});

test("0건이 되어도 입력을 이어 갈 수 있고, 가상 스크롤 표도 창을 닫지 않는다", async ({ page }) => {
  const table = await openTable(page, "datatable--virtualized");
  await table.getByRole("button", { name: "이름 필터" }).click();
  const input = page.getByRole("textbox", { name: "이름 필터" });
  await expect(input).toBeFocused();
  await page.keyboard.type("사용자 99999");
  await expect(table.getByText("표시할 데이터가 없습니다.")).toBeVisible();
  await expect(input).toBeFocused();
  await page.keyboard.press("Backspace");
  await expect(table.getByRole("checkbox", { name: "가상 사용자 목록 U-09999 선택" })).toBeVisible();
  await expect(input).toBeFocused();
});

test("모바일 밀도에서는 하단 Sheet로 열리고 완료로 닫는다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const table = await openTable(page, "datatable--filter-headers", "density:mobile");
  await table.getByRole("button", { name: "이름 필터" }).click();
  const sheet = page.getByRole("dialog", { name: "이름 필터" });
  await expect(sheet.getByRole("textbox")).toBeFocused();
  await expect.poll(async () => {
    const box = (await sheet.boundingBox())!;
    return [box.x, box.width, Math.round(box.y + box.height)];
  }).toEqual([0, 390, 844]);
  await page.keyboard.type("최");
  await expect(sheet.getByRole("status")).toHaveText("필터 결과 1건");
  await sheet.getByRole("button", { name: "완료" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(table.getByRole("button", { name: "이름 필터: 최" })).toBeFocused();
});

for (const [name, globals] of [["Popover", ""], ["Sheet", "density:mobile"]] as const) {
  test(`글자를 200%로 키워도 ${name} 안의 입력칸과 버튼이 화면 안에 남는다`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    const table = await openTable(page, "datatable--functional-demo", globals);
    await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
    await table.getByRole("button", { name: "이름 필터" }).click();
    const panel = page.getByRole(name === "Sheet" ? "dialog" : "group", { name: "이름 필터" });
    await expect(panel.getByRole("textbox")).toBeFocused();
    expect(await panel.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
    const { x, width } = (await panel.getByRole("button").last().boundingBox())!;
    expect(x + width).toBeLessThanOrEqual(320);
  });
}

test("오른쪽에서 왼쪽으로 쓰는 문서에서도 머리글과 칸 글자가 같은 끝에 맞는다", async ({ page }) => {
  const table = await openTable(page, "datatable--filter-bar");
  await page.evaluate(() => { document.documentElement.dir = "rtl"; });
  const right = (target: Locator) => target.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return Math.round(range.getBoundingClientRect().right);
  });
  const label = await right(table.getByRole("columnheader", { name: "이메일" }).locator(".dds-data-table__heading-label"));
  expect(await right(table.getByText("dokyung.kim@example.com"))).toBe(label);
});

for (const [name, globals, target] of [["데스크톱", "", 24], ["모바일", "density:mobile", 44]] as const) {
  test(`${name}: 정렬·필터 버튼은 ${target}px로 눌리고 서로 덮거나 칸 밖으로 잘리지 않는다`, async ({ page }) => {
    for (const id of ["datatable--functional-demo", "datatable--filter-headers"]) {
      const table = await openTable(page, id, globals);
      await expect(table.getByRole("button", { name: /필터/ }).first()).toHaveCSS("width", `${target}px`);
      const problems = await table.locator("thead th").evaluateAll((cells, size) =>
        cells.flatMap((cell) => {
          cell.scrollIntoView({ inline: "center", block: "nearest" });
          return [...cell.querySelectorAll("button")].flatMap((button) => {
            const { left, right, top, bottom } = button.getBoundingClientRect();
            const [x, y, half] = [(left + right) / 2, (top + bottom) / 2, size / 2 - 0.5];
            const across = Math.max(half, (right - left) / 2 - 0.5);
            return [[x - across, y], [x + across, y], [x, y - half], [x, y + half]]
              .filter(([px, py]) => !button.contains(document.elementFromPoint(px!, py!)))
              .map(([px, py]) => `${button.getAttribute("aria-label")} ${px! - x},${py! - y}`);
          });
        }), target);
      expect(problems, id).toEqual([]);
    }
  });
}

test("라벨 줄은 정렬 방향·폭과 상관없이 나란하고, 끝 정렬 라벨은 숫자 끝에 맞고, 긴 라벨은 말줄임한다", async ({ page }) => {
  for (const globals of ["", "density:mobile"]) {
    const table = await openTable(page, "datatable--filter-headers", globals);
    const labels = table.locator(".dds-data-table__heading-label");
    const middles = await labels.evaluateAll((items) => items.map((item) => {
      const { top, bottom } = item.getBoundingClientRect();
      return Math.round((top + bottom) / 2);
    }));
    const checkbox = (await table.locator("thead .dds-checkbox__box").boundingBox())!;
    expect(new Set(middles).size, globals).toBe(1);
    expect(Math.abs(checkbox.y + checkbox.height / 2 - middles[0]!)).toBeLessThanOrEqual(1);

    const seats = (await labels.filter({ hasText: "좌석" }).boundingBox())!;
    const cell = (await table.getByRole("cell", { name: "1004", exact: true }).boundingBox())!;
    expect(cell.x + cell.width - 16 - seats.x - seats.width).toBeLessThanOrEqual(1);
    expect(await labels.filter({ hasText: "대표 이메일" }).evaluate((item) => item.scrollWidth > item.clientWidth)).toBe(true);
  }
});

test("필터를 지우는 앱 버튼은 화면 밖 열에 걸린 필터까지 푼다", async ({ page }) => {
  const table = await openTable(page, "datatable--filter-headers");
  await expect(table.getByRole("button", { name: "상태 필터: 대기" })).toHaveCount(1);
  await expect(table.getByRole("row")).toHaveCount(2);
  await page.getByRole("button", { name: "필터 모두 지우기" }).click();
  await expect(table.getByRole("row")).toHaveCount(5);
  await expect(table.getByRole("button", { name: /필터:/ })).toHaveCount(0);
});

test("표 위 막대는 칩에 속성 이름과 값을 보이고 초기화로 모두 푼다", async ({ page }) => {
  const table = await openTable(page, "datatable--filter-bar");
  const status = page.getByRole("combobox", { name: "상태" });
  await status.click();
  await page.getByRole("option", { name: "활성" }).click();
  await expect(status).toHaveText("상태: 활성");
  await page.getByRole("textbox", { name: "사용자 검색" }).fill("김");
  await expect(page.getByRole("status")).toHaveText("1건");
  await expect(table.getByRole("row")).toHaveCount(2);
  await page.getByRole("button", { name: "초기화" }).click();
  await expect(status).toHaveText("상태: 전체");
  await expect(table.getByRole("row")).toHaveCount(5);
});

test("표 위 막대는 좁은 화면에서 글자를 200%로 키워도 페이지를 옆으로 넘치게 하지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await openTable(page, "datatable--filter-bar", "density:mobile");
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
});
