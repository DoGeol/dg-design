import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../packages/react/dist");

/** 번들러처럼 import 순서대로 깊이 우선으로 돌며 CSS를 모은다. */
function collectCss(file: string, seen = new Set<string>()): string {
  if (seen.has(file)) return "";
  seen.add(file);
  const source = readFileSync(file, "utf8");
  if (file.endsWith(".css")) return source;
  return [...source.matchAll(/(?:from|import)\s*"(\.[^"]+)"/g)]
    .map((match) => collectCss(path.resolve(path.dirname(file), match[1] as string), seen))
    .join("\n");
}

for (const entry of ["property-field/PropertyField.js", "index.js"]) {
  test(`PropertyField: ${entry}만 import해도 행이 grid다`, async ({ page }) => {
    await page.setContent('<div class="dds-field dds-property-field"></div>');
    await page.addStyleTag({ content: collectCss(path.join(DIST, entry)) });
    await expect(page.locator(".dds-property-field")).toHaveCSS("display", "grid");
  });
}

test("TextField: 값이 있을 때만 생기는 suffix가 입력을 끊지 않는다", async ({ page }) => {
  await page.goto("/iframe.html?id=textfield--clearable-demo&viewMode=story");
  const input = page.getByRole("textbox", { name: "검색어" });
  const clear = page.getByRole("button", { name: "지우기" });

  await input.click();
  await page.keyboard.type("hello");
  await expect(input).toHaveValue("hello");
  await expect(input).toBeFocused();

  await clear.click();
  await expect(clear).toBeHidden();
  await expect(input).toHaveValue("");
});

test('MultiSelect search="trigger": 한글 조합 중 Enter는 항목을 고르지 않는다', async ({ page }) => {
  await page.goto("/iframe.html?id=multiselect--search-trigger-demo&viewMode=story");
  const input = page.locator("#storybook-root").getByRole("combobox");
  const chips = page.locator("#storybook-root .dds-chip");
  await input.click();

  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.imeSetComposition", { text: "새태그", selectionStart: 3, selectionEnd: 3 });
  const create = page.getByRole("option", { name: '"새태그" 만들기' });
  await expect(create).toHaveAttribute("data-active", "");
  await cdp.send("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 229 });
  // 만들기가 시작되면 이 항목이 곧바로 aria-disabled가 된다.
  await expect(create).not.toHaveAttribute("aria-disabled", "true");
  await cdp.send("Input.insertText", { text: "새태그" });
  await expect(input).toHaveValue("새태그");
  await expect(chips).toHaveCount(0);

  await page.keyboard.press("Enter");
  await expect(chips).toHaveCount(1);
  await expect(input).toHaveValue("");
});
