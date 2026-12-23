import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Locator, type Page } from "@playwright/test";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FILE = fileURLToPath(import.meta.url);

const image = (name: string) => ({ name, mimeType: "image/png", buffer: Buffer.from("x") });
const names = (input: Locator) =>
  input.evaluate((el: HTMLInputElement) => Array.from(el.files ?? [], (file) => file.name));

async function open(page: Page, story: string) {
  await page.goto(`/iframe.html?id=${story}&viewMode=story`);
  await expect(page.locator("#storybook-root > *").first()).toBeVisible();
}

/** 실제 끌어놓기. 합성 이벤트와 달리 dragover를 막지 않으면 drop이 오지 않는다. */
async function dragFile(page: Page, target: Locator, file: string) {
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  for (const type of ["dragEnter", "dragOver", "drop"] as const) {
    await cdp.send("Input.dispatchDragEvent", {
      type,
      x: box.x + box.width / 2,
      y: box.y + box.height / 2,
      data: { items: [], files: [file], dragOperationsMask: 1 },
    });
  }
}

test("FileInput: 거부된 파일은 input에 실리지 않고, 전부 거부되면 앞선 선택이 화면과 input에 남는다", async ({ page }) => {
  await open(page, "fileinput--functional-demo");
  const [cover, dropzone] = await page.locator(".dds-file-input").all();

  const many = dropzone!.locator('input[type="file"]');
  await many.setInputFiles(["1.png", "2.png", "3.png", "4.png"].map(image));
  await expect.poll(() => names(many)).toEqual(["1.png", "2.png", "3.png"]);

  const single = cover!.locator('input[type="file"]');
  await single.setInputFiles(image("a.png"));
  await expect(cover!.getByText("a.png")).toBeVisible();
  await single.setInputFiles({ name: "a.txt", mimeType: "text/plain", buffer: Buffer.from("x") });
  await expect(page.getByText("PNG·JPEG만 지원합니다.")).toBeVisible();
  await expect(cover!.getByText("a.png")).toBeVisible();
  expect(await names(single)).toEqual(["a.png"]);
});

test("FileInput: 폴더를 끌어 놓으면 받지 않고, 파일은 받는다", async ({ page }) => {
  await open(page, "fileinput--functional-demo");
  const root = page.locator(".dds-file-input").nth(1);
  const dropzone = root.locator(".dds-file-input__dropzone");

  await dragFile(page, dropzone, FILE);
  await expect(root.getByText(path.basename(FILE))).toBeVisible();
  await dragFile(page, dropzone, HERE);
  await expect(dropzone).not.toHaveAttribute("data-dragging");
  // 전부 거부되면 앞선 선택이 남는다 — 폴더 이름은 어디에도 나오지 않는다.
  await expect(root.getByRole("listitem")).toHaveText([path.basename(FILE)]);
  expect(await names(root.locator('input[type="file"]'))).toEqual([path.basename(FILE)]);
});

test("FileInput: 필수면 제출을 막고 드롭 영역에 초점을 표시하며, reset하면 화면도 비운다", async ({ page }) => {
  await open(page, "fileinput--form-demo");
  const input = page.locator('input[type="file"]');
  const dropzone = page.locator(".dds-file-input__dropzone");

  await page.getByRole("button", { name: "제출" }).focus();
  await page.keyboard.press("Enter");
  await expect(input).toBeFocused();
  await expect(dropzone).toHaveCSS("outline-style", "solid");

  await input.setInputFiles(image("a.png"));
  await expect(page.getByText("a.png")).toBeVisible();
  await page.getByRole("button", { name: "초기화" }).click();
  await expect(page.getByText("a.png")).toHaveCount(0);
  expect(await names(input)).toEqual([]);
});

test("FileInput: 잠긴 fieldset 안에서는 비활성으로 보이고 끌어 놓은 파일을 받지 않는다", async ({ page }) => {
  await open(page, "fileinput--form-demo");
  const dropzone = page.locator(".dds-file-input__dropzone");

  await page.getByRole("button", { name: "잠금" }).click();
  await expect(dropzone).toHaveAttribute("aria-disabled", "true");
  await expect(dropzone).toHaveCSS("cursor", "not-allowed");
  await dragFile(page, dropzone, path.join(HERE, "__screenshots__/linux/fileinput--state-matrix-light.png"));
  await expect(dropzone).not.toHaveAttribute("data-dragging");
  expect(await names(page.locator('input[type="file"]'))).toEqual([]);
  // 막지 않으면 브라우저가 놓은 파일을 새 탭으로 연다.
  expect(page.context().pages()).toHaveLength(1);
});

test("FileInput: 부품 사이에 간격이 있고 긴 파일명이 넘치지 않는다", async ({ page }) => {
  await open(page, "fileinput--functional-demo");
  const root = page.locator(".dds-file-input").nth(1);
  const dropzone = (await root.locator(".dds-file-input__dropzone").boundingBox())!;
  const preview = root.locator(".dds-file-input__preview");
  expect((await preview.boundingBox())!.y - (dropzone.y + dropzone.height)).toBe(8);

  const long = `Screenshot_20261223_185812_com.example.application.debug${"x".repeat(40)}.png`;
  await root.locator('input[type="file"]').setInputFiles(image(long));
  await expect(preview.getByText(long)).toBeVisible();
  expect(await root.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
});

/** 부품 CSS만 보는 배치. 스토리가 불러 둔 CSS 위에 마크업을 얹어 폭 320 화면을 만든다. */
async function layout(page: Page, html: string) {
  await open(page, "fileinput--functional-demo");
  await page.locator(".dds-file-input").first().waitFor();
  await page.evaluate((body) => {
    document.body.innerHTML = `<div id="box" style="width:320px">${body}</div>`;
  }, html);
  return async (selector: string) => (await page.locator(selector).boundingBox())!;
}
const fileRoot = (body: string, input = "<input type=file hidden>") => `<div class="dds-file-input">${input}${body}</div>`;
const trigger = (label: string, attrs = "") => `<button class="dds-file-input__trigger" ${attrs}>${label}</button>`;
const preview = (body: string, attrs = "") => `<div class="dds-file-input__preview" ${attrs}>${body}</div>`;

test("FileInput: 좁은 flex 행과 표 칸에서 옆 요소와 겹치지 않는다", async ({ page }) => {
  for (const part of [trigger("파일"), '<div class="dds-file-input__dropzone">놓기</div>']) {
    const body = fileRoot(part + preview("a.png"));
    for (const html of [
      `<div style="display:flex">${body}<div id="next" style="width:100%">${"긴 문단 ".repeat(40)}</div></div>`,
      `<table style="width:320px"><td>${body}</td><td id="next">${"긴 문단 ".repeat(40)}</td></table>`,
    ]) {
      const box = await layout(page, html);
      const control = await box(".dds-file-input > :nth-child(2)");
      expect(control.x + control.width).toBeLessThanOrEqual((await box("#next")).x);
    }
  }
});

test("FileInput: Root에 직접 둔 버튼·글자는 한 줄에 남고, flex로 바꾼 Root에는 간격을 더하지 않는다", async ({ page }) => {
  let box = await layout(page, fileRoot(`${trigger("파일")}<button id="b">제거</button><span>없음</span>${preview("a.png")}`));
  const [first, second] = [await box(".dds-file-input__trigger"), await box("#b")];
  expect(second.x).toBeGreaterThanOrEqual(first.x + first.width);
  expect(second.y).toBeLessThan(first.y + first.height);

  box = await layout(page, `<div style="text-align:center">${fileRoot(trigger("파일"))}</div>`);
  expect((await box(".dds-file-input__trigger")).x).toBeGreaterThan((await box("#box")).x + 50);

  box = await layout(page, fileRoot(trigger("파일") + preview("a.png")).replace(">", ' style="display:flex;flex-direction:column;gap:12px">'));
  const above = await box(".dds-file-input__trigger");
  expect((await box(".dds-file-input__preview")).y - (above.y + above.height)).toBe(12);
});

test("FileInput: 배경 이미지로 채운 빈 Preview는 자리를 지키고, 그냥 빈 슬롯은 간격도 없다", async ({ page }) => {
  let box = await layout(page, fileRoot(preview("", 'style="width:120px;height:120px"') + trigger("파일")));
  expect((await box(".dds-file-input__trigger")).y).toBeGreaterThanOrEqual((await box(".dds-file-input__preview")).y + 120);

  box = await layout(page, fileRoot(`${preview("")}${trigger("파일")}<div class="dds-file-input__actions"></div>`));
  expect((await box(".dds-file-input")).height).toBe(40);
});

test("FileInput.Trigger: 긴 글자는 옆 버튼에 자리를 내주고, 소비자가 정한 작은 높이를 따른다", async ({ page }) => {
  let box = await layout(page, fileRoot(
    `<div class="dds-file-input__actions">${trigger("대표 이미지 파일을 선택해 주세요 (PNG, JPEG 최대 5MB)")}<button id="next" style="flex:none;width:56px">제거</button></div>`,
  ));
  const [next, frame] = [await box("#next"), await box("#box")];
  expect(next.x + next.width).toBeLessThanOrEqual(frame.x + frame.width);

  box = await layout(page, fileRoot(trigger("", 'style="width:24px;height:24px;padding:0"')));
  expect((await box(".dds-file-input__trigger")).height).toBe(24);
  box = await layout(page, fileRoot(trigger("파일", 'style="height:32px"')));
  expect((await box(".dds-file-input__trigger")).height).toBe(32);
});

test("FileInput: 필수 검증의 초점은 Actions 안 Trigger에도 보인다", async ({ page }) => {
  await layout(page, `<form>${fileRoot(`<div class="dds-file-input__actions">${trigger("파일", "type=button")}</div>`, "<input type=file required tabindex=-1>")}<button id="submit">제출</button></form>`);
  await page.locator("#submit").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator('input[type="file"]')).toBeFocused();
  await expect(page.locator(".dds-file-input__trigger")).toHaveCSS("outline-style", "solid");
});

test("FileInput.Trigger: 기본 글자·높이를 스스로 정한다", async ({ page }) => {
  await open(page, "compact-sizes--state-matrix");
  const trigger = page.locator(".dds-file-input__trigger").first();
  await expect(trigger).toHaveCSS("font-size", "14px");
  expect((await trigger.boundingBox())!.height).toBe(40);
});

for (const [story, name] of [
  ["fileinput--functional-demo", "이미지 선택"],
  ["collapsible--functional-demo", "asChild 트리거"],
] as const) {
  test(`${story}: asChild로 씌운 Button이 자기 모양을 유지한다`, async ({ page }) => {
    await open(page, story);
    const differences = await page.getByRole("button", { name }).evaluate((button) => {
      const plain = button.cloneNode(true) as HTMLElement;
      plain.classList.remove("dds-file-input__trigger", "dds-collapsible__trigger");
      button.after(plain);
      const props = ["background-color", "color", "border-top-width", "border-radius", "padding", "gap", "min-height", "height", "font-size", "font-weight", "line-height"];
      const [a, b] = [getComputedStyle(button), getComputedStyle(plain)];
      return props.filter((prop) => a.getPropertyValue(prop) !== b.getPropertyValue(prop));
    });
    expect(differences).toEqual([]);
  });
}
