import { expect, test, type Locator, type Page } from "@playwright/test";

const open = async (page: Page, id: string) => {
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  // 전환 중간값이 아니라 끝난 색을 잰다.
  await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important; }" });
};

/** 토큰 값을 계산된 색으로 푼다. */
const color = (page: Page, token: string) =>
  page.evaluate((name) => {
    const probe = document.createElement("div");
    probe.style.color = `var(${name})`;
    document.body.append(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, token);

const overflow = (locator: Locator) => locator.evaluate((el) => el.scrollHeight - el.clientHeight);

for (const { story, name, affix } of [
  { story: "textfield--state-matrix-story", name: "medium", affix: "" },
  { story: "textfield--state-matrix-story", name: "medium", affix: " affix" },
  { story: "textarea--state-matrix-story", name: "medium", affix: "" },
]) {
  test(`${story}${affix}: 포커스·오류 테두리가 hover와 읽기 전용을 이긴다`, async ({ page }) => {
    await open(page, story);
    const ring = await color(page, "--dds-color-stroke-focus-ring");
    const critical = await color(page, "--dds-color-stroke-critical");
    const control = (state: string) => page.getByRole("textbox", { name: `${name} ${state}${affix}`, exact: true });
    const box = (state: string) => (affix ? control(state).locator("..") : control(state));

    const rest = await box("default").evaluate((el) => getComputedStyle(el).boxShadow);
    await control("default").hover();
    await expect(box("default")).not.toHaveCSS("box-shadow", rest);
    await control("default").click();
    await expect(box("default")).toHaveCSS("border-top-color", ring);

    await control("invalid").hover();
    await expect(box("invalid")).toHaveCSS("border-top-color", critical);

    await control("readonly").click();
    await expect(box("readonly")).toHaveCSS("border-top-color", ring);
    await control("readonly").evaluate((el) => {
      el.setAttribute("aria-invalid", "true");
      (el as HTMLElement).blur();
    });
    await expect(box("readonly")).toHaveCSS("border-top-color", critical);
  });
}

test("TextField: 긴 글자 장식은 잘리고 입력 폭이 남는다", async ({ page }) => {
  await open(page, "textfield--state-matrix-story");
  const input = page.getByRole("textbox", { name: "medium default affix", exact: true });
  await input.evaluate((el) => {
    el.parentElement!.style.width = "280px";
    el.nextElementSibling!.textContent = "원 (부가세 별도, 배송비 포함 금액 기준)";
  });
  expect(await input.evaluate((el) => el.clientWidth)).toBeGreaterThan(70);
  expect(await input.evaluate((el) => el.nextElementSibling!.getBoundingClientRect().right
    <= el.parentElement!.getBoundingClientRect().right)).toBe(true);
});

test("TextField: 요소가 든 장식은 모서리 밖으로 나온 표시 점을 자르지 않는다", async ({ page }) => {
  await open(page, "textfield--state-matrix-story");
  const affix = page.getByRole("textbox", { name: "medium default affix", exact: true }).locator("xpath=following-sibling::*");
  await affix.evaluate((el) => { el.innerHTML = "<span>점</span>"; });
  await expect(affix).toHaveCSS("overflow", "visible");
});

test("TextField: wrapper에 준 글자 꾸밈은 입력에만 닿고 바깥 문서 값은 닿지 않는다", async ({ page }) => {
  await open(page, "textfield--state-matrix-story");
  const input = page.getByRole("textbox", { name: "medium default affix", exact: true });
  const affix = input.locator("xpath=following-sibling::*");
  await page.evaluate(() => {
    Object.assign(document.body.style, { textAlign: "center", letterSpacing: "4px", textTransform: "uppercase" });
  });
  await expect(input).toHaveCSS("text-align", "start");
  await expect(input).toHaveCSS("letter-spacing", "normal");
  await expect(input).toHaveCSS("text-transform", "none");
  await input.evaluate((el) => {
    Object.assign(el.parentElement!.style, { textAlign: "right", letterSpacing: "2px", textTransform: "uppercase" });
  });
  await expect(input).toHaveCSS("text-align", "right");
  await expect(input).toHaveCSS("letter-spacing", "2px");
  await expect(input).toHaveCSS("text-transform", "uppercase");
  await expect(affix).toHaveCSS("letter-spacing", "normal");
  await expect(affix).toHaveCSS("text-transform", "none");
});

test("TextField xsmall: 글자 200%에서 줄이 상자 안에 들어간다", async ({ page }) => {
  await open(page, "textfield--state-matrix-story");
  const input = page.getByRole("textbox", { name: "xsmall default", exact: true });
  await expect(input).toHaveCSS("height", "28px");
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  const { inner, line } = await input.evaluate((el) => ({
    inner: el.clientHeight,
    line: Number.parseFloat(getComputedStyle(el).lineHeight),
  }));
  expect(inner).toBeGreaterThanOrEqual(line);
});

test("TextArea autoResize 폴백(field-sizing 미지원): 폭이 줄거나 숨었다 보여도 내용이 잘리지 않는다", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS);
    CSS.supports = (...args: [string, string?]) =>
      args[0] === "field-sizing" ? false : supports(...(args as [string, string]));
  });
  await open(page, "textarea--auto-resize");
  await page.addStyleTag({ content: ".dds-text-area { field-sizing: fixed !important; }" });
  // 역할 조회는 숨은 요소를 찾지 못한다.
  const area = page.locator('textarea[aria-label="자동 확장"]');
  // 폴백 CSS로 바뀐 뒤 한 번 입력해 폴백 높이에서 시작한다.
  await area.press("End");
  await area.pressSequentially(" 끝");
  await expect.poll(() => overflow(area)).toBe(0);
  const parent = area.locator("..");

  const before = await area.evaluate((el) => el.clientHeight);
  await parent.evaluate((el) => { el.style.width = "80px"; });
  await expect.poll(() => area.evaluate((el) => el.clientHeight)).toBeGreaterThan(before);
  await expect.poll(() => overflow(area)).toBe(0);

  await parent.evaluate((el) => { el.style.display = "none"; el.style.width = "60px"; });
  await expect(area).toBeHidden();
  await parent.evaluate((el) => { el.style.display = ""; });
  await expect.poll(() => overflow(area)).toBe(0);
  expect(errors).toEqual([]);
});

const mobileRow = async (page: Page, label: string, value: string, width: string) => {
  await open(page, "propertyfield--state-matrix");
  // 셋째 행이 PropertyField.Trigger를 쓴다.
  const row = page.locator('#storybook-root [data-dds-density="mobile"]').first().locator(".dds-property-field").nth(2);
  await row.evaluate((el, [labelText, valueText, rowWidth]) => {
    el.style.width = rowWidth!;
    el.querySelector("label")!.textContent = labelText!;
    el.querySelector(".dds-property-field__value")!.textContent = valueText!;
  }, [label, value, width]);
  return { label: row.locator("label"), value: row.locator(".dds-property-field__value") };
};
const clipped = (locator: Locator) => locator.evaluate((el) => el.scrollWidth - el.clientWidth);

test("PropertyField 모바일: 라벨과 값이 모두 길면 값이 남고 라벨이 말줄임된다", async ({ page }) => {
  const { label, value } = await mobileRow(page, "검색엔진에 노출되는 대표 설명 문구 표시 방식", "전체 공개로 설정됨", "280px");
  expect(await value.evaluate((el) => el.clientWidth)).toBeGreaterThanOrEqual(44);
  expect(await clipped(label)).toBeGreaterThan(0);
  // text-overflow는 블록 컨테이너에서만 그려진다.
  await expect(label).toHaveCSS("display", "block");
});

for (const { name, label, width } of [
  { name: "값이 짧은 행", label: "검색엔진에 문서 노출 허용 여부", width: "343px" },
  { name: "내용 폭 행", label: "검색엔진 노출 허용", width: "fit-content" },
]) {
  test(`PropertyField 모바일: ${name}은 라벨과 값이 모두 보인다`, async ({ page }) => {
    const row = await mobileRow(page, label, "켜짐", width);
    expect(await clipped(row.label)).toBe(0);
    expect(await clipped(row.value)).toBe(0);
  });
}

test("PropertyField: 라벨에 아이콘이 있어도 행 높이가 트리거와 같다", async ({ page }) => {
  await open(page, "propertyfield--state-matrix");
  const rows = page.locator(".dds-property-field:has(> .dds-property-field__trigger)");
  await expect(rows.first()).toBeVisible();
  const heights = await rows.evaluateAll((rows) =>
    rows.map((row) => {
      row.querySelector("label")!.insertAdjacentHTML("afterbegin", '<svg width="20" height="20"></svg>');
      return [row.clientHeight, row.querySelector("button")!.offsetHeight];
    }),
  );
  expect(heights.length).toBeGreaterThan(1);
  for (const [row, trigger] of heights) expect(row).toBe(trigger);
});

test("Field의 라벨·설명·오류는 공백 없는 긴 글을 줄바꿈한다", async ({ page }) => {
  await open(page, "textfield--with-field");
  const parts = page.locator(".dds-field__label, .dds-field__description, .dds-field__error-message");
  await expect(parts.first()).toBeVisible();
  const spill = await parts.evaluateAll((nodes) =>
    nodes.map((node) => {
      node.closest<HTMLElement>(".dds-field")!.style.width = "280px";
      node.textContent = "a".repeat(160);
      return node.scrollWidth - node.clientWidth;
    }),
  );
  expect(spill.length).toBeGreaterThan(2);
  expect(Math.max(...spill)).toBeLessThanOrEqual(0);
});
