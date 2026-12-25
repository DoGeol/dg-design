import { type Locator, expect, test } from "@playwright/test";
import * as core from "../../../packages/sheet/src/core";
import { differences } from "../../../packages/sheet/src/roundtrip/same-document";
import { book, worksheet } from "../../../packages/sheet/src/testing/fixtures/base";
import { dropped } from "../../../packages/sheet/src/testing/fixtures/dropped";
import { sales } from "../../../packages/sheet/src/testing/fixtures/sales";
import { button, cell, colHead, editorBox, expectRange, expectValues, expected, openDemo, receive, rowHead, selectRange, tabs, upload, values, walk } from "./spreadsheet-helpers";

test("장면 2: 값을 고치고 빈칸을 채워 받으면 나머지는 그대로다", async ({ page }) => {
  await openDemo(page, sales);
  await expect(tabs(page)).toHaveText(["판매", "메모"]);
  await expect(cell(page, "B3")).toHaveText("12,500");
  await expect(cell(page, "C3")).toHaveText("2026-12-24");
  await expect(cell(page, "E4")).toHaveText("TRUE");

  await cell(page, "B3").click();
  await page.keyboard.type("13000");
  await page.keyboard.press("Enter");
  await expect(cell(page, "B3")).toHaveText("13,000");
  await cell(page, "C4").click();
  await page.keyboard.type("2026-12-25");
  await page.keyboard.press("Tab");
  await expect(cell(page, "C4")).toHaveText("2026-12-25");

  await button(page, "메모").click();
  await expect(cell(page, "A1")).toHaveText("참고");
  await cell(page, "A2").click();
  // 확정하지 않은 채 받아도 친 글자가 들어간다.
  await page.keyboard.type("확인함");
  const received = await receive(page);

  const wanted = await expected(sales, (editor) => {
    core.setCell(editor, core.parseCell("B3")!, "13000");
    core.setCell(editor, core.parseCell("C4")!, "2026-12-25");
    core.selectSheet(editor, core.getSheets(editor.workbook)[1]!.id);
    core.setCell(editor, core.parseCell("A2")!, "확인함");
  });
  expect(differences(received, wanted)).toEqual([]);
  const [first, second] = core.getSheets(received);
  expect(core.getDisplayTexts(received, first!.id)).toEqual([
    ["판매 기록", "", "", "", ""],
    ["품목", "금액", "날짜", "", ""],
    ["사과", "13,000", "2026-12-24", "", "0.3"],
    ["배", "830", "2026-12-25", "", "TRUE"],
    ["감", "-40", "2026-12-26", "", ""],
  ]);
  expect(core.getValues(received, second!.id)).toEqual([["참고"], ["확인함"]]);
});

test("장면 3: 범위를 복사해 다른 시트에 서식째 붙이고, 밖의 글자는 값만 붙인다", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openDemo(page, sales);
  await selectRange(page, "A3", "C4");
  await page.keyboard.press("ControlOrMeta+c");
  const copied = async () => (await page.evaluate(() => navigator.clipboard.readText())).replaceAll("\r\n", "\n").trimEnd();
  await expect.poll(copied).toBe("사과\t12,500\t2026-12-24\n배\t830");

  await button(page, "메모").click();
  await cell(page, "B2").click();
  await page.keyboard.press("ControlOrMeta+v");
  await expectRange(page, "B2:D3");
  await expect(cell(page, "B2")).toHaveText("사과");
  await expect(cell(page, "B2")).toHaveCSS("background-color", "rgb(255, 255, 0)");
  await expect(cell(page, "D2")).toHaveText("2026-12-24");

  const outside = '이름\t값\r\n"두 줄\n글자"\t"1,234"\r\n';
  await page.evaluate((value) => navigator.clipboard.writeText(value), outside);
  await cell(page, "A6").click();
  await page.keyboard.press("ControlOrMeta+v");
  await expectRange(page, "A6:B7");
  await expect(cell(page, "B7")).toHaveText("1234");

  // 버튼으로도 같은 일을 한다.
  await cell(page, "B2").click();
  await button(page, "복사").click();
  await expect(page.getByRole("status")).toHaveText("B2 범위를 복사했습니다.");
  await cell(page, "F1").click();
  await button(page, "붙여넣기").click();
  await expect(cell(page, "F1")).toHaveText("사과");
  await expect(cell(page, "F1")).toHaveCSS("font-weight", "700");

  // 병합에 걸친 붙여넣기는 문서를 바꾸지 않고 이유를 알린다.
  await button(page, "판매").click();
  await page.evaluate((value) => navigator.clipboard.writeText(value), outside);
  await cell(page, "A1").click();
  await page.keyboard.press("ControlOrMeta+v");
  await expect(page.getByRole("alert")).toHaveText("병합된 칸에 걸쳐 있어 할 수 없습니다.");
  await expect(cell(page, "A1")).toHaveText("판매 기록");
  // 그 뒤에 복사가 되면 앞의 거절은 지난 일이다.
  await cell(page, "B3").click();
  await button(page, "복사").click();
  await expect(page.getByRole("status")).toHaveText("B3 범위를 복사했습니다.");
  await expect(page.getByRole("alert")).toHaveText("");

  const received = await receive(page);
  const memo = core.getSheets(received)[1]!.id;
  expect(core.getValues(received, memo)).toEqual([
    ["참고", null, null, null, null, "사과"],
    [null, "사과", 12500, new Date(2026, 11, 24), null, null],
    [null, "배", 830, null, null, null],
    ...Array(2).fill(Array(6).fill(null)),
    ["이름", "값", null, null, null, null],
    ["두 줄\n글자", 1234, null, null, null, null],
  ]);
});

test("장면 4: 앱이 고른 범위의 값과 보이는 글자를 읽고, 바뀌면 따라 바뀐다", async ({ page }) => {
  await openDemo(page, sales);
  await selectRange(page, "A3", "E4");
  await expectValues(page, '"사과", 12500, Date(2026-12-24 00:00:00), null, 0.30000000000000004\n"배", 830, null, null, true');
  await expect(values(page).locator("pre").last()).toHaveText('"사과", "12,500", "2026-12-24", "", "0.3"\n"배", "830", "", "", "TRUE"');
  await cell(page, "B4").click();
  await expectValues(page, "830");
  await page.keyboard.type("1,900");
  await page.keyboard.press("Enter");
  await button(page, "실행 취소").click();
  await expectValues(page, "830");
  await button(page, "다시 실행").click();
  await cell(page, "B4").click();
  await expectValues(page, "1900");
});

test("C1: 누르기·끌기·Shift+누르기·키·머리글로 고른다", async ({ page }) => {
  await openDemo(page, sales);
  const box = async (name: string) => (await cell(page, name).boundingBox())!;
  const dragTo = async (name: string) => {
    const { x, y, width, height } = await box(name);
    await page.mouse.move(x + width / 2, y + height / 2, { steps: 4 });
  };

  await cell(page, "B4").click();
  await expectRange(page, "B4");
  await cell(page, "D7").click({ modifiers: ["Shift"] });
  await expectRange(page, "B4:D7");

  await dragTo("E8");
  await page.mouse.down();
  await dragTo("C5");
  await page.mouse.up();
  await expectRange(page, "C5:E8");
  const [from, to] = [await box("C5"), await box("E8")];
  expect(await page.locator(".sheet-range").boundingBox()).toEqual({ x: from.x, y: from.y, width: to.x + to.width - from.x, height: to.y + to.height - from.y });

  await expect(editorBox(page)).toHaveAccessibleName("E8");
  await page.keyboard.press("ArrowUp");
  await expectRange(page, "E7");
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("Shift+ArrowDown");
  await expectRange(page, "D7:E8");

  // 걸친 병합까지 넓힌다.
  await cell(page, "B3").click();
  await page.keyboard.press("Shift+ArrowUp");
  await page.keyboard.press("Shift+ArrowUp");
  await expectRange(page, "A1:C3");

  await rowHead(page, "4").click();
  await expect(cell(page, "E4")).toHaveAttribute("aria-selected", "true");
  await expect(cell(page, "E5")).not.toHaveAttribute("aria-selected", "true");
  await colHead(page, "D").click();
  await expect(cell(page, "D9")).toHaveAttribute("aria-selected", "true");
  await expect(cell(page, "C9")).not.toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ControlOrMeta+a");
  await expect(cell(page, "A9")).toHaveAttribute("aria-selected", "true");
  await cell(page, "A9").click();
  await page.locator(".sheet-corner").click();
  await expect(cell(page, "C9")).toHaveAttribute("aria-selected", "true");
});

test("C2: 두 번 누르기와 Enter로 고치고, 고치지 않고 확정하면 바뀌지 않는다", async ({ page }) => {
  await openDemo(page, sales);
  await cell(page, "A4").dblclick();
  await expect(editorBox(page)).toHaveValue("배");
  await page.keyboard.type("나무");
  await page.keyboard.press("Enter");
  await expect(cell(page, "A4")).toHaveText("배나무");
  await expectRange(page, "A5");

  // 17자리 소수는 열었다 닫아도 숫자로 남고 기록이 늘지 않는다.
  await button(page, "실행 취소").click();
  await cell(page, "E3").click();
  await page.keyboard.press("Enter");
  await expect(editorBox(page)).toHaveValue("0.30000000000000004");
  await page.keyboard.press("Enter");
  await expectRange(page, "E4");
  await page.keyboard.press("ArrowUp");
  await expectValues(page, "0.30000000000000004");
  await expect(button(page, "실행 취소")).toBeDisabled();

  await page.keyboard.type("버릴 글자");
  await page.keyboard.press("Escape");
  await expect(cell(page, "E3")).toHaveText("0.3");
  await expectRange(page, "E3");
});

test("C2: 한글 조합은 첫 자모부터 살고, 조합 중의 Enter는 조합만 확정한다", async ({ page }) => {
  await openDemo(page, sales);
  const cdp = await page.context().newCDPSession(page);
  const compose = async (...steps: string[]) => {
    for (const step of steps)
      await cdp.send("Input.imeSetComposition", { text: step, selectionStart: step.length, selectionEnd: step.length });
  };
  const enter = (code: number) =>
    cdp.send("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: code });

  await cell(page, "A4").click();
  await compose("ㅎ");
  await expect(editorBox(page)).toHaveValue("ㅎ");
  await expect(editorBox(page)).toHaveAttribute("data-editing", "true");
  await compose("하", "한");
  // 조합 중의 키는 229로 온다. 13으로 와도 조합 중이면 IME의 것이다.
  for (const code of [229, 13]) await enter(code);
  await expect(editorBox(page)).toHaveValue("한");
  await expectRange(page, "A4");
  await cdp.send("Input.insertText", { text: "한" });
  await compose("ㄱ", "그", "글");
  await cdp.send("Input.insertText", { text: "글" });
  await page.keyboard.press("Enter");
  await expect(cell(page, "A4")).toHaveText("한글");
  await expectRange(page, "A5");

  // 조합을 끝내지 않고 다른 칸을 누르면 글자가 고치던 칸에 남고, 새 칸은 새로 시작한다.
  await compose("ㅁ", "마");
  await cell(page, "C4").click();
  await expect(cell(page, "A5")).toHaveText("마");
  await expectRange(page, "C4");
  await compose("ㅂ");
  await expect(editorBox(page)).toHaveValue("ㅂ");
});

test("C3·C4·C5: 지우기와 잘라내기, 그리고 모두 되돌리고 다시 하기", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openDemo(page, sales);
  const [undo, redo] = [button(page, "실행 취소"), button(page, "다시 실행")];
  await expect(undo).toBeDisabled();
  await selectRange(page, "A3", "B4");
  await page.keyboard.press("Delete");
  await expectValues(page, "null, null\nnull, null");
  // 값만 지운다.
  await expect(cell(page, "A3")).toHaveCSS("background-color", "rgb(255, 255, 0)");
  await cell(page, "A5").click();
  await page.keyboard.press("Backspace");
  await expect(cell(page, "A5")).toHaveText("");

  await cell(page, "B5").click();
  await page.keyboard.press("ControlOrMeta+x");
  await expect(cell(page, "B5")).toHaveText("");
  await cell(page, "D8").click();
  await page.keyboard.press("ControlOrMeta+v");
  await expect(cell(page, "D8")).toHaveText("-40");

  await page.keyboard.press("ControlOrMeta+z");
  await expect(cell(page, "D8")).toHaveText("");
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(cell(page, "D8")).toHaveText("-40");
  for (let i = 0; i < 4; i++) await undo.click();
  await expect(undo).toBeDisabled();
  const untouched = await receive(page);
  expect(differences(untouched, await expected(sales))).toEqual([]);

  for (let i = 0; i < 4; i++) await redo.click();
  await expect(redo).toBeDisabled();
  await expect(cell(page, "A3")).toHaveText("");
  await expect(cell(page, "D8")).toHaveText("-40");
});

test("C6: 머리글 경계를 끌어 크기를 바꾸고 한 번에 되돌린다", async ({ page }) => {
  await openDemo(page, sales);
  const drag = async (selector: string, dx: number, dy: number) => {
    const box = (await page.locator(selector).first().boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 5 });
    await page.mouse.up();
  };
  const size = async () => (await cell(page, "D4").boundingBox())!;
  const before = await size();
  await drag('[data-resize-col="3"]', 36, 0);
  await expect.poll(async () => (await size()).width).toBe(before.width + 36);
  await drag('[data-resize-row="3"]', 0, 15);
  await expect.poll(async () => (await size()).height).toBe(before.height + 15);
  await button(page, "실행 취소").click();
  await button(page, "실행 취소").click();
  expect(await size()).toEqual(before);
  await expect(button(page, "실행 취소")).toBeDisabled();
});

test("C7: 병합이 화면 경계에 걸쳐도 제 크기로 그린다", async ({ page }) => {
  const rows = Array.from({ length: 200 }, (_, i) => `<row r="${i + 1}"><c r="${i === 10 ? "B" : "A"}${i + 1}"><v>${i + 1}</v></c></row>`);
  const sheet = worksheet(
    `<sheetData>${rows.join("")}</sheetData><mergeCells count="2"><mergeCell ref="B11:C70"/><mergeCell ref="E75:AH76"/></mergeCells>`,
  );
  await openDemo(page, book({ sheets: [["긴 병합", sheet]] }));
  const root = page.locator(".sheet");
  const tall = cell(page, "B11");
  const { width, height } = (await tall.boundingBox())!;
  expect(width).toBe(2 * (await cell(page, "D1").boundingBox())!.width);
  expect(height).toBe(60 * (await cell(page, "D1").boundingBox())!.height);

  // 왼쪽 위 칸이 화면 위로 멀리 나가도 남는다.
  await root.evaluate((element) => element.scrollTo({ top: 1000 }));
  await expect(cell(page, "A1")).toHaveCount(0);
  await expect(cell(page, "A60")).toBeVisible();
  const [box, below] = [(await tall.boundingBox())!, (await cell(page, "B71").boundingBox())!];
  expect([box.width, box.height]).toEqual([width, height]);
  expect(box.y + box.height).toBe(below.y);
  // 덮인 자리를 누르면 병합 전체가 골라진다.
  const covered = (await cell(page, "A60").boundingBox())!;
  await page.mouse.click(covered.x + covered.width + 100, covered.y + 5);
  await expectRange(page, "B11:C70");
  await expect(tall).toHaveAttribute("aria-rowspan", "60");

  // 왼쪽 경계에 걸친 것.
  await root.evaluate((element) => element.scrollTo({ top: 1300, left: 900 }));
  await expect(cell(page, "E1")).toHaveCount(0);
  const wide = (await cell(page, "E75").boundingBox())!;
  expect(wide.width).toBe((30 * width) / 2);
  expect(wide.y).toBe((await rowHead(page, "75").boundingBox())!.y);
  await root.evaluate((element) => element.scrollTo({ top: element.scrollHeight }));
  await expect(tall).toHaveCount(0);
});

test("C9: 키보드만으로 파일을 열어 고치고, 크기를 바꾸고, 받는다", async ({ page }) => {
  await openDemo(page);
  const input = (name: string) => page.getByRole("spinbutton", { name });

  // 누를 때 기다리기 시작하면 느린 기계에서 가로채기보다 창이 먼저 열린다.
  const chooser = page.waitForEvent("filechooser");
  await walk(page, "Tab", button(page, "파일 열기"));
  await page.keyboard.press("Enter");
  await (await chooser).setFiles(upload(sales));
  await expect(cell(page, "B3")).toHaveText("12,500");

  await walk(page, "Tab", editorBox(page));
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  await expectRange(page, "B3");
  await page.keyboard.press("F2");
  await expect(editorBox(page)).toHaveValue("12500");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Enter");
  await expect(cell(page, "B3")).toHaveText("1,250");
  await expectRange(page, "B4");

  // 고르기만 한 상태의 Tab은 표를 빠져나간다.
  await page.keyboard.press("Shift+Tab");
  await expect(button(page, "소수 줄이기")).toBeFocused();
  await walk(page, "Shift+Tab", button(page, "열 전체 고르기"));
  await page.keyboard.press("Enter");
  await expect(cell(page, "B9")).toHaveAttribute("aria-selected", "true");
  await walk(page, "Tab", input("열 너비(px)"));
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("140");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await cell(page, "B4").boundingBox())!.width).toBe(140);

  await walk(page, "Tab", editorBox(page));
  // B열의 활성 셀은 1행의 병합 제목이 아니라 그 아래 B2다.
  await page.keyboard.press("ArrowDown");
  await expectRange(page, "B3");
  await walk(page, "Shift+Tab", button(page, "행 전체 고르기"));
  await page.keyboard.press("Enter");
  await expectRange(page, "A3:Z3");
  await walk(page, "Tab", input("행 높이(px)"));
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("44");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await cell(page, "B3").boundingBox())!.height).toBe(44);

  const grid = page.getByRole("grid", { name: "판매.xlsx" });
  await expect(grid).toHaveAttribute("aria-rowcount", /^\d+$/);
  await expect(grid.getByRole("gridcell", { name: "1,250", exact: true })).toHaveAttribute("aria-colindex", "3");
  await expect(grid.getByRole("row").filter({ hasText: "사과" })).toHaveAttribute("aria-rowindex", "4");

  // 입력 칸에 포커스가 있어도 브라우저의 접근성 트리에서 활성 셀로 이어진다.
  await walk(page, "Tab", editorBox(page));
  const cdp = await page.context().newCDPSession(page);
  // 트리는 화면보다 늦게 바뀔 수 있어 다시 읽는다.
  const activeCell = async () => {
    const { nodes } = await cdp.send("Accessibility.getFullAXTree");
    const focused = nodes.find(({ role, properties }) => role?.value === "textbox" && properties?.some((property) => property.name === "focused" && property.value.value));
    const active = focused?.properties?.find(({ name }) => name === "activedescendant")?.value.relatedNodes?.[0];
    const target = nodes.find(({ backendDOMNodeId }) => backendDOMNodeId === active?.backendDOMNodeId);
    return [target?.role?.value, target?.name?.value];
  };
  await expect.poll(activeCell).toEqual(["gridcell", "사과"]);

  await walk(page, "Shift+Tab", button(page, "파일 받기"));
  const received = await receive(page, () => page.keyboard.press("Enter"));
  const wanted = await expected(sales, (editor) => {
    core.setCell(editor, core.parseCell("B3")!, "1250");
    core.setColumnWidth(editor, 140, 1);
    core.setRowHeight(editor, 44, 2);
  });
  expect(differences(received, wanted)).toEqual([]);
});

test("빠지는 내용이 있으면 받기 전에 알리고, 못 여는 파일은 열린 문서를 바꾸지 않는다", async ({ page }) => {
  await openDemo(page, dropped);
  let downloads = 0;
  page.on("download", () => downloads++);
  await cell(page, "A2").click();
  await button(page, "파일 받기").click();
  const dialog = page.getByRole("dialog", { name: "받는 파일에서 빠지는 내용이 있습니다" });
  await expect(dialog.getByRole("listitem").filter({ hasText: "차트 2개" })).toHaveCount(1);
  await expect(dialog.getByRole("listitem").filter({ hasText: "매크로 1개" })).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  // 마우스로 버튼을 눌러도 포커스는 표에 남는다.
  await expect(editorBox(page)).toBeFocused();

  await page.locator('input[type="file"]').setInputFiles({ name: "메모.xlsx", mimeType: "text/plain", buffer: Buffer.from("엑셀 아님") });
  await expect(page.getByRole("alert")).toHaveText("xlsx 파일이 아닙니다. Excel에서 xlsx로 저장한 파일을 골라 주세요.");
  await expect(cell(page, "A2")).toHaveText("가");
  expect(downloads).toBe(0);

  await button(page, "파일 받기").click();
  const received = await receive(page, () => dialog.getByRole("button", { name: "그래도 받기" }).click());
  expect(core.getSheets(received).map(({ name }) => name)).toEqual(["데이터", "숨김"]);
});

test("편집 중에 붙인 글자는 끝의 줄바꿈을 떼고, 브라우저의 실행 취소는 값을 지우지 않는다", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openDemo(page, sales);
  await page.evaluate(() => navigator.clipboard.writeText("사과\r\n"));
  await cell(page, "A4").click();
  await page.keyboard.press("F2");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("ControlOrMeta+v");
  await expect(editorBox(page)).toHaveValue("사과");
  // 붙인 것도 편집 안에서 물릴 수 있다.
  await page.keyboard.press("ControlOrMeta+z");
  await expect(editorBox(page)).toHaveValue("배");
  await page.keyboard.press("Escape");

  // 실수로 친 글자를 물리면 편집을 연 적이 없는 것이다.
  await page.keyboard.type("x");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(editorBox(page)).not.toHaveAttribute("data-editing");
  await expect(cell(page, "A4")).toHaveText("배");

  // 메뉴의 실행 취소는 키 없이 온다.
  await page.keyboard.type("나무");
  await page.keyboard.press("Enter");
  await page.evaluate(() => document.execCommand("undo"));
  await expect(cell(page, "A4")).toHaveText("배");
  await expect(editorBox(page)).not.toHaveAttribute("data-editing");
  await expect(cell(page, "A5")).toHaveText("감");
  await expect(button(page, "다시 실행")).toBeEnabled();
});

test("거절된 글자가 남아 있으면 받지 않고, 줄을 고르는 버튼은 포커스를 표에 둔다", async ({ page }) => {
  await openDemo(page, sales);
  let downloads = 0;
  page.on("download", () => downloads++);
  await cell(page, "A4").click();
  await page.keyboard.insertText("가".repeat(32_768));
  await button(page, "파일 받기").click();
  await expect(page.getByRole("alert")).toHaveText("한 칸에는 32,767자까지 넣을 수 있습니다.");
  // 다른 명령도 돌지 않는다. 돌면 글자를 고칠 칸이 옮겨 갈 수 있다.
  await button(page, "행 지우기").click();
  await expect(page.getByRole("alert")).toHaveText("한 칸에는 32,767자까지 넣을 수 있습니다.");
  await expect(cell(page, "A5")).toHaveText("감");
  await page.keyboard.press("Escape");
  expect(downloads).toBe(0);
  await receive(page);

  await cell(page, "B3").click();
  await button(page, "행 전체 고르기").click();
  await expectRange(page, "A3:Z3");
  await page.keyboard.press("Delete");
  await expect(cell(page, "A3")).toHaveText("");
});

test("앱의 CSS가 달라도 누른 칸이 골라지고, 포커스가 표에 있는지 보인다", async ({ page }) => {
  await openDemo(page, sales);
  await page.addStyleTag({
    content: `body { direction: rtl; } .spreadsheet-grid { zoom: 1.5; --sheet-resizer-size: 24px; }
      textarea { min-height: 80px; border-radius: 8px; } textarea:focus { padding: 12px; border: 2px solid; box-shadow: 0 0 0 4px red; }`,
  });
  const press = async (target: Locator) => {
    const { x, y, width, height } = (await target.boundingBox())!;
    await page.mouse.click(x + width / 2, y + height / 2);
  };
  await press(cell(page, "C5"));
  await expectRange(page, "C5");
  const active = page.locator(".sheet-active");
  await expect(active).toHaveCSS("border-top-width", "2px");
  await page.keyboard.type("1");
  expect(await editorBox(page).boundingBox()).toEqual(await cell(page, "C5").boundingBox());
  await expect(editorBox(page)).toHaveCSS("box-shadow", "none");
  await page.keyboard.press("Escape");
  // 경계의 누르는 영역이 넓어도 머리글을 누를 자리가 남는다.
  await press(rowHead(page, "5"));
  await expectRange(page, "A5:Z5");
  await button(page, "복사").focus();
  await expect(active).not.toHaveCSS("border-top-width", "2px");
});
