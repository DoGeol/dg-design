import { expect, test } from "@playwright/test";

/** xsmall은 보이는 크기 28 그대로, 모바일 밀도에서만 조작 영역이 44로 넓어진다. */
test("Button xsmall: 높이 28, 모바일만 조작 영역 44", async ({ page }) => {
  await page.goto("/iframe.html?id=button--xsmall-touch-demo&viewMode=story");
  for (const density of ["desktop", "mobile"]) {
    const button = page.getByRole("button", { name: `추가 ${density}` });
    expect(await button.evaluate((el) => (el as HTMLElement).offsetHeight)).toBe(28);
    // 중심에서 위아래 21px 지점을 눌렀을 때 버튼이 잡히면 44 영역이 있다(의사요소는 소유 요소로 잡힌다).
    const hits = await button.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return [-21, 21].map((dy) => {
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2 + dy);
        return hit !== null && el.contains(hit);
      });
    });
    expect(hits).toEqual(density === "mobile" ? [true, true] : [false, false]);
  }
});

/** 앱이 영역 하나에서 토큰만 바꿔 납작한 버튼을 쓴다(docs/customization.md "납작한 버튼"). */
test("Button: 토큰으로 광택·그림자·뜨기를 끄면 색 면과 테두리만 남는다", async ({ page }) => {
  // 뜨기는 움직임이라 이 저장소의 기본 설정(reduce)에서는 꺼져 있다.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/iframe.html?id=button--all-combinations&viewMode=story");
  const button = (variant: string) => page.locator(`.dds-button--variant_${variant}.dds-button--intent_neutral:enabled`).first();
  const lifted = button("solid");
  await lifted.hover();
  await expect(lifted).toHaveCSS("translate", "0px -1px");

  await page.addStyleTag({
    content: `#storybook-root {
      --dds-shadow-raised: 0 0 transparent; --dds-shadow-raised-hover: 0 0 transparent;
      --dds-shadow-edge-solid: 0 0 transparent; --dds-shadow-edge-weak: 0 0 transparent; --dds-shadow-edge-outline: 0 0 transparent;
      --dds-gradient-solid: none; --dds-gradient-outline: none; --dds-space-hover-lift: 0px;
    }`,
  });
  for (const variant of ["solid", "weak", "outline"]) {
    const target = button(variant);
    await target.hover();
    const { image, lift, shadows } = await target.evaluate((el) => {
      const s = getComputedStyle(el);
      // 투명한 겹은 보이지 않는다.
      const shadows = s.boxShadow.split(/,(?![^(]*\))/).map((part) => part.trim()).filter((part) => !part.startsWith("rgba(0, 0, 0, 0)"));
      return { image: s.backgroundImage, lift: s.translate, shadows };
    });
    expect({ image, lift: /^(none|0px)( 0px)?$/.test(lift) }, variant).toEqual({ image: "none", lift: true });
    // 안쪽 그림자로 그린 outline 테두리는 남아야 한다.
    expect(shadows.map((part) => part.replace(/^rgb.*?\) /, "")), variant).toEqual(variant === "outline" ? ["0px 0px 0px 1px inset"] : []);
  }
});
