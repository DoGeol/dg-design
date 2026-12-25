import { type Page, expect, test } from "@playwright/test";
import * as core from "../../../packages/sheet/src/core";
import { differences } from "../../../packages/sheet/src/roundtrip/same-document";
import { checkPackage } from "../../../packages/sheet/src/testing/check-package";
import { book, worksheet } from "../../../packages/sheet/src/testing/fixtures/base";
import { button, cell, colHead, editorBox, expectRange, expected, openDemo, read, receive, receiveBytes, rowHead, selectRange, tabs, upload, values, walk } from "./spreadsheet-helpers";

const ROWS: [height: number | null, cells: Record<string, string | number>][] = [
  [30, { A: "2026년 매출 보고" }],
  [null, { A: "작성: 영업팀" }],
  [null, { A: "지역", B: "담당", C: "품목", D: "수량", E: "비고", F: "금액" }],
  [null, { A: "서울", B: "김", C: "사과", D: 3, E: "반품", F: 3000 }],
  [24, { B: "이", C: "배", D: 2, F: 4000 }],
  [null, { B: "박", C: "감", D: 5, F: 2500 }],
  [null, { A: "부산", B: "최", C: "귤", D: 7, F: 1400 }],
  [null, { A: "합계", D: 17, F: 10900 }],
  [null, { A: "이 표는 예시입니다" }],
];

const cellXml = (ref: string, value: string | number) =>
  typeof value === "number" ? `<c r="${ref}"><v>${value}</v></c>` : `<c r="${ref}" t="inlineStr"><is><t>${value}</t></is></c>`;

/** 제목과 지역, 합계가 병합된 보고서. C열은 20자 너비, 1행과 5행은 높이가 있다. */
const report = book({
  sheets: [
    [
      "매출",
      worksheet(
        `<cols><col min="3" max="3" width="20" customWidth="1"/></cols><sheetData>${ROWS.map(([height, cells], i) => `<row r="${i + 1}"${height ? ` ht="${height}" customHeight="1"` : ""}>${Object.entries(cells).map(([col, value]) => cellXml(`${col}${i + 1}`, value)).join("")}</row>`).join("")}</sheetData><mergeCells count="3"><mergeCell ref="A1:F1"/><mergeCell ref="A4:A6"/><mergeCell ref="A8:C8"/></mergeCells>`,
      ),
    ],
    ["메모", worksheet(`<sheetData><row r="1">${cellXml("A1", "참고")}</row></sheetData>`)],
    ["원본", worksheet(`<sheetData><row r="1">${cellXml("A1", "옛 자료")}</row></sheetData>`)],
  ],
});

const alert = (page: Page) => page.getByRole("alert");
const mergesOf = (workbook: core.Workbook, index = 0) => workbook.sheets[index]!.merges.map(core.rangeName).sort();
const textsOf = (workbook: core.Workbook, index = 0) => core.getDisplayTexts(workbook, workbook.sheets[index]!.id);

/** 필요한 부분만 남긴다. 버튼으로 하는 일과 같은 일을 명령으로 한 것이다. */
function trim(editor: core.Editor): void {
  core.deleteRows(editor, 1);
  core.deleteColumns(editor, 1);
  core.deleteColumns(editor, 3);
  core.deleteRows(editor, 6, 2);
  // 제목 1행, 머리말 2행, 서울 3~5행이 남았다. 서울의 첫 행을 지우면 병합이 줄고 값이 옮겨 간다.
  core.deleteRows(editor, 2);
  core.unmergeCells(editor, { r1: 2, c1: 0, r2: 3, c2: 0 });
  core.unmergeCells(editor, { r1: 0, c1: 0, r2: 0, c2: 3 });
  core.mergeCells(editor, { r1: 0, c1: 0, r2: 0, c2: 1 });
}

test("장면 1: 필요 없는 행·열을 지우고 병합을 정리해, 필요한 부분만 남긴 파일을 받는다", async ({ page }) => {
  await openDemo(page, report);
  await rowHead(page, "2").click();
  await button(page, "행 지우기").click();
  await expect(cell(page, "A2")).toHaveText("지역");
  await colHead(page, "B").click();
  await button(page, "열 지우기").click();
  await expect(cell(page, "B2")).toHaveText("품목");
  await colHead(page, "D").click();
  await button(page, "열 지우기").click();
  await expect(cell(page, "D2")).toHaveText("금액");
  // 제목의 병합은 지운 열만큼 준다.
  await expect(cell(page, "A1")).toHaveAttribute("aria-colspan", "4");

  // 끌어 고른 두 행을 한 번에 지운다. 합계의 병합도 함께 사라진다.
  await rowHead(page, "7").click();
  await rowHead(page, "8").click({ modifiers: ["Shift"] });
  await button(page, "행 지우기").click();
  await expect(cell(page, "A7")).toHaveText("");

  // 병합의 첫 행을 지우면 값이 남은 첫 행으로 간다.
  await rowHead(page, "3").click();
  await button(page, "행 지우기").click();
  await expect(cell(page, "A3")).toHaveText("서울");
  await expect(cell(page, "A3")).toHaveAttribute("aria-rowspan", "2");
  await cell(page, "A3").click();
  await expectRange(page, "A3:A4");
  await button(page, "병합 해제").click();
  await expect(cell(page, "A3")).not.toHaveAttribute("aria-rowspan");
  await cell(page, "A1").click();
  await button(page, "병합 해제").click();
  await selectRange(page, "A1", "B1");
  await button(page, "셀 병합").click();
  await expect(cell(page, "A1")).toHaveAttribute("aria-colspan", "2");

  await button(page, "원본").click();
  await button(page, "시트 지우기").click();
  await expect(tabs(page)).toHaveText(["매출", "메모"]);

  const bytes = await receiveBytes(page);
  expect(checkPackage(bytes)).toEqual([]);
  const received = await read(bytes);
  expect(received.sheets.map(({ name }) => name)).toEqual(["매출", "메모"]);
  expect(textsOf(received)).toEqual([
    ["2026년 매출 보고", "", "", ""],
    ["지역", "품목", "수량", "금액"],
    ["서울", "배", "2", "4000"],
    ["", "감", "5", "2500"],
    ["부산", "귤", "7", "1400"],
  ]);
  expect(mergesOf(received)).toEqual(["A1:B1"]);
  // 남은 줄의 크기가 따라왔다.
  expect(received.sheets[0]!.colWidth[1]).toBe(20);
  expect([...received.sheets[0]!.rowHeight.slice(0, 5)]).toEqual([30, 0, 24, 0, 0]);
  const wanted = await expected(report, (editor) => {
    trim(editor);
    core.removeSheet(editor, editor.workbook.sheets[2]!.id);
  });
  expect(differences(received, wanted)).toEqual([]);
});

test("행·열을 넣고 합치고 시트를 고친 뒤 모두 되돌리면 원본과 같고, 다시 하면 돌아온다", async ({ page }) => {
  await openDemo(page, report);
  // 고른 수만큼 앞에 넣는다. 걸친 병합은 커진다.
  await cell(page, "B5").click();
  await cell(page, "B6").click({ modifiers: ["Shift"] });
  await button(page, "행 넣기").click();
  await expect(cell(page, "A4")).toHaveAttribute("aria-rowspan", "5");
  await expect(cell(page, "B7")).toHaveText("이");
  await colHead(page, "C").click();
  await button(page, "열 넣기").click();
  await expect(cell(page, "D3")).toHaveText("품목");
  await expect(cell(page, "A1")).toHaveAttribute("aria-colspan", "7");
  // 왼쪽 위 값만 남는다.
  await selectRange(page, "D7", "E8");
  await button(page, "셀 병합").click();
  await button(page, "병합 해제").click();
  await expect(cell(page, "D7")).toHaveText("배");
  await expect(cell(page, "D8")).toHaveText("");
  await button(page, "실행 취소").click();
  await expect(cell(page, "D7")).toHaveAttribute("aria-colspan", "2");

  await button(page, "메모").click();
  await button(page, "시트 더하기").click();
  await expect(tabs(page)).toHaveText(["매출", "메모", "Sheet1", "원본"]);
  await expect(button(page, "Sheet1")).toHaveAttribute("aria-pressed", "true");
  await cell(page, "A1").click();
  await page.keyboard.type("새 시트");
  // 확정하지 않은 채 눌러도 친 글자가 먼저 들어간다.
  await page.getByRole("textbox", { name: "시트 이름" }).fill("정리");
  await button(page, "이름 바꾸기").click();
  await button(page, "원본").click();
  await button(page, "시트 지우기").click();
  await expect(tabs(page)).toHaveText(["매출", "메모", "정리"]);

  const bytes = await receiveBytes(page);
  expect(checkPackage(bytes)).toEqual([]);
  const edited = await read(bytes);
  expect(mergesOf(edited)).toEqual(["A10:D10", "A1:G1", "A4:A8", "D7:E8"]);
  expect(textsOf(edited).slice(5)).toEqual([
    ["", "", "", "", "", "", ""],
    ["", "이", "", "배", "", "", "4000"],
    ["", "박", "", "", "", "", "2500"],
    ["부산", "최", "", "귤", "7", "", "1400"],
    ["합계", "", "", "", "17", "", "10900"],
    ["이 표는 예시입니다", "", "", "", "", "", ""],
  ]);
  expect(textsOf(edited, 2)).toEqual([["새 시트"]]);

  const [undo, redo] = [button(page, "실행 취소"), button(page, "다시 실행")];
  // 행, 열, 병합, 시트 더하기, 값, 이름, 시트 지우기.
  for (let i = 0; i < 7; i++) await undo.click();
  await expect(undo).toBeDisabled();
  await expect(tabs(page)).toHaveText(["매출", "메모", "원본"]);
  // 되돌린 일이 있던 시트로 간다.
  await expect(button(page, "매출")).toHaveAttribute("aria-pressed", "true");
  expect(differences(await receive(page), await expected(report))).toEqual([]);
  for (let i = 0; i < 7; i++) await redo.click();
  await expect(redo).toBeDisabled();
  expect(differences(await receive(page), edited)).toEqual([]);
});

test("할 수 없는 명령은 까닭을 보이고 문서를 바꾸지 않는다", async ({ page }) => {
  await openDemo(page, report);
  const name = page.getByRole("textbox", { name: "시트 이름" });
  const undo = button(page, "실행 취소");
  await name.fill("메모");
  await page.keyboard.press("Enter");
  await expect(alert(page)).toHaveText("같은 이름의 시트가 있습니다.");
  // 친 이름은 고칠 수 있게 남는다.
  await expect(name).toHaveValue("메모");
  await name.fill("1/2분기");
  await page.keyboard.press("Enter");
  await expect(alert(page)).toHaveText("쓸 수 없는 시트 이름입니다.");
  await page.locator(".sheet-corner").click();
  await button(page, "행 지우기").click();
  await expect(alert(page)).toContainText("모두 지울 수도 없습니다.");
  await expect(undo).toBeDisabled();

  await button(page, "시트 지우기").click();
  await expect(alert(page)).toHaveText("");
  await expect(name).toHaveValue("메모");
  await button(page, "시트 지우기").click();
  await button(page, "시트 지우기").click();
  await expect(alert(page)).toHaveText("마지막 시트는 지울 수 없습니다.");
  await expect(tabs(page)).toHaveText(["원본"]);
  await undo.click();
  await undo.click();
  await expect(undo).toBeDisabled();
  await expect(cell(page, "A1")).toHaveText("2026년 매출 보고");
});

test("키보드만으로 행과 열을 지우고 시트를 정리한다", async ({ page }) => {
  await openDemo(page, report);
  await walk(page, "Tab", editorBox(page));
  await page.keyboard.press("ArrowDown");
  await walk(page, "Shift+Tab", button(page, "행 지우기"));
  await page.keyboard.press("Enter");
  await expect(cell(page, "A2")).toHaveText("지역");
  await expect(button(page, "행 지우기")).toBeFocused();
  await walk(page, "Tab", editorBox(page));
  await page.keyboard.press("ArrowRight");
  await walk(page, "Shift+Tab", button(page, "열 지우기"));
  await page.keyboard.press("Space");
  await expect(cell(page, "B2")).toHaveText("품목");
  await walk(page, "Tab", button(page, "원본"));
  await page.keyboard.press("Enter");
  await expect(cell(page, "A1")).toHaveText("옛 자료");
  await walk(page, "Tab", button(page, "시트 지우기"));
  await page.keyboard.press("Enter");
  await expect(tabs(page)).toHaveText(["매출", "메모"]);

  // 이름을 바꿔도 포커스가 누른 자리에 남는다.
  const name = page.getByRole("textbox", { name: "시트 이름" });
  const rename = button(page, "이름 바꾸기");
  await walk(page, "Tab", name);
  await expect(name).toHaveValue("메모");
  await page.keyboard.press("End");
  await page.keyboard.type("장");
  await page.keyboard.press("Enter");
  await expect(tabs(page)).toHaveText(["매출", "메모장"]);
  await expect(name).toBeFocused();
  await page.keyboard.type("2");
  await walk(page, "Tab", rename);
  await page.keyboard.press("Enter");
  await expect(tabs(page)).toHaveText(["매출", "메모장2"]);
  await expect(rename).toBeFocused();
  // 되돌리면 칸의 이름도 돌아온다.
  await button(page, "실행 취소").click();
  await expect(name).toHaveValue("메모장");
});

test("표 밖까지 끌면 스크롤을 따라 고르고, 고른 행을 한 번에 지운다", async ({ page }) => {
  const rows = Array.from({ length: 300 }, (_, i) => `<row r="${i + 1}">${cellXml(`A${i + 1}`, i + 1)}</row>`);
  await openDemo(page, book({ sheets: [["긴 표", worksheet(`<sheetData>${rows.join("")}</sheetData>`)]] }));
  const grid = page.locator(".sheet");
  const box = (await grid.boundingBox())!;
  const from = (await cell(page, "A3").boundingBox())!;
  const selected = async () => core.parseRange((await values(page).getByRole("heading").innerText()).split(" ").at(-1)!)!;

  await page.mouse.move(from.x + 5, from.y + 5);
  await page.mouse.down();
  await page.mouse.move(from.x + 5, box.y + box.height + 30, { steps: 4 });
  // 포인터가 멈춰 있어도 이어 간다.
  await expect.poll(async () => (await selected()).r2).toBeGreaterThan(80);
  await page.mouse.up();
  const { r1, r2 } = await selected();
  expect(r1).toBe(2);
  const top = await grid.evaluate((element) => element.scrollTop);
  expect(top).toBeGreaterThan(0);
  // 놓으면 멈춘다. 끝 칸이 화면에 있다.
  await page.waitForTimeout(100);
  expect(await grid.evaluate((element) => element.scrollTop)).toBe(top);
  await expect(cell(page, `A${r2 + 1}`)).toBeVisible();

  await button(page, "행 지우기").click();
  const received = await receive(page);
  const wanted = Array.from({ length: 300 }, (_, i) => i + 1).filter((n) => n <= 2 || n > r2 + 1);
  expect(core.getValues(received, received.sheets[0]!.id).flat()).toEqual(wanted);
});

test("칸을 고치다가 End나 PageDown을 눌러도 표가 스크롤되지 않고, 커서는 글자의 끝으로 간다", async ({ page }) => {
  await openDemo(page, report);
  const box = editorBox(page);
  await cell(page, "A9").dblclick();
  const caret = () => box.evaluate((element: HTMLTextAreaElement) => [element.selectionStart, element.selectionEnd]);
  const text = "이 표는 예시입니다";
  await page.keyboard.press("Home");
  expect(await caret()).toEqual([0, 0]);
  await page.keyboard.press("PageDown");
  expect(await caret()).toEqual([0, 0]);
  await page.keyboard.press("End");
  expect(await caret()).toEqual([text.length, text.length]);
  // 칸보다 긴 글자여도 커서가 보인다.
  expect(await box.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  // 브라우저의 스크롤은 몇 프레임에 걸쳐 움직인다.
  await page.waitForTimeout(300);
  expect(await page.locator(".sheet").evaluate((element) => element.scrollTop)).toBe(0);
  await page.keyboard.type("!");
  await page.keyboard.press("Enter");
  await expect(cell(page, "A9")).toHaveText(`${text}!`);
});

test("표가 숨은 동안 바뀐 문서와 선택은 다시 보일 때 제자리에 보인다", async ({ page }) => {
  await openDemo(page);
  const grid = page.locator(".sheet");
  const top = () => grid.evaluate((element) => element.scrollTop);
  /** 탭처럼 표를 숨겼다가 다시 보인다. */
  const whileHidden = async (work: () => Promise<void>) => {
    await grid.evaluate((element) => (element.style.display = "none"));
    await work();
    await grid.evaluate((element) => (element.style.display = ""));
  };
  const scrollDown = async () => {
    await grid.evaluate((element) => (element.scrollTop = 700));
    await expect(rowHead(page, "45")).toBeVisible();
  };

  await scrollDown();
  await whileHidden(async () => {
    await page.locator('input[type="file"]').setInputFiles(upload(report));
    await expect(tabs(page)).toHaveText(["매출", "메모", "원본"]);
  });
  await expect(cell(page, "A1")).toHaveText("2026년 매출 보고");
  await expect.poll(top).toBe(0);

  await cell(page, "B5").click();
  await page.keyboard.press("Delete");
  await scrollDown();
  await whileHidden(() => button(page, "실행 취소").click());
  await expect(cell(page, "B5")).toHaveText("이");
  await expect(cell(page, "B5")).toBeInViewport();
});
