import { expect, type Locator, type Page, test } from "@playwright/test";

import { SLOW_MOTION } from "./motion-helpers";

/** docs/decisions/2026-12-29-part-motion.md의 일곱 가지. */
const open = async (page: Page, id: string, options: { slow?: boolean; reduce?: boolean } = {}) => {
  await page.emulateMedia({ reducedMotion: options.reduce ? "reduce" : "no-preference" });
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  if (options.slow) await page.addStyleTag({ content: SLOW_MOTION });
};
/** 지금 돌고 있는 움직임이 바꾸는 속성들. */
const moving = (target: Locator) =>
  target.evaluate((el) => [...new Set(el.getAnimations().flatMap((a) => (a.effect as KeyframeEffect).getKeyframes().flatMap((frame) => Object.keys(frame))))].filter((key) => ["opacity", "translate", "scale", "transform"].includes(key)).sort());
const style = (target: Locator, name: string) => target.evaluate((el, key) => getComputedStyle(el).getPropertyValue(key), name);

test("오류 문구는 옅게 내려오고, 움직임 줄이기에서는 옅어지기만 한다", async ({ page }) => {
  for (const reduce of [false, true]) {
    await open(page, "field--set-demo", { slow: true, reduce });
    await page.getByRole("button", { name: "그룹 오류 토글" }).click();
    expect(await moving(page.locator(".dds-field__error-message"))).toEqual(reduce ? ["opacity"] : ["opacity", "translate"]);
  }
});

test("이웃한 툴팁으로 옮기면 하나만 보이고, 새 툴팁은 제자리에 바로 선다", async ({ page }) => {
  await open(page, "tooltip--functional-demo");
  const button = (name: string) => page.getByRole("button", { name });
  await button("그룹 A").hover();
  await expect(page.getByRole("tooltip")).toBeVisible();
  // 처음 하나는 튀어나온다. 다 선 뒤부터 본다.
  await page.getByRole("tooltip").evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  // 화면에 그려진 툴팁의 수와 자리를 프레임마다 남긴다.
  await page.evaluate(() => {
    const seen: { left: number; opacity: string }[][] = ((window as unknown as { seen: unknown }).seen = []);
    const step = () => {
      const drawn = [...document.querySelectorAll('[role="tooltip"]')].filter((el) => getComputedStyle(el).visibility !== "hidden");
      seen.push(drawn.map((el) => ({ left: Math.round(el.getBoundingClientRect().left), opacity: getComputedStyle(el).opacity })));
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  await button("그룹 B").hover();
  await expect(page.getByText("A가 열려 있던 직후라면")).toBeVisible();
  await page.waitForTimeout(400);
  const seen = await page.evaluate(() => (window as unknown as { seen: { left: number; opacity: string }[][] }).seen);
  const [a, b] = [seen[0]![0]!.left, seen.at(-1)![0]!.left];
  expect(a).not.toBe(b);
  // 그 사이 다른 자리(배치 전의 왼쪽 위)나 반쯤 옅은 모습, 두 개가 겹친 모습이 없어야 한다.
  for (const frame of seen) for (const tip of frame) expect([a, b]).toContain(tip.left);
  expect(Math.max(...seen.map((frame) => frame.length))).toBe(1);
  expect(seen.flat().every((tip) => tip.opacity === "1")).toBe(true);

  await page.mouse.move(2, 2);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
});

test("토스트의 아이콘은 바뀌는 동안에도 스피너가 돌고, 앞의 것은 끝나면 사라진다", async ({ page }) => {
  await open(page, "toast--update-demo");
  await page.getByRole("button", { name: "올리기" }).click();
  await page.addStyleTag({ content: SLOW_MOTION });
  await page.getByRole("button", { name: "완료로 갱신" }).click();
  const icon = page.locator(".dds-toast__icon");
  expect(await moving(icon.locator("[data-entering]"))).toEqual(["opacity", "scale"]);
  const spinner = icon.locator("[data-leaving] .dds-spinner");
  expect(await style(spinner, "animation-name")).toBe("dds-spinner-spin");
  await expect(icon.locator("[data-leaving]")).toHaveCount(0);
  await expect(icon.locator("svg")).toHaveCount(1);
});

test("복사 버튼의 아이콘은 커지며 체크로 바뀐다", async ({ page, browserName, context }) => {
  if (browserName === "chromium") await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page, "codeblock--state-matrix", { slow: true });
  const button = page.locator(".dds-copy-button").first();
  const width = await button.locator(".dds-copy-button__icon").evaluate((el) => el.getBoundingClientRect().width);
  await button.click();
  await expect(button).toHaveAttribute("data-status", /copied|error/);
  expect(await moving(button.locator("[data-entering]"))).toEqual(["opacity", "scale"]);
  expect(await button.locator(".dds-copy-button__icon").evaluate((el) => el.getBoundingClientRect().width)).toBe(width);
});

test("끝을 모르는 막대는 늘었다 줄며 지나가고, 둥근 끝이 찌그러지지 않는다", async ({ page }) => {
  await open(page, "progress--state-matrix");
  const spans = await page.locator(".dds-progress[data-indeterminate] .dds-progress__indicator").first().evaluate((outer) => {
    const track = outer.parentElement!.getBoundingClientRect();
    const all = outer.getAnimations({ subtree: true });
    all.forEach((a) => a.pause());
    return [0, 0.2, 0.45, 0.7, 0.999].map((at) => {
      all.forEach((a) => { a.currentTime = at * (a.effect!.getComputedTiming().duration as number); });
      const left = new DOMMatrix(getComputedStyle(outer).transform);
      const right = new DOMMatrix(getComputedStyle(outer, "::before").transform);
      const [start, end] = [left.m41 / track.width, (left.m41 + right.m41) / track.width + 1];
      return { start: Math.round(start * 100), end: Math.round(end * 100), stretched: left.a !== 1 || right.a !== 1 };
    });
  });
  expect(spans[0]).toEqual({ start: 0, end: 0, stretched: false });
  expect(spans[2]).toEqual({ start: 18, end: 73, stretched: false });
  expect(spans[4]!.start).toBeGreaterThanOrEqual(99);
  for (const [i, span] of spans.entries()) if (i) expect(span.end).toBeGreaterThanOrEqual(spans[i - 1]!.end);
});

test("눌리는 카드는 줄고 슬라이더 손잡이는 커진다. 움직임 줄이기에서는 그대로다", async ({ page }) => {
  for (const reduce of [false, true]) {
    await open(page, "card--link-demo", { reduce });
    const card = page.locator("a.dds-card");
    await card.hover();
    await page.mouse.down();
    await expect.poll(() => style(card, "scale")).toBe(reduce ? "none" : "0.99");
    await page.mouse.up();

    await open(page, "slider--playground", { reduce });
    const slider = page.locator(".dds-slider");
    await slider.hover();
    await page.mouse.down();
    // 브라우저가 그리는 손잡이는 계산된 값을 읽을 수 없어 규칙이 걸리는지만 본다.
    const rules = await slider.evaluate((el) => {
      const found: string[] = [];
      const walk = (list: CSSRuleList, on: boolean) => { for (const rule of list) {
        if (rule instanceof CSSMediaRule) walk(rule.cssRules, on && matchMedia(rule.conditionText).matches);
        else if (rule instanceof CSSStyleRule) { if (on && rule.style.scale === "1.15" && el.matches(rule.selectorText.replace(/::.*$/, ""))) found.push(rule.selectorText); }
        else if ("cssRules" in rule) walk(rule.cssRules as CSSRuleList, on);
      } };
      for (const sheet of document.styleSheets) walk(sheet.cssRules, true);
      return found.length;
    });
    await page.mouse.up();
    expect(rules > 0).toBe(!reduce);
  }
});

test("목차의 표시선은 하나가 옮겨 다니고 활성 항목 위에 선다", async ({ page }) => {
  await open(page, "tableofcontents--follow-demo");
  const line = page.locator(".dds-table-of-contents__indicator");
  const offset = () => page.evaluate(() => {
    const [mark, link] = [".dds-table-of-contents__indicator", '[aria-current="location"]'].map((q) => document.querySelector(q)!.getBoundingClientRect());
    return Math.round(Math.abs(mark!.top - link!.top) + Math.abs(mark!.left - link!.left) + Math.abs(mark!.height - link!.height));
  });
  await expect(page.locator('[aria-current="location"]')).toHaveText("제목 1");
  await expect.poll(offset).toBe(0);
  expect(await page.locator('[aria-current="location"]').evaluate((el) => getComputedStyle(el, "::before").content)).toBe("none");
  await page.addStyleTag({ content: SLOW_MOTION });
  await page.evaluate(() => document.getElementById("follow-3")!.scrollIntoView());
  await expect(page.locator('[aria-current="location"]')).toHaveText("제목 3");
  expect(await moving(line)).toEqual(["transform"]);
  await line.evaluate((el) => el.getAnimations().forEach((a) => a.finish()));
  await expect.poll(offset).toBe(0);
});

test("알림 수는 늘 때 튀어나오고, 앱이 잡은 자리는 그대로다", async ({ page }) => {
  await open(page, "notificationbadge--count-demo", { slow: true });
  const badge = page.locator(".dds-notification-badge");
  await page.getByRole("button", { name: "알림 오기" }).click();
  expect(await moving(badge)).toEqual(["opacity", "scale"]);
  expect(await style(badge, "transform")).not.toBe("none");
  await page.getByRole("button", { name: "모두 읽기" }).click();
  await expect(badge).toHaveCount(0);
});
