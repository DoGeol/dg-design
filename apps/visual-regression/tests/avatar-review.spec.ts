import { expect, test, type Locator, type Page } from "@playwright/test";

/** Avatar의 글자 맞춤·배지 위치·lazy 로드·접근성 이름. jsdom이 재지 못하는 것만 둔다. */
async function open(page: Page, id: string) {
  await page.goto(`/iframe.html?id=${id}&viewMode=story`);
  await expect(page.locator(".dds-avatar").first()).toBeVisible();
}

const SIZES = ["xsmall", "small", "medium", "large", "xlarge"];

/** 줄 수와, 글자 상자가 원 밖으로 나간 가장 큰 거리. */
const text = (fallback: Locator) =>
  fallback.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const rect = range.getBoundingClientRect();
    const circle = el.getBoundingClientRect();
    return {
      fontSize: parseFloat(getComputedStyle(el).fontSize),
      lines: new Set([...range.getClientRects()].map((line) => Math.round(line.top))).size,
      overflow: Math.max(circle.left - rect.left, rect.right - circle.right),
    };
  });

/** 배지 중심이 원 중심에서 떨어진 거리(반지름 대비)와 x·y 차이. */
const badgeOffset = (avatar: Locator, inner: string) =>
  avatar.evaluate((el, selector) => {
    const center = (node: Element) => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return [x + width / 2, y + height / 2] as const;
    };
    const [cx, cy] = center(el);
    const [bx, by] = center(el.querySelector(selector)!);
    return {
      edge: Math.hypot(bx - cx, by - cy) - el.getBoundingClientRect().width / 2,
      skew: bx - cx - (by - cy),
    };
  }, inner);

test("이니셜은 한 줄이고 글자를 200%로 키워도 원 안에 남는다", async ({ page }) => {
  await open(page, "avatar--initials-demo");
  for (const zoomed of [false, true]) {
    if (zoomed) await page.addStyleTag({ content: "html { font-size: 32px }" });
    for (const initials of ["김", "김도", "DG", "홍길동"]) {
      for (const [index, size] of SIZES.entries()) {
        const name = `${initials} ${size} ${zoomed ? "200%" : "100%"}`;
        const fallback = page.getByTestId(`initials-${initials}`).locator(`.dds-avatar--size_${size} .dds-avatar__fallback`);
        const { fontSize, lines, overflow } = await text(fallback);
        expect(fontSize, name).toBeCloseTo([11, 11, 13, 16, 20][index]!, 1);
        expect(lines, name).toBe(1);
        // 안내한 길이(작은 두 크기는 한 글자, 그 위는 두 글자)까지는 잘리지 않는다.
        if (initials.length <= (index < 2 ? 1 : 2)) expect(overflow, name).toBeLessThanOrEqual(0);
      }
    }
  }
});

test("Badge 중심은 모든 크기에서 원의 45도 지점에 온다", async ({ page }) => {
  await open(page, "avatar--state-matrix");
  for (const size of SIZES) {
    const { edge, skew } = await badgeOffset(page.locator(`.dds-avatar--size_${size}`).first(), ".dds-avatar__badge");
    expect(Math.abs(edge), size).toBeLessThanOrEqual(1.5);
    expect(Math.abs(skew), size).toBeLessThanOrEqual(0.5);
  }
  // 소비자 CSS(레이어 밖)가 위치를 덮는다.
  await page.addStyleTag({ content: ".dds-avatar__badge { right: 0; bottom: 0; transform: none }" });
  const gap = await page.locator(".dds-avatar--size_xlarge").evaluate((el) => {
    const root = el.getBoundingClientRect();
    const badge = el.querySelector(".dds-avatar__badge")!.getBoundingClientRect();
    return [root.right - badge.right, root.bottom - badge.bottom];
  });
  for (const value of gap) expect(value).toBeCloseTo(1, 1);
});

test("NotificationBadge도 줄 높이에 밀리지 않고 같은 지점에 온다", async ({ page }) => {
  await open(page, "avatar--initials-demo");
  const avatars = page.getByTestId("notification").locator(".dds-avatar");
  await expect(avatars).toHaveCount(SIZES.length + 1);
  for (const avatar of await avatars.all()) {
    const { edge, skew } = await badgeOffset(avatar, ".dds-notification-badge");
    expect(Math.abs(edge)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(skew)).toBeLessThanOrEqual(0.5);
  }
  const badge = avatars.first().locator(".dds-avatar__badge");
  await badge.evaluate((el) => (el.hidden = true));
  await expect(badge).toBeHidden();
});

test("고정 폭 Badge에 직접 넣은 글자와 블록은 Badge 안에서 제자리를 지킨다", async ({ page }) => {
  await open(page, "avatar--initials-demo");
  const badges = page.getByTestId("custom-badge").locator(".dds-avatar__badge");
  await expect(badges).toHaveCount(2);
  const [number, block] = await badges.evaluateAll((els) =>
    els.map((el) => {
      const badge = el.getBoundingClientRect();
      const child = el.firstElementChild!.getBoundingClientRect();
      return { skew: child.x + child.width / 2 - badge.x - badge.width / 2, width: child.width };
    }),
  );
  expect(Math.abs(number!.skew)).toBeLessThanOrEqual(0.5);
  expect(block!.width).toBeCloseTo(18, 1);
});

test("loading=lazy 이미지는 응답 전에는 이니셜만 보이고 받은 뒤 바뀐다", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/avatar-lazy.svg", async (route) => {
    await held;
    await route.fulfill({
      contentType: "image/svg+xml",
      body: "<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64'><rect width='64' height='64'/></svg>",
    });
  });
  const requested = page.waitForRequest("**/avatar-lazy.svg");
  await open(page, "avatar--initials-demo");
  await requested;

  const avatar = page.getByTestId("lazy");
  await expect(avatar).toHaveAttribute("data-loading-state", "loading");
  await expect(avatar.locator(".dds-avatar__image")).toBeHidden();
  await expect(avatar.locator(".dds-avatar__fallback")).toBeVisible();
  await expect(avatar.getByRole("img")).toHaveCount(0);

  release();
  await expect(avatar.getByRole("img", { name: "지연 로드 프로필" })).toBeVisible();
  await expect(avatar.locator(".dds-avatar__fallback")).toBeHidden();
});

test("이름을 준 Root는 이미지가 로드된 뒤에도 그 이름으로 읽힌다", async ({ page }) => {
  await open(page, "avatar--functional-demo");
  await expect(page.locator(".dds-avatar")).toHaveAttribute("data-loading-state", "loaded");
  await expect(page.locator("#storybook-root")).toMatchAriaSnapshot(`- img "도겸의 프로필"`);
});
