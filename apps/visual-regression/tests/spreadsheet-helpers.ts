import { readFileSync } from "node:fs";
import { type Locator, type Page, expect } from "@playwright/test";
import * as core from "../../../packages/sheet/src/core";
import { type Parts, zipFixture } from "../../../packages/sheet/src/testing/zip-fixture";

export const FILE = "판매.xlsx";

export const upload = (parts: Parts) => ({
  name: FILE,
  mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  buffer: Buffer.from(zipFixture(parts)),
});

export async function read(bytes: Uint8Array<ArrayBuffer>): Promise<core.Workbook> {
  const result = await core.readXlsx(new Blob([bytes]));
  if (!result.ok) throw new Error(result.code);
  return result.workbook;
}

/** 원본에 같은 일을 명령 함수로 한 문서. 받은 파일이 이것과 같아야 한다. */
export async function expected(parts: Parts, edit: (editor: core.Editor) => void = () => {}): Promise<core.Workbook> {
  const editor = core.createEditor(await read(zipFixture(parts)));
  edit(editor);
  return editor.workbook;
}

export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
export const tabs = (page: Page) => page.getByRole("group", { name: "시트", exact: true }).getByRole("button");
export const values = (page: Page) => page.getByRole("region", { name: "앱이 읽은 값" });
export const editorBox = (page: Page) => page.locator(".sheet-editor");
export const rowHead = (page: Page, name: string) => page.getByRole("rowheader", { name, exact: true });
export const colHead = (page: Page, name: string) => page.getByRole("columnheader", { name, exact: true });

export function cell(page: Page, name: string): Locator {
  const { row, col } = core.parseCell(name)!;
  return page.locator(`.sheet-row[aria-rowindex="${row + 2}"] > .sheet-cell[aria-colindex="${col + 2}"]`);
}

/** 고른 범위. 앱이 `getSelection`으로 읽은 것이다. */
export const expectRange = (page: Page, name: string) => expect(values(page).getByRole("heading")).toHaveText(`앱이 읽은 값 ${name}`);

export const expectValues = (page: Page, rows: string) => expect(values(page).locator("pre").first()).toHaveText(rows);

export async function selectRange(page: Page, from: string, to: string): Promise<void> {
  await cell(page, from).click();
  await cell(page, to).click({ modifiers: ["Shift"] });
}

/** `target`에 포커스가 올 때까지 키를 누른다. 표는 툴바 뒤에 있어, 툴바로 돌아올 때는 Shift+Tab이다. */
export async function walk(page: Page, key: "Tab" | "Shift+Tab", target: Locator): Promise<void> {
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press(key);
    if (await target.evaluate((element) => element === document.activeElement)) return;
  }
  throw new Error(`${key}으로 갈 수 없다: ${target}`);
}

export async function openDemo(page: Page, parts?: Parts): Promise<void> {
  await page.goto("/iframe.html?id=spreadsheet--functional-demo&viewMode=story");
  await expect(cell(page, "A1")).toBeVisible();
  if (!parts) return;
  await page.locator('input[type="file"]').setInputFiles(upload(parts));
  await expect(page.getByRole("status")).toHaveText(`${FILE} 파일을 열었습니다.`);
}

/** `press`가 시작한 받기의 파일. */
export async function receiveBytes(page: Page, press = () => button(page, "파일 받기").click()): Promise<Uint8Array<ArrayBuffer>> {
  const [download] = await Promise.all([page.waitForEvent("download"), press()]);
  expect(download.suggestedFilename()).toBe(FILE);
  return new Uint8Array(readFileSync(await download.path()));
}

/** 받은 파일을 다시 연 문서. */
export const receive = async (page: Page, press?: () => Promise<void>) => read(await receiveBytes(page, press));
