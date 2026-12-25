import { type Page, expect, test } from "@playwright/test";
import * as core from "../../../packages/sheet/src/core";
import { differences } from "../../../packages/sheet/src/roundtrip/same-document";
import { REJECTED, READABLE } from "../../../packages/sheet/src/testing/fixtures";
import { book, worksheet } from "../../../packages/sheet/src/testing/fixtures/base";
import { sales } from "../../../packages/sheet/src/testing/fixtures/sales";
import { zipFixture } from "../../../packages/sheet/src/testing/zip-fixture";
import { FILE, button, cell, expected, openDemo, receive, selectRange, tabs, upload } from "./spreadsheet-helpers";

const alert = (page: Page) => page.getByRole("alert");
const status = (page: Page) => page.getByRole("status");
const progress = (page: Page) => page.getByRole("progressbar", { name: "파일 처리" });
const fileInput = (page: Page) => page.locator('input[type="file"]');
const choose = (page: Page, buffer: Uint8Array, name = "다른 파일.xlsx") =>
  fileInput(page).setInputFiles({ name, mimeType: "application/octet-stream", buffer: Buffer.from(buffer) });

/** Playwright는 `aria-disabled` 버튼이 풀리기를 기다린다. 사람처럼 그냥 누른다. */
const press = (page: Page, name: string) => button(page, name).click({ force: true });

async function type(page: Page, name: string, text: string): Promise<void> {
  await cell(page, name).click();
  await page.keyboard.type(text);
  await page.keyboard.press("Enter");
}

/** 파일을 읽거나(`Blob`) 압축하는(`Response`) 일을 붙잡아 둔다. 돌려준 함수가 놓아 준다. */
async function hold(page: Page, name: "Blob" | "Response"): Promise<() => Promise<void>> {
  await page.evaluate((name) => {
    const { prototype } = window[name];
    const { arrayBuffer } = prototype;
    const gate = new Promise<void>((resolve) => Object.assign(window, { release: resolve }));
    prototype.arrayBuffer = async function (this: Blob & Response) {
      await gate;
      return arrayBuffer.call(this);
    };
  }, name);
  return () => page.evaluate(() => (window as unknown as { release(): void }).release());
}

test("E1: 못 여는 파일은 종류마다 다른 문구로 알리고, 열려 있던 문서와 기록은 그대로다", async ({ page }) => {
  await openDemo(page, sales);
  await type(page, "B3", "13000");
  await cell(page, "B4").click();

  // 푼 크기를 300MB라고 적어 기본 한계에 걸리게 한다.
  const tooLarge = zipFixture({ ...sales, "xl/worksheets/sheet1.xml": { data: "", size: 300 * 1024 * 1024 } });
  const notXlsx = "xlsx 파일이 아닙니다. Excel에서 xlsx로 저장한 파일을 골라 주세요.";
  const corrupt = "파일이 손상되어 열 수 없습니다.";
  const cases: [kind: string, file: Uint8Array, message: string][] = [
    ["빈 파일", REJECTED["빈 파일"]!.file, notXlsx],
    ["xlsx가 아님", REJECTED["zip이 아님"]!.file, notXlsx],
    ["옛 .xls", REJECTED["옛 xls"]!.file, notXlsx],
    ["암호", REJECTED["암호가 걸림"]!.file, "암호가 걸린 파일입니다. 암호를 풀고 다시 저장한 파일을 골라 주세요."],
    ["깨진 zip", REJECTED["잘린 zip"]!.file, corrupt],
    ["깨진 XML", zipFixture({ ...sales, "xl/worksheets/sheet1.xml": worksheet("<sheetData>") }), corrupt],
    ["겹친 병합", REJECTED["겹친 병합"]!.file, corrupt],
    ["한계를 넘음", tooLarge, "파일이 너무 커서 열 수 없습니다. 필요한 부분만 나눠 담은 파일을 골라 주세요."],
    ["Strict", REJECTED.strict!.file, "지원하지 않는 형식의 xlsx입니다. Excel에서 'Excel 통합 문서'로 다시 저장해 주세요."],
  ];
  for (const [kind, file, message] of cases) {
    await test.step(kind, async () => {
      // 앞 파일의 문구를 보고 지나가지 않게, 되는 명령으로 지운 뒤에 고른다.
      await button(page, "실행 취소").click();
      await button(page, "다시 실행").click();
      await expect(alert(page)).toHaveText("");
      await choose(page, file);
      await expect(alert(page)).toHaveText(message);
      await expect(status(page)).toHaveText("");
      await expect(progress(page)).toHaveCount(0);
      await expect(page.getByRole("grid", { name: FILE })).toBeVisible();
      await expect(tabs(page)).toHaveText(["판매", "메모"]);
      await expect(cell(page, "B3")).toHaveText("13,000");
      await expect(button(page, "실행 취소")).toHaveAttribute("aria-disabled", "false");
    });
  }

  const wanted = await expected(sales, (editor) => core.setCell(editor, core.parseCell("B3")!, "13000"));
  expect(differences(await receive(page), wanted)).toEqual([]);

  // 실패한 뒤에도 바른 파일은 열리고, 앞의 문구는 사라진다.
  await choose(page, REJECTED["zip이 아님"]!.file);
  await expect(alert(page)).toHaveText(notXlsx);
  await fileInput(page).setInputFiles(upload(sales));
  await expect(cell(page, "B3")).toHaveText("12,500");
  await expect(alert(page)).toHaveText("");
});

test("압축을 다루지 못하는 브라우저에서는 열기와 받기가 이유를 알린다", async ({ page }) => {
  await openDemo(page, sales);
  await page.evaluate(() => Object.assign(window, { DecompressionStream: undefined, CompressionStream: undefined }));
  await choose(page, zipFixture(sales));
  await expect(alert(page)).toHaveText("이 브라우저에서는 파일을 열 수 없습니다. 최신 버전으로 올려 주세요.");
  await button(page, "파일 받기").click();
  await expect(alert(page)).toHaveText("이 브라우저에서는 파일을 받을 수 없습니다. 최신 버전으로 올려 주세요.");
  await expect(cell(page, "B3")).toHaveText("12,500");
});

test("여는 동안 진행을 보이고, 다른 파일 고르기와 받기는 끝날 때까지 듣지 않는다", async ({ page }) => {
  await openDemo(page, sales);
  let events = 0;
  page.on("filechooser", () => events++);
  page.on("download", () => events++);
  const gridTop = async () => (await page.getByRole("grid").boundingBox())!.y;
  const top = await gridTop();
  const release = await hold(page, "Blob");

  await choose(page, zipFixture(book({ sheets: [["새 시트", worksheet(`<sheetData><row r="1"><c r="A1"><v>7</v></c></row></sheetData>`)]] })), "새것.xlsm");
  await expect(progress(page)).toBeVisible();
  await expect(status(page)).toHaveText("새것.xlsm 파일을 여는 중입니다.");
  // 진행 표시가 표를 밀면 누르려던 칸이 달아난다.
  expect(await gridTop()).toBe(top);
  for (const name of ["파일 열기", "파일 받기"]) {
    await expect(button(page, name)).toHaveAttribute("aria-disabled", "true");
    await press(page, name);
  }
  // 고르는 창을 먼저 띄워 두었다가 늦게 고른 파일도 끼어들지 않는다.
  await choose(page, REJECTED["zip이 아님"]!.file);
  // 여는 동안 앞 문서는 그대로 쓸 수 있다.
  await type(page, "B3", "1");
  await expect(cell(page, "B3")).toHaveText("1");
  await expect(progress(page)).toBeVisible();
  await expect(status(page)).toHaveText("새것.xlsm 파일을 여는 중입니다.");

  await release();
  await expect(status(page)).toHaveText("새것.xlsm 파일을 열었습니다.");
  await expect(progress(page)).toHaveCount(0);
  await expect(tabs(page)).toHaveText(["새 시트"]);
  await expect(cell(page, "A1")).toHaveText("7");
  await expect(cell(page, "B3")).toHaveText("");
  await expect(alert(page)).toHaveText("");
  expect(events).toBe(0);

  // 매크로 파일도 xlsx로 받는다. 이름이 .xlsm이면 Excel이 열지 않는다.
  const [download] = await Promise.all([page.waitForEvent("download"), button(page, "파일 받기").click()]);
  expect(download.suggestedFilename()).toBe("새것.xlsx");
});

test("받는 동안 고친 것은 화면에만 남고, 파일은 받기를 누른 때의 문서다", async ({ page }) => {
  await openDemo(page, sales);
  let downloads = 0;
  page.on("download", () => downloads++);
  const release = await hold(page, "Response");

  const received = receive(page, async () => {
    await button(page, "파일 받기").click();
    await expect(progress(page)).toBeVisible();
    await expect(status(page)).toHaveText(`${FILE} 파일을 받는 중입니다.`);
    await press(page, "파일 받기");
    await type(page, "B3", "999");
    await selectRange(page, "A4", "A5");
    await button(page, "행 지우기").click();
    await button(page, "메모").click();
    await button(page, "시트 지우기").click();
    await release();
  });
  expect(differences(await received, await expected(sales))).toEqual([]);

  await expect(status(page)).toHaveText(`${FILE} 파일을 받았습니다.`);
  await expect(progress(page)).toHaveCount(0);
  await expect(tabs(page)).toHaveText(["판매"]);
  await expect(cell(page, "B3")).toHaveText("999");
  await expect(cell(page, "A4")).toHaveText("");
  expect(downloads).toBe(1);
});

test("큰 파일을 열고 받는 동안 진행이 차오른다", async ({ page }) => {
  const rows = Array.from({ length: 20_000 }, (_, r) => `<row r="${r + 1}">${"<c><v>12345.678</v></c>".repeat(10)}</row>`);
  await openDemo(page);
  await page.evaluate(() => {
    const seen: number[] = [];
    Object.assign(window, { seen });
    new MutationObserver(() => {
      const value = document.querySelector("progress")?.value;
      if (value !== undefined && value !== seen.at(-1)) seen.push(value);
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["value"] });
  });
  /** 그동안 보인 진행 값. */
  const taken = () => page.evaluate(() => (window as unknown as { seen: number[] }).seen.splice(0));
  const expectRising = (seen: number[]) => {
    expect(seen.filter((value) => value > 0 && value < 1).length).toBeGreaterThan(0);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
  };

  await fileInput(page).setInputFiles(upload(book({ sheets: [["큰 표", worksheet(`<sheetData>${rows.join("")}</sheetData>`)]] })));
  await expect(cell(page, "A1")).toHaveText("12345.678");
  expectRising(await taken());
  await receive(page);
  expectRising(await taken());
});

test("B4: 빠지는 것은 받기 전에 시트 이름과 함께 알리고, 없으면 묻지 않고 받는다", async ({ page }) => {
  const dialog = page.getByRole("dialog", { name: "받는 파일에서 빠지는 내용이 있습니다" });
  const items = dialog.getByRole("listitem");

  await openDemo(page, READABLE.dropped);
  await button(page, "파일 받기").click();
  await expect(items).toHaveText([
    "차트 시트 1개",
    "이름 정의 1개",
    "매크로 1개",
    "데이터: 틀 고정 1개",
    "데이터: 시트 보호 1개",
    "데이터: 자동 필터 1개",
    "데이터: 조건부 서식 1개",
    "데이터: 데이터 유효성 검사 1개",
    "데이터: 하이퍼링크 2개",
    "데이터: 차트 2개",
    "데이터: 그림 1개",
    "데이터: 도형 1개",
    "데이터: 메모 2개",
    "숨김: 시트 숨김(펼친 채로 받습니다) 1개",
    "숨김: 표 서식 1개",
  ]);
  await dialog.getByRole("button", { name: "취소" }).click();
  await expect(dialog).toBeHidden();

  await fileInput(page).setInputFiles(upload(READABLE.formulas));
  await expect(status(page)).toHaveText(`${FILE} 파일을 열었습니다.`);
  await expect(tabs(page)).toHaveCount(1);
  await button(page, "파일 받기").click();
  await expect(items).toHaveText([/수식\(결과 값으로 바뀝니다\) 7개/, /결과가 저장되지 않은 수식\(빈칸이 됩니다\) 1개/]);
  await dialog.getByRole("button", { name: "취소" }).click();

  // 인쇄 설정처럼 해가 없는 것만 든 파일이다.
  await fileInput(page).setInputFiles(upload(READABLE.harmless));
  await expect(tabs(page)).toHaveText(["인쇄"]);
  await receive(page);
  await expect(dialog).toBeHidden();
});
