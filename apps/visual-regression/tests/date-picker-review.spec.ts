import { expect, test, type Locator, type Page } from "@playwright/test";

const story = (id: string) => `/iframe.html?id=${id}&viewMode=story`;
const trigger = (page: Page) => page.locator("#storybook-root .dds-date-picker__trigger");
const day = (dialog: Locator, date: string) => dialog.locator(`[data-date="${date}"]:not([data-outside])`);

async function openPicker(page: Page, id: string) {
  await page.goto(story(id));
  await trigger(page).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator('[data-date][tabindex="0"]')).toBeFocused();
  await dialog.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
  return dialog;
}

async function center(locator: Locator) {
  const box = (await locator.boundingBox())!;
  return [box.x + box.width / 2, box.y + box.height / 2] as const;
}

test("직접 친 날짜로 달력이 옮겨가고 포커스는 입력칸에 남는다", async ({ page }) => {
  const dialog = await openPicker(page, "daterangepicker--functional-demo");
  const start = dialog.getByRole("textbox", { name: "시작일" });
  await start.fill("");
  await start.pressSequentially("20270503");
  await expect(day(dialog, "2027-05-03")).toBeVisible();
  await expect(start).toBeFocused();
  await dialog.getByRole("button", { name: "7일", exact: true }).click();
  await expect(day(dialog, "2026-09-27")).toHaveAttribute("data-selected", "true");
});

test("단일 날짜: 치고 트리거를 누르면 확정하고 닫힌 채로 남는다", async ({ page }) => {
  const dialog = await openPicker(page, "datepicker--functional-demo");
  await dialog.getByRole("textbox").fill("2026.09.03");
  await trigger(page).click();
  await expect(dialog).toBeHidden();
  await expect(trigger(page)).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator('input[name="visitDate"]')).toHaveValue("2026-09-03");
});

for (const [name, width] of [["팝오버", 1280], ["시트", 375]] as const) {
  test(`${name}: 범위를 벗어난 입력은 바깥을 눌러 닫혀도 이유가 필드에 남는다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const dialog = await openPicker(page, "datepicker--functional-demo");
    await dialog.getByRole("textbox").fill("2027.05.03");
    await page.mouse.click(width - 20, 20);
    await expect(dialog).toBeHidden();
    await expect(page.locator('input[name="visitDate"]')).toHaveValue("2026-09-27");
    await expect(trigger(page)).toHaveAccessibleDescription("2026. 10. 31.까지 선택할 수 있습니다.");
    await expect(page.getByRole("alert")).toBeVisible();
    // 다시 열면 지운다.
    await trigger(page).click();
    await expect(page.locator("#storybook-root").getByRole("alert")).toBeHidden();
  });
}

test("범위의 첫 클릭은 시작 칸에 보이고 종료를 고르기 전에는 적용되지 않는다", async ({ page }) => {
  const dialog = await openPicker(page, "daterangepicker--functional-demo");
  const [start, end] = [dialog.getByRole("textbox", { name: "시작일" }), dialog.getByRole("textbox", { name: "종료일" })];
  await day(dialog, "2026-09-10").click();
  await expect(start).toHaveValue("2026. 09. 10.");
  await expect(end).toHaveValue("");
  await dialog.getByRole("button", { name: "적용" }).click();
  await expect(end).toHaveAttribute("aria-invalid", "true");
  await expect(dialog.getByRole("alert")).toHaveCount(1);
  await expect(page.locator('input[name="tripStart"]')).toHaveValue("2026-09-27");
  await day(dialog, "2026-09-14").click();
  await expect(end).toHaveValue("2026. 09. 14.");
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await dialog.getByRole("button", { name: "적용" }).click();
  await expect(page.locator('input[name="tripStart"]')).toHaveValue("2026-09-10");
  await expect(page.locator('input[name="tripEnd"]')).toHaveValue("2026-09-14");
});

test("끌어서 고른 범위와 끝을 끌어 고친 범위가 입력칸에 그대로 보인다", async ({ page }) => {
  const dialog = await openPicker(page, "daterangepicker--functional-demo");
  const [start, end] = [dialog.getByRole("textbox", { name: "시작일" }), dialog.getByRole("textbox", { name: "종료일" })];
  const drag = async (from: string, to: string) => {
    await page.mouse.move(...await center(day(dialog, from)));
    await page.mouse.down();
    await page.mouse.move(...await center(day(dialog, to)), { steps: 5 });
    await page.mouse.up();
  };
  await drag("2026-09-08", "2026-09-11");
  await expect(start).toHaveValue("2026. 09. 08.");
  await expect(end).toHaveValue("2026. 09. 11.");
  await drag("2026-09-08", "2026-09-10");
  await expect(start).toHaveValue("2026. 09. 10.");
  await expect(end).toHaveValue("2026. 09. 11.");
});

test("덜 친 칸에서 달력을 눌러도 오류 문구에 밀려 클릭을 놓치지 않는다", async ({ page }) => {
  const dialog = await openPicker(page, "datepicker--entry-options");
  await dialog.getByRole("textbox", { name: "시각" }).fill("14:30");
  const cell = dialog.locator("[data-date]:not([data-outside])").nth(9);
  const before = (await cell.getAttribute("data-date"))!;
  await page.mouse.click(...await center(dialog.getByRole("button", { name: "다음 달" })));
  await expect(cell).not.toHaveAttribute("data-date", before);
  const date = (await cell.getAttribute("data-date"))!;
  await cell.click();
  await expect(dialog.getByRole("textbox", { name: "날짜" })).toHaveValue(new RegExp(date.replaceAll("-", ". ").replaceAll(".", "\\.")));
  await expect(dialog.getByRole("textbox", { name: "시각" })).toHaveValue("14:30");
  await dialog.getByRole("button", { name: "적용" }).click();
  await expect(page.locator('input[name="meetingStart"]')).toHaveValue(`${date}T14:30:00`);
  await expect(trigger(page)).toContainText("14:30");
});

for (const width of [1280, 375]) {
  test(`${width}px: 적용이 막히면 첫 틀린 칸으로 가고, 조합 중인 한글 시각은 그대로 둔다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    const dialog = await openPicker(page, "datepicker--entry-options");
    const time = dialog.getByRole("textbox", { name: "시각" });
    await dialog.getByRole("textbox", { name: "날짜" }).fill("2026.10.09");
    await dialog.getByRole("button", { name: "적용" }).click();
    await expect(time).toBeFocused();
    await expect(time).toBeInViewport({ ratio: 1 });
    const cdp = await page.context().newCDPSession(page);
    await page.keyboard.insertText("오후 7");
    for (const text of ["ㅅ", "시"]) {
      await cdp.send("Input.imeSetComposition", { text, selectionStart: 1, selectionEnd: 1 });
      await expect(time).toHaveValue(`오후 7${text}`);
      await expect(dialog.getByRole("alert")).toHaveCount(0);
    }
    // 조합을 끝내지 않은 채 바로 누른다.
    await dialog.getByRole("button", { name: "적용" }).click();
    await expect(page.locator('input[name="meetingStart"]')).toHaveValue("2026-10-09T19:00:00");
  });
}

test("앱 오류는 닫힌 필드에 테두리와 문구로 보인다", async ({ page }) => {
  await page.goto(story("datepicker--entry-options"));
  await expect(trigger(page)).toHaveText("아직 정하지 않음");
  await expect(trigger(page)).toHaveAccessibleDescription("회의 시작 시각을 고르세요.");
  const critical = await trigger(page).evaluate((element) => {
    const probe = element.appendChild(document.createElement("i"));
    probe.style.color = "var(--dds-color-stroke-critical)";
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  });
  await expect(trigger(page)).toHaveCSS("border-top-color", critical);
});

test("서머타임 중복 시각은 이름이 붙은 선택지 한 묶음으로 묻는다", async ({ page }) => {
  const dialog = await openPicker(page, "datepicker--zoned-date-time");
  await dialog.getByRole("textbox", { name: "Time" }).fill("01:15 AM");
  await expect(dialog.getByRole("radio")).toHaveCount(2);
  await expect(dialog.getByRole("alert")).toHaveCount(1);
  await dialog.getByRole("radio", { name: "UTC−04:00 (Eastern Daylight Time)" }).click();
  await expect(dialog.getByRole("radio")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Apply" }).click();
  await expect(dialog).toBeHidden();
  await expect(trigger(page)).toContainText("1:15");
});

test("덜 친 글자는 팝오버와 시트가 바뀌어도 남는다", async ({ page }) => {
  const dialog = await openPicker(page, "daterangepicker--functional-demo");
  await dialog.getByRole("textbox", { name: "시작일" }).fill("2026.1");
  await page.setViewportSize({ width: 375, height: 667 });
  const sheet = page.getByRole("dialog");
  await expect(sheet).toHaveAttribute("aria-modal", "true");
  await expect(sheet.getByRole("textbox", { name: "시작일" })).toHaveValue("2026.1");
});

for (const [name, from, drop, expected] of [
  ["시작을 달력 밖에서", "2026-09-27", "outside", ["2026. 09. 29.", "2026. 10. 02."]],
  ["종료를 두 달 사이에서", "2026-10-02", "gap", ["2026. 09. 27.", "2026. 09. 29."]],
  ["시작을 고를 수 없는 날에서", "2026-09-27", "2026-10-04", ["2026. 09. 29.", "2026. 10. 02."]],
  ["시작을 종료 날짜까지 끌고 달력 밖에서", "2026-09-27", "over-end", ["2026. 10. 02.", "2026. 10. 02."]],
  ["새로 고르던 날을 달력 밖에서", "2026-09-22", "outside", ["2026. 09. 22.", "2026. 09. 29."]],
  ["새로 누른 날을 움직이지 않고 달력 밖에서", "2026-09-06", "straight-outside", ["2026. 09. 06.", ""]],
] as const) {
  test(`기간 끌기: ${name} 놓아도 반대쪽 날짜를 잃지 않는다`, async ({ page }) => {
    const dialog = await openPicker(page, "daterangepicker--functional-demo");
    const grids = dialog.getByRole("grid");
    const [left, right] = [(await grids.nth(0).boundingBox())!, (await grids.nth(1).boundingBox())!];
    await page.mouse.move(...await center(day(dialog, from)));
    await page.mouse.down();
    if (drop !== "straight-outside") {
      await page.mouse.move(...await center(day(dialog, drop === "over-end" ? "2026-10-02" : "2026-09-29")), { steps: 5 });
    }
    // 한 번에 옮긴다 — 지나는 날짜 칸이 결과를 바꾸지 않게.
    if (drop === "gap") await page.mouse.move((left.x + left.width + right.x) / 2, left.y + left.height / 2);
    else if (drop === "2026-10-04") await page.mouse.move(...await center(day(dialog, drop)));
    else await page.mouse.move(...await center(dialog.getByText("종료일", { exact: true })));
    await page.mouse.up();
    await expect(dialog.getByRole("textbox", { name: "시작일" })).toHaveValue(expected[0]);
    await expect(dialog.getByRole("textbox", { name: "종료일" })).toHaveValue(expected[1]);
  });
}

for (const [name, text] of [["범위를 벗어난 날짜", "2027.05.03"], ["덜 친 날짜", "2026.09"]] as const) {
  test(`${name}를 두고 아래 버튼을 눌러도 오류 문구에 밀려 클릭을 놓치지 않는다`, async ({ page }) => {
    await page.goto(story("datepicker--functional-demo"));
    await expect(trigger(page)).toBeVisible();
    await page.evaluate(() => {
      const save = Object.assign(document.createElement("button"), { textContent: "저장", onclick: () => { save.dataset.clicks = `${Number(save.dataset.clicks ?? 0) + 1}`; } });
      save.style.cssText = "display: block; width: 100%; height: 36px;";
      document.querySelector("#storybook-root")!.append(save);
    });
    const save = page.getByRole("button", { name: "저장" });
    const before = (await save.boundingBox())!;
    await trigger(page).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox").fill(text);
    // 왼쪽은 열린 패널에 가린다.
    await page.mouse.click(1200, before.y + 4);
    await expect(save).toHaveAttribute("data-clicks", "1");
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("alert")).toBeVisible();
    expect((await save.boundingBox())!.y).toBeGreaterThan(before.y);
  });
}

test("바깥 라벨이 걸려도 트리거 이름에 고른 값이 남는다", async ({ page }) => {
  // Playwright의 이름 계산은 네이티브 라벨이 걸린 버튼의 자기 참조를 Chromium과 다르게 읽는다 — 브라우저의 접근성 트리를 본다.
  const cdp = await page.context().newCDPSession(page);
  const triggerNames = async () => {
    const { nodes } = await cdp.send("Accessibility.getFullAXTree");
    return nodes.filter(({ role, properties }) => role?.value === "button" && properties?.some((property) => property.name === "hasPopup"))
      .map(({ name }) => name?.value);
  };
  await page.goto(story("datepicker--field-states"));
  await expect(trigger(page).nth(2)).toBeVisible();
  expect((await triggerNames())[2]).toMatch(/^정산일 ?\*? 날짜 선택 안 함$/);
  await page.goto(story("datepicker--functional-demo"));
  await expect(trigger(page)).toBeVisible();
  await trigger(page).evaluate((element) => element.before(Object.assign(document.createElement("label"), { htmlFor: element.id, textContent: "출발일" })));
  expect(await triggerNames()).toEqual(["방문 날짜 2026. 9. 27."]);
});

/** semantic 토큰을 요소 자리에서 읽은 색. */
const token = (locator: Locator, name: string) => locator.evaluate((element, variable) => {
  const probe = element.appendChild(document.createElement("i"));
  probe.style.color = `var(${variable})`;
  const { color } = getComputedStyle(probe);
  probe.remove();
  return color;
}, name);

test("닫힌 필드: 필수·읽기 전용·빈 값·Field 안을 구분해 보인다", async ({ page }) => {
  await page.goto(story("datepicker--field-states"));
  const [due, received, settle] = [0, 1, 2].map((index) => trigger(page).nth(index)) as [Locator, Locator, Locator];
  await expect(due).toHaveAccessibleName("마감일 선택 안 함");
  await expect(due).toHaveAccessibleDescription("필수 영업일만 고를 수 있습니다.");
  await expect(due).toHaveCSS("color", await token(due, "--dds-color-fg-neutral-weak"));
  await expect(due.locator("svg")).toBeVisible();
  const [box, icon] = [(await due.boundingBox())!, (await due.locator("svg").boundingBox())!];
  expect(icon.x + icon.width).toBeGreaterThan(box.x + box.width - 24);
  await expect(received).toHaveCSS("color", await token(received, "--dds-color-fg-neutral"));
  for (const hover of [false, true]) {
    if (hover) await received.hover();
    await expect(received).toHaveCSS("background-color", await token(received, "--dds-color-bg-neutral-weak"));
    await expect(received).toHaveCSS("border-top-color", await token(received, "--dds-color-stroke-neutral-weak"));
  }
  await expect(settle).toHaveAccessibleDescription("필수 정산일을 고르세요.");
  await expect(settle).toHaveCSS("border-top-color", await token(settle, "--dds-color-stroke-critical"));
  await expect(page.locator("#storybook-root").getByText("*", { exact: true })).toHaveCount(2);
});

test("고대비 모드에서 트리거의 키보드 포커스가 보인다", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto(story("datepicker--functional-demo"));
  await expect(trigger(page)).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(trigger(page)).toBeFocused();
  await expect(trigger(page)).toHaveCSS("outline-style", "solid");
  await expect(trigger(page)).toHaveCSS("outline-width", "2px");
});

test("패널의 글자 크기는 앱 body를 따라가지 않고 오류는 critical 색이다", async ({ page }) => {
  await page.goto(story("datepicker--local-date-time"));
  await expect(trigger(page)).toBeVisible();
  await page.addStyleTag({ content: "body { font-size: 22px; }" });
  await trigger(page).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Time", { exact: true })).toHaveCSS("font-size", "14px");
  await expect(dialog.getByText("Time", { exact: true })).toHaveCSS("font-weight", "700");
  await expect(day(dialog, "2026-09-10")).toHaveCSS("font-size", "14px");
  await dialog.getByRole("textbox", { name: "Time", exact: true }).fill("99:99 AM");
  const alert = dialog.getByRole("alert");
  await expect(alert).toHaveCSS("font-size", "13px");
  await expect(alert).toHaveCSS("margin-top", "0px");
  await expect(alert).toHaveCSS("color", await token(alert, "--dds-color-fg-critical"));
});

test("오늘은 선택과 별개로 굵은 숫자와 점으로 보인다", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-09-16T03:00:00Z"));
  const dialog = await openPicker(page, "datepicker--functional-demo");
  const dot = (date: string) => day(dialog, date).evaluate((element) => {
    const { content, borderTopWidth } = getComputedStyle(element, "::after");
    return content === "none" ? null : borderTopWidth;
  });
  await expect(day(dialog, "2026-09-16")).toHaveCSS("font-weight", "700");
  expect(await dot("2026-09-16")).toBe("2px");
  expect(await dot("2026-09-17")).toBeNull();
  await expect(day(dialog, "2026-09-17")).toHaveCSS("font-weight", "400");
});

test("고를 수 없는 날은 흐리고, 올려도 누를 수 있어 보이지 않는다", async ({ page }) => {
  const dialog = await openPicker(page, "daterangepicker--functional-demo");
  const closed = day(dialog, "2026-10-04");
  await expect(closed).toHaveCSS("text-decoration-line", "line-through");
  await expect(closed).toHaveCSS("color", await token(closed, "--dds-color-fg-disabled"));
  await expect(closed).toHaveCSS("cursor", "not-allowed");
  const before = await closed.evaluate((element) => getComputedStyle(element).backgroundColor);
  await closed.hover();
  await closed.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
  await expect(closed).toHaveCSS("background-color", before);
});

for (const theme of ["light", "dark"]) {
  test(`기간의 양 끝은 진하고 사이는 옅다 · ${theme}`, async ({ page }) => {
    const dialog = await openPicker(page, `daterangepicker--functional-demo&globals=theme:${theme}`);
    const [start, middle, end] = ["2026-09-27", "2026-09-29", "2026-10-02"].map((date) => day(dialog, date)) as [Locator, Locator, Locator];
    const solid = await token(start, "--dds-color-bg-brand-solid");
    await expect(start).toHaveCSS("background-color", solid);
    await expect(end).toHaveCSS("background-color", solid);
    await expect(middle).toHaveCSS("background-color", await token(middle, "--dds-color-bg-brand-weak"));
    await expect(middle).toHaveCSS("color", await token(middle, "--dds-color-fg-neutral"));
  });
}

test("끝 달에 닿은 이동 버튼은 포커스를 지키고 Tab 순서가 이어진다", async ({ page }) => {
  const dialog = await openPicker(page, "datepicker--functional-demo");
  const next = dialog.getByRole("button", { name: "다음 달" });
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(day(dialog, "2026-10-31")).toBeVisible();
  await expect(next).toBeFocused();
  await expect(next).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Shift+Tab");
  await expect(dialog.getByRole("button", { name: "이전 달" })).toBeFocused();
});

test("단일 달력: 영어 달 이름과 버튼 셋이 한 줄이고 버튼은 오른쪽에 붙는다", async ({ page }) => {
  const dialog = await openPicker(page, "datepicker--local-date-time");
  // 한 줄에 서는지는 글꼴 폭에 달렸다 — 기기마다 다른 대체 글꼴 대신 하나로 고정한다.
  await page.addStyleTag({ content: "body { font-family: Arial, 'Liberation Sans', sans-serif; }" });
  const title = dialog.locator(".dds-date-picker-calendar__title");
  await expect(title).toHaveText("Sep 2026");
  expect(await title.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return range.getClientRects().length;
  })).toBe(1);
  // 글꼴이 바뀌면 패널 위치가 다시 잡힌다 — 좌표를 따로 재면 사이에 움직일 수 있어 한 번에 잰다.
  const [clear, apply, grid] = await dialog.evaluate((element) => {
    const button = (name: string) => [...element.querySelectorAll("button")].find((item) => item.textContent === name)!;
    return [button("Clear"), button("Apply"), element.querySelector('[role="grid"]')!].map((item) => {
      const { y, right } = item.getBoundingClientRect();
      return { y, right };
    });
  });
  expect(apply!.y).toBe(clear!.y);
  expect(Math.abs(apply!.right - grid!.right)).toBeLessThan(1);
});

test("320px 시트: 날짜 칸이 겹치지 않고 하단 버튼은 폭을 나눈 44px이다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  const dialog = await openPicker(page, "daterangepicker--functional-demo&globals=density:mobile");
  const [sunday, monday] = [(await day(dialog, "2026-09-06").boundingBox())!, (await day(dialog, "2026-09-07").boundingBox())!];
  expect(monday.x).toBeGreaterThanOrEqual(sunday.x + sunday.width - 0.5);
  expect(sunday.height).toBe(44);
  await expect(day(dialog, "2026-09-06")).toHaveCSS("font-size", "16px");
  const scroll = await dialog.locator(".dds-date-picker__calendar-scroll").evaluate((element) => element.scrollWidth - element.clientWidth);
  expect(scroll).toBe(0);
  const buttons = await Promise.all(["지우기", "취소", "적용"].map(async (name) => (await dialog.getByRole("button", { name }).boundingBox())!));
  for (const { width, height, y } of buttons) {
    expect(height).toBe(44);
    expect(y).toBe(buttons[0]!.y);
    expect(Math.abs(width - buttons[0]!.width)).toBeLessThan(1);
  }
});

test("거꾸로 친 기간은 종료 칸에 알리고 달력에는 시작만 칠한다", async ({ page }) => {
  const dialog = await openPicker(page, "daterangepicker--functional-demo");
  await dialog.getByRole("textbox", { name: "시작일" }).fill("2026.10.20");
  const end = dialog.getByRole("textbox", { name: "종료일" });
  await expect(end).toHaveAttribute("aria-invalid", "true");
  await expect(end).toHaveAccessibleDescription("종료는 시작보다 빠를 수 없습니다.");
  await expect(dialog.locator("[data-selected]")).toHaveCount(1);
  await expect(dialog.getByRole("button", { name: "적용" })).toBeDisabled();
  await day(dialog, "2026-10-23").click();
  await expect(end).toHaveValue("2026. 10. 23.");
  await dialog.getByRole("button", { name: "적용" }).click();
  await expect(page.locator('input[name="tripEnd"]')).toHaveValue("2026-10-23");
});
