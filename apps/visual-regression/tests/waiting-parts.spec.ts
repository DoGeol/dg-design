import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page, id: string, width = 1100) => {
  await page.setViewportSize({ width, height: 800 });
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await page.locator("#storybook-root > *").first().waitFor();
};
const css = (page: Page, selector: string, name: string) => page.locator(selector).first().evaluate((el, key) => getComputedStyle(el).getPropertyValue(key), name);

test.describe("Tabs 건수와 lazy", () => {
  test("숫자가 늘고, 사라지고, 다시 생겨도 옆 탭과 밑줄이 움직이지 않는다", async ({ page }) => {
    await open(page, "tabs--lazy-demo");
    const tab = page.getByRole("tab", { name: /읽지 않음/ });
    await tab.click();
    const line = page.locator(".dds-tabs__indicator");
    const gap = async () => Math.abs((await tab.boundingBox())!.width - (await line.boundingBox())!.width);
    await expect.poll(gap).toBeLessThan(1);
    const places = async () => [(await page.getByRole("tab", { name: "나에게" }).boundingBox())!.x, (await line.boundingBox())!.width];
    const before = await places();
    const more = page.getByRole("button", { name: "한 건 더" });
    for (let count = 3; count < 12; count += 1) await more.click();
    await expect(page.getByRole("tab", { name: "읽지 않음 12" })).toBeVisible();
    expect(await places()).toEqual(before);
    await page.getByRole("button", { name: "모두 읽음" }).click();
    await expect(page.getByRole("tab", { name: "읽지 않음", exact: true })).toBeVisible();
    expect(await places()).toEqual(before);
  });

  test("0부터 99+까지 폭이 같다", async ({ page }) => {
    await open(page, "tabs--count-state-matrix");
    for (const name of ["badge medium", "badge small", "text medium", "text small"]) {
      const widths = await page.getByRole("tablist", { name }).first().locator(".dds-tabs__count").evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().width * 10) / 10));
      expect(widths, name).toHaveLength(4);
      expect(new Set(widths).size, `${name} ${widths}`).toBe(1);
    }
  });

  test("열기 전에는 내용이 없고, 한 번 연 것은 남는다", async ({ page }) => {
    await open(page, "tabs--lazy-demo");
    await expect(page.getByText(/^나에게:/)).toHaveCount(0);
    await page.getByRole("tab", { name: "나에게" }).click();
    const text = await page.getByText(/^나에게:/).textContent();
    await page.getByRole("tab", { name: "전체" }).click();
    await expect(page.getByText(/^나에게:/)).toBeHidden();
    await page.getByRole("tab", { name: "나에게" }).click();
    await expect(page.getByText(/^나에게:/)).toHaveText(text!);
  });
});

test.describe("TextArea 안의 버튼", () => {
  test("입력에 포커스가 가면 바깥 상자가 테두리를 맡고, 버튼의 포커스는 버튼이 맡는다", async ({ page, browserName }) => {
    await open(page, "textarea--composer");
    const box = ".dds-text-area__box";
    const border = await css(page, box, "border-top-color");
    await page.getByRole("textbox").click();
    await expect.poll(() => css(page, box, "border-top-color")).not.toBe(border);
    await expect.poll(() => css(page, box, "box-shadow")).toContain("inset");
    expect(await css(page, ".dds-text-area__input", "outline-style")).toBe("none");
    await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
    await expect(page.getByRole("button", { name: "파일 붙이기" })).toBeFocused();
    await expect.poll(() => css(page, box, "border-top-color")).toBe(border);
  });

  test("한 줄에서 다섯 줄까지 늘고 그 뒤는 안에서 스크롤된다", async ({ page }) => {
    await open(page, "textarea--composer");
    const input = page.getByRole("textbox");
    const height = async () => (await input.boundingBox())!.height;
    const one = await height();
    await input.fill("가\n나\n다");
    await expect.poll(height).toBeGreaterThan(one + 20);
    await input.fill("가\n나\n다\n라\n마");
    const five = await height();
    await input.fill(Array(20).fill("줄").join("\n"));
    expect(await height()).toBeCloseTo(five, 0);
    expect(await input.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    await expect(page.getByRole("button", { name: "보내기" })).toBeVisible();
  });

  test("버튼 줄의 빈 곳을 누르면 입력으로 간다", async ({ page }) => {
    await open(page, "textarea--composer");
    const row = (await page.locator(".dds-text-area__actions").boundingBox())!;
    await page.mouse.click(row.x + row.width / 2, row.y + row.height / 2);
    await expect(page.getByRole("textbox")).toBeFocused();
  });
});

test.describe("Image", () => {
  const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><path fill="red" d="M0 0h400v300H0z"/></svg>';

  test("자리를 먼저 잡고, 받는 동안 스켈레톤을 보이고, 다 받으면 옅게 나타난다", async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((done) => (release = done));
    await page.route("**/slow.svg", async (route) => {
      await held;
      await route.fulfill({ contentType: "image/svg+xml", body: SVG });
    });
    await open(page, "image--loading");
    await page.getByRole("button", { name: "느린 그림" }).click();
    const image = page.getByTestId("frame").locator(".dds-image");
    await expect(image).toHaveAttribute("data-state", "loading");
    const size = await image.boundingBox();
    expect(size!.height).toBeCloseTo((size!.width * 3) / 4, 0);
    await expect(image.locator(".dds-skeleton")).toBeVisible();
    await page.evaluate(() => {
      const img = document.querySelector("[data-testid=frame] img")!;
      img.addEventListener("transitionstart", (event) => ((window as { faded?: string }).faded = (event as TransitionEvent).propertyName));
    });
    release();
    await expect(image).toHaveAttribute("data-state", "loaded");
    await expect.poll(() => page.evaluate(() => (window as { faded?: string }).faded)).toBe("opacity");
    await expect.poll(() => css(page, "[data-testid=frame] img", "opacity")).toBe("1");
    expect(await image.boundingBox()).toEqual(size);
    await expect(image.locator(".dds-skeleton")).toHaveCount(0);
    // 비율을 모르면 다 받은 뒤 그림의 비율을 따른다.
    const natural = (await page.getByTestId("natural").locator(".dds-image").boundingBox())!;
    expect(natural.height).toBeCloseTo((natural.width * 3) / 4, 0);
  });

  test("깨진 그림은 이름을 한 번만 읽히고, 다른 주소로 바꾸면 다시 보인다", async ({ page }) => {
    await open(page, "image--loading");
    await page.getByRole("button", { name: "깨진 그림" }).click();
    const frame = page.getByTestId("frame");
    await expect(frame.locator(".dds-image")).toHaveAttribute("data-state", "error");
    await expect(frame.getByRole("img", { name: "산과 호수" })).toHaveCount(1);
    await expect(frame.getByText("산과 호수")).toBeVisible();
    await page.getByRole("button", { name: "바로 오는 그림" }).click();
    await expect(frame.locator(".dds-image")).toHaveAttribute("data-state", "loaded");
    await expect(frame.getByRole("img", { name: "산과 호수" })).toHaveCount(1);
  });
});

test.describe("AppShell 이동 중 표시", () => {
  test("0.1초를 기다렸다가 나타나고, 건수·아이콘·글자를 밀지 않는다", async ({ page }) => {
    await open(page, "appshell--pending-state-matrix");
    expect(await css(page, ".dds-app-shell__nav-pending", "animation-delay")).toBe("0.1s");
    const list = page.getByRole("navigation", { name: "목록 메뉴" }).getByRole("link");
    const heights = await list.evaluateAll((links) => links.map((link) => link.getBoundingClientRect().height));
    expect(new Set(heights).size).toBe(1);
    // 셋째 줄은 도는 중이고 넷째 줄은 아니다.
    const badges = await list.locator(".dds-badge").evaluateAll((all) => all.map((el) => el.getBoundingClientRect().x));
    expect(badges).toHaveLength(2);
    expect(badges[0]).toBe(badges[1]);
    const icons = page.getByRole("navigation", { name: "아이콘 메뉴" }).getByRole("link");
    const tops = await icons.evaluateAll((links) => links.map((link) => link.querySelector("svg")!.getBoundingClientRect().top - link.getBoundingClientRect().top));
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(0.5);
  });
});
