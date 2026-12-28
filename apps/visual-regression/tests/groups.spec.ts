import { expect, test, type Locator, type Page } from "@playwright/test";

/** Field.Set·Avatar.Group·ButtonGroup — 좌표·픽셀·누름 영역은 실제 브라우저에서만 확인된다. */
const open = async (page: Page, id: string, globals = "") => {
  await page.goto(`/iframe.html?id=${id}&viewMode=story&globals=${globals}`);
  await expect(page.locator("#storybook-root > *").first()).toBeVisible();
};
const css = (l: Locator, prop: string) => l.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);
const box = async (l: Locator) => (await l.boundingBox())!;

test.describe("Field.Set", () => {
  test("legend 아래 간격은 12, 설명이 이어지면 6이다", async ({ page }) => {
    await open(page, "field--set-demo");
    const gap = (name: string) =>
      page.getByRole("group", { name }).evaluate((el) => {
        const [legend, next] = el.children;
        return next!.getBoundingClientRect().top - legend!.getBoundingClientRect().bottom;
      });
    expect(await gap("이메일 알림")).toBeCloseTo(6, 1);
    expect(await gap("공개 설정")).toBeCloseTo(12, 1);
  });

  test("폭 200px에서 긴 legend와 입력이 넘치지 않는다", async ({ page }) => {
    await open(page, "field--set-demo");
    const narrow = page.getByTestId("narrow");
    const set = narrow.locator("fieldset");
    await expect(set).toBeVisible();
    expect((await box(set)).width).toBe(200);
    expect(await set.evaluate((el) => el.scrollWidth)).toBe(200);
    expect(await narrow.evaluate((el) => el.scrollWidth)).toBe(200);
  });

  test("disabled 묶음의 칩·segmented 배경·검색 트리거는 disabled prop을 직접 준 것과 같고, 풀면 돌아온다", async ({ page }) => {
    await open(page, "field--set-disabled-demo");
    const parts = [".dds-chip", ".dds-chip__remove", ".dds-radio-group__indicator", ".dds-multi-select__trigger--search"];
    const looks = (id: string) =>
      page.getByTestId(id).evaluate(
        (el, selectors) =>
          selectors.map((selector) => {
            const style = getComputedStyle(el.querySelector(selector)!);
            return [style.color, style.backgroundColor, style.boxShadow];
          }),
        parts,
      );
    const enabled = await looks("set");
    expect(enabled).toEqual(await looks("each"));

    const toggle = page.getByRole("button", { name: "잠금 토글" });
    await toggle.click();
    // 글자색이 150ms 전환되므로 부품마다 다 바뀌고 양쪽이 같아질 때까지 본다.
    await expect
      .poll(async () => {
        const [set, each] = [await looks("set"), await looks("each")];
        return {
          changed: set.every((look, index) => String(look) !== String(enabled[index])),
          same: String(set) === String(each),
        };
      })
      .toEqual({ changed: true, same: true });

    await toggle.click();
    await expect.poll(() => looks("set")).toEqual(enabled);
  });
});

test.describe("Avatar.Group", () => {
  const SIZES = { xsmall: 20, small: 24, medium: 36, large: 48, xlarge: 64 };

  test("다섯 크기에서 지름의 1/4씩 겹치고 Count 높이가 같다", async ({ page }) => {
    await open(page, "avatar--group-demo");
    for (const surface of ["page", "rtl"]) {
      for (const [size, diameter] of Object.entries(SIZES)) {
        const group = page.getByTestId(`group-${surface}`).getByRole("group", { name: `참여자 ${size}` }).first();
        await expect(group).toBeVisible();
        const boxes = await group.evaluate((el) =>
          [...el.children].map((child) => {
            const r = child.getBoundingClientRect();
            return { left: r.left, right: r.right, height: r.height };
          }),
        );
        expect(boxes).toHaveLength(4);
        for (const [index, next] of boxes.slice(1).entries()) {
          const prev = boxes[index]!;
          const overlap = surface === "rtl" ? next.right - prev.left : prev.right - next.left;
          expect(overlap, `${surface} ${size}`).toBeCloseTo(diameter / 4, 1);
          expect(next.height).toBe(diameter);
        }
      }
    }
  });

  test("두 원 사이 틈으로 놓인 면의 색이 비친다", async ({ page }) => {
    await open(page, "avatar--group-demo");
    for (const surface of ["page", "dark", "hover", "rtl"]) {
      const row = page.getByTestId(`group-${surface}`);
      const avatars = row.getByRole("group", { name: "참여자 xlarge" }).getByRole("img");
      const next = await box(avatars.nth(1));
      // 다음 원의 바깥 1px — 아래 원의 한가운데 높이다.
      const x = surface === "rtl" ? next.x + next.width : next.x - 1;
      const pixels = await page.screenshot({ clip: { x: Math.round(x), y: Math.round(next.y + next.height / 2), width: 1, height: 1 } });
      const color = await page.evaluate(async (base64) => {
        const image = new Image();
        image.src = `data:image/png;base64,${base64}`;
        await image.decode();
        const canvas = new OffscreenCanvas(1, 1).getContext("2d")!;
        canvas.drawImage(image, 0, 0);
        return [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3);
      }, pixels.toString("base64"));
      const [r, g, b] = (await css(row, "background-color")).match(/\d+/g)!.map(Number);
      expect(color, surface).toEqual([r, g, b]);
    }
  });

  test("묶음에 준 dir과 방향이 바뀐 구역에서도 다음 원 쪽이 파인다", async ({ page }) => {
    await open(page, "avatar--group-demo");
    for (const [id, rtl] of [["group-rtl", true], ["group-own-rtl", true], ["group-own-ltr", false], ["group-nested-ltr", false]] as const) {
      const at = await page
        .getByTestId(id)
        .getByRole("group", { name: "참여자 xlarge" })
        .evaluate((el) => {
          const [own, next] = [...el.children].map((child) => child.getBoundingClientRect());
          return {
            hole: Number(/at (-?[\d.]+)px/.exec(getComputedStyle(el.firstElementChild!).maskImage)?.[1]),
            next: next!.left + next!.width / 2 - own!.left,
          };
        });
      expect(at.next < 0, id).toBe(rtl);
      expect(at.hole, id).toBeCloseTo(at.next, 1);
    }
  });

  test("Count는 xsmall에서도 잘리지 않고 RTL에서 +가 왼쪽에 있다", async ({ page }) => {
    await open(page, "avatar--group-demo");
    for (const surface of ["page", "rtl"]) {
      for (const text of ["+12", "+128"]) {
        const count = page.getByTestId(`group-${surface}`).locator(".dds-avatar--count.dds-avatar--size_xsmall", { hasText: new RegExp(`^\\${text}$`) });
        await expect(count).toBeVisible();
        const at = await count.evaluate((el) => {
          const node = el.querySelector("bdi")!.firstChild!;
          const x = (from: number) => {
            const range = document.createRange();
            range.setStart(node, from);
            range.setEnd(node, from + 1);
            return range.getBoundingClientRect();
          };
          const own = el.getBoundingClientRect();
          const last = x(node.textContent!.length - 1);
          return { plus: x(0).left, last: last.left, inside: x(0).left >= own.left + 1 && last.right <= own.right - 1 };
        });
        expect(at.inside).toBe(true);
        expect(at.plus).toBeLessThan(at.last);
      }
    }
  });

  test("Count가 없으면 마지막 아바타는 파이지 않는다", async ({ page }) => {
    await open(page, "avatar--group-demo");
    const avatars = page.getByTestId("group-no-count").getByRole("img");
    await expect(avatars).toHaveCount(2);
    expect(await css(avatars.first(), "mask-image")).toContain("radial-gradient");
    expect(await css(avatars.last(), "mask-image")).toBe("none");
  });
});

test.describe("ButtonGroup", () => {
  const pair = (page: Page, name: string) => page.getByRole("group", { name, exact: true }).getByRole("button");
  const seam = async (page: Page, name: string) => {
    const buttons = pair(page, name);
    await expect(buttons.first()).toBeVisible();
    const [a, b] = [await box(buttons.first()), await box(buttons.last())];
    return b.x - (a.x + a.width);
  };

  test("이음매: solid·weak 1px 틈, outline은 겹침(뒤가 비활성이면 틈), ghost는 선", async ({ page }) => {
    await open(page, "button--group-demo");
    expect(await seam(page, "brand solid")).toBeCloseTo(1, 1);
    expect(await seam(page, "neutral weak")).toBeCloseTo(1, 1);
    expect(await seam(page, "neutral outline")).toBeCloseTo(-1, 1);
    expect(await seam(page, "앞만 비활성")).toBeCloseTo(-1, 1);
    expect(await seam(page, "뒤만 비활성")).toBeCloseTo(1, 1);
    expect(await css(pair(page, "brand ghost").last(), "border-inline-start-width")).toBe("1px");
  });

  test("맞닿는 모서리만 0이고 바깥은 단독 버튼과 같다", async ({ page }) => {
    await open(page, "button--group-demo");
    const radii = (l: Locator) =>
      l.evaluate((el) => {
        const s = getComputedStyle(el);
        return [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius];
      });
    expect(await radii(pair(page, "medium").first())).toEqual(["10px", "0px", "0px", "10px"]);
    expect(await radii(pair(page, "medium").last())).toEqual(["0px", "10px", "10px", "0px"]);
    expect(await radii(pair(page, "rtl").first())).toEqual(["0px", "10px", "10px", "0px"]);
    expect(await radii(pair(page, "rtl").last())).toEqual(["10px", "0px", "0px", "10px"]);
    expect(await radii(pair(page, "세 개").nth(1))).toEqual(["0px", "0px", "0px", "0px"]);
  });

  test("높이는 단독과 같고, 라벨이 줄바꿈하면 두 버튼이 함께 자라며 부모를 넘지 않는다", async ({ page }) => {
    await open(page, "button--group-demo");
    for (const [name, height] of [["xsmall", 28], ["small", 32], ["medium", 40], ["large", 48], ["늘리는 부모", 40]] as const) {
      for (const button of [pair(page, name).first(), pair(page, name).last()]) expect((await box(button)).height, name).toBe(height);
    }
    const [label, icon] = [await box(pair(page, "좁은 폭").first()), await box(pair(page, "좁은 폭").last())];
    expect(label.height).toBeGreaterThan(40);
    expect(icon).toMatchObject({ y: label.y, height: label.height, width: 40 });
    expect(await page.getByTestId("narrow").evaluate((el) => el.scrollWidth)).toBe(160);
  });

  test("좁은 폭에서 asChild 라벨이 버튼 밖으로 나가 ▾에 가려지지 않는다", async ({ page }) => {
    await open(page, "button--group-demo");
    const group = page.getByRole("group", { name: "좁은 폭 링크" });
    await expect(group).toBeVisible();
    const at = await group.evaluate((el) => {
      const [link, icon] = [el.firstElementChild!, el.lastElementChild!].map((child) => child.getBoundingClientRect());
      const range = document.createRange();
      range.selectNodeContents(el.firstElementChild!);
      const text = range.getBoundingClientRect();
      return { start: text.left - link!.left, end: link!.right - text.right, seam: icon!.left - link!.right };
    });
    // medium의 좌우 여백 16이 그대로 남는다.
    expect(at.start).toBeCloseTo(16, 1);
    expect(at.end).toBeCloseTo(16, 1);
    expect(at.seam).toBeCloseTo(1, 1);
  });

  test("포커스된 버튼이 이웃 위에 오고, 누르는 동안 줄어들지 않는다", async ({ page }) => {
    await open(page, "button--group-demo");
    const first = pair(page, "brand solid").first();
    await first.focus();
    // 키보드로 옮겨야 :focus-visible이 확실히 걸린다.
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(first).toBeFocused();
    expect(await css(first, "z-index")).toBe("1");

    await first.hover();
    await page.mouse.down();
    expect(await first.evaluate((el) => el.matches(":active"))).toBe(true);
    expect(await css(first, "scale")).toBe("none");
    await page.mouse.up();
  });

  test("모바일: 이음매 양쪽 1px 안은 보이는 버튼이 눌리고 xsmall 아이콘 버튼의 조작 폭은 44다", async ({ page }) => {
    await open(page, "button--group-demo", "density:mobile");
    for (const name of ["xsmall", "rtl xsmall"]) {
      const buttons = pair(page, name);
      await expect(buttons.last()).toBeVisible();
      const hits = await buttons.last().evaluate((icon) => {
        const label = icon.previousElementSibling!;
        const [a, b] = [label.getBoundingClientRect(), icon.getBoundingClientRect()];
        const y = b.top + b.height / 2;
        const at = (x: number) => document.elementFromPoint(x, y)?.closest("button");
        const rtl = b.left < a.left;
        const far = (d: number) => (rtl ? b.right - d : b.left + d);
        return {
          label: at(rtl ? a.left + 1 : a.right - 1) === label,
          icon: at(rtl ? b.right - 1 : b.left + 1) === icon,
          within44: at(far(43)) === icon,
          beyond44: at(far(45)) === icon,
        };
      });
      expect(hits, name).toEqual({ label: true, icon: true, within44: true, beyond44: false });
    }
  });

  test("묶음 안의 메뉴 버튼은 폼을 제출하지 않는다", async ({ page }) => {
    await open(page, "button--group-demo");
    await page.getByRole("button", { name: "다른 발행 방법" }).click();
    await page.getByRole("menuitem", { name: "예약 발행" }).click();
    await expect(page.getByRole("status").first()).toHaveText("제출 0 예약 발행");
    await pair(page, "발행").first().click();
    await expect(page.getByRole("status").first()).toHaveText("제출 1 예약 발행");
  });
});
