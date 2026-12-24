import { expect, test, type Page } from "@playwright/test";

/** NumberField의 누르는 순서·레이아웃 — jsdom에는 :active와 레이아웃이 없어 여기서 잰다. */
async function open(page: Page) {
  await page.goto("/iframe.html?id=numberfield--form-demo&viewMode=story");
  const input = page.getByRole("textbox", { name: /할인 금액/ });
  await expect(input).toHaveValue("1,234");
  return input;
}

test("치는 도중에는 쉼표를 넣지 않고 커서도 그대로다", async ({ page }) => {
  const input = await open(page);
  await input.click();
  await expect(input).toHaveValue("1,234");
  await input.evaluate((el: HTMLInputElement) => el.setSelectionRange(1, 1));
  await page.keyboard.type("00");
  await expect(input).toHaveValue("100,234");
  expect(await input.evaluate((el: HTMLInputElement) => el.selectionStart)).toBe(3);
  await page.keyboard.type("9");
  await expect(input).toHaveValue("1009,234");
});

test("친 뒤 바로 저장을 눌러도 고친 값이 쉼표 없이 제출된다", async ({ page }) => {
  const input = await open(page);
  await input.fill("500000");
  await page.getByRole("button", { name: "저장" }).click();
  await expect(input).toHaveValue("50,000");
  await expect(page.getByText("저장한 값 50000", { exact: true })).toBeVisible();
  await expect(page.locator(".dds-number-field__sr-only")).toHaveText("고친 값 50,000");
});

test("읽을 수 없는 글자를 두고 바로 아래 버튼을 눌러도 클릭이 되고, 저장은 막힌다", async ({ page }) => {
  const input = await open(page);
  const error = page.getByText("숫자로 입력하세요.");
  await input.fill("3만");
  await page.getByRole("button", { name: "계산 0" }).hover();
  await page.mouse.down();
  await expect(input).not.toBeFocused();
  await expect(error).toBeHidden();
  await page.mouse.up();
  await expect(page.getByRole("button", { name: "계산 1" })).toBeVisible();
  await expect(error).toBeVisible();
  await expect(input).toHaveValue("3만");
  // Field.ErrorMessage와 같은 자리(설명 아래)에 보여야 두 오류가 바뀔 때 설명이 움직이지 않는다.
  const below = await error.evaluate((el) => {
    const description = Object.assign(document.createElement("p"), {
      className: "dds-field__description",
      textContent: "설명",
    });
    el.closest(".dds-field")!.append(description);
    const gap = el.getBoundingClientRect().top - description.getBoundingClientRect().bottom;
    description.remove();
    return gap;
  });
  expect(below).toBeGreaterThan(0);

  await page.getByRole("button", { name: "저장" }).click();
  await expect(input).toBeFocused();
  await expect(page.getByText("저장 전")).toBeVisible();
});

test("pointerdown을 막는 영역을 눌러 떠나도 손을 뗀 뒤 오류가 보인다", async ({ page }) => {
  const input = await open(page);
  await input.fill("3만");
  await page.getByTestId("canvas").click();
  await expect(input).not.toBeFocused();
  await expect(page.getByText("숫자로 입력하세요.")).toBeVisible();
});

test("끌기를 시작하며 떠나면 놓은 뒤 오류가 보인다", async ({ page }) => {
  const input = await open(page);
  await input.fill("3만");
  const card = page.getByText("저장 전", { exact: true });
  await card.evaluate((el: HTMLElement) => {
    el.draggable = true;
    el.addEventListener("dragstart", () => (el.dataset.dragged = ""));
  });
  await card.hover();
  await page.mouse.down();
  await page.getByTestId("canvas").hover();
  // 끌기가 시작되지 않으면 pointerup으로도 통과한다.
  await expect(card).toHaveAttribute("data-dragged", "");
  await expect(page.getByText("숫자로 입력하세요.")).toBeHidden();
  await page.mouse.up();
  await expect(page.getByText("숫자로 입력하세요.")).toBeVisible();
});

test.describe("터치", () => {
  test.use({ hasTouch: true });
  for (const target of ["canvas", "button"] as const) {
    test(`${target}를 눌러 떠나면 오류가 보인다`, async ({ page }) => {
      const input = await open(page);
      await input.fill("3만");
      await (target === "canvas" ? page.getByTestId("canvas") : page.getByRole("button", { name: "계산 0" })).tap();
      await expect(input).not.toBeFocused();
      await expect(page.getByText("숫자로 입력하세요.")).toBeVisible();
      if (target === "button") await expect(page.getByRole("button", { name: "계산 1" })).toBeVisible();
    });
  }
});

test("스크롤 영역 안에 두어도 안내용 요소가 페이지 높이를 늘리지 않는다", async ({ page }) => {
  const input = await open(page);
  const overflow = await input.evaluate((el) => {
    const form = el.closest("form")!;
    form.style.height = "200px";
    form.style.overflow = "auto";
    (form.firstElementChild as HTMLElement).style.marginTop = "3000px";
    return document.documentElement.scrollHeight - document.documentElement.clientHeight;
  });
  expect(overflow).toBeLessThanOrEqual(0);
});
