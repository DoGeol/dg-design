import { type Page, expect, test } from "@playwright/test";
import * as core from "../../../packages/sheet/src/core";
import { differences } from "../../../packages/sheet/src/roundtrip/same-document";
import { checkPackage } from "../../../packages/sheet/src/testing/check-package";
import { PLAIN_STYLES, book, worksheet } from "../../../packages/sheet/src/testing/fixtures/base";
import { excel2016 } from "../../../packages/sheet/src/testing/fixtures/excel-2016";
import { button, cell, editorBox, expected, openDemo, read, receive, receiveBytes, rowHead, selectRange, walk } from "./spreadsheet-helpers";

const pressed = (page: Page, name: string) => expect(button(page, name)).toHaveAttribute("aria-pressed", "true");
const released = (page: Page, name: string) => expect(button(page, name)).toHaveAttribute("aria-pressed", "false");
const formatOf = (workbook: core.Workbook, name: string) => core.getFormat(core.createEditor(workbook), core.parseCell(name)!);

test("글자 모양·색·정렬을 바꾸면 버튼이 눌리고, 받은 파일에도 남는다", async ({ page }) => {
  await openDemo(page, excel2016);
  // 파일의 서식을 읽어 눌림 상태로 보인다.
  await cell(page, "A1").click();
  for (const name of ["굵게", "기울임", "밑줄", "취소선", "가운데 정렬", "위쪽 맞춤", "줄바꿈", "일반"]) await pressed(page, name);
  for (const name of ["왼쪽 정렬", "세로 가운데 맞춤", "쉼표"]) await released(page, name);

  await selectRange(page, "A2", "B3");
  await released(page, "굵게");
  await pressed(page, "아래쪽 맞춤");
  for (const name of ["굵게", "기울임", "밑줄", "취소선", "오른쪽 정렬", "세로 가운데 맞춤", "줄바꿈"]) {
    await button(page, name).click();
    await pressed(page, name);
  }
  await released(page, "아래쪽 맞춤");
  await page.getByLabel("글자색", { exact: true }).and(page.locator("input")).fill("#1155cc");
  await button(page, "글자색 적용").click();
  await page.getByLabel("배경색", { exact: true }).and(page.locator("input")).fill("#ffee99");
  await button(page, "배경색 적용").click();
  for (const name of ["A2", "B3"]) {
    await expect(cell(page, name)).toHaveCSS("font-weight", "700");
    await expect(cell(page, name)).toHaveCSS("font-style", "italic");
    await expect(cell(page, name)).toHaveCSS("text-decoration-line", "underline line-through");
    await expect(cell(page, name)).toHaveCSS("color", "rgb(17, 85, 204)");
    await expect(cell(page, name)).toHaveCSS("background-color", "rgb(255, 238, 153)");
    await expect(cell(page, name)).toHaveCSS("text-align", "right");
  }
  await expect(cell(page, "C2")).toHaveCSS("font-weight", "400");

  // 다시 누르면 꺼진다. 정렬은 값의 종류를 따르는 기본으로, 색은 기본색으로 돌아간다.
  await cell(page, "B3").click();
  for (const name of ["굵게", "오른쪽 정렬", "줄바꿈"]) {
    await button(page, name).click();
    await released(page, name);
  }
  await button(page, "글자색 지우기").click();
  await button(page, "배경색 지우기").click();

  const bytes = await receiveBytes(page);
  expect(checkPackage(bytes, { sourceStyles: excel2016["xl/styles.xml"] as string })).toEqual([]);
  const received = await read(bytes);
  const common = { italic: true, underline: true, strike: true, vertical: "middle" };
  expect(formatOf(received, "A2")).toMatchObject({ ...common, bold: true, horizontal: "right", wrap: true, color: "#1155CC", fill: "#FFEE99" });
  expect(formatOf(received, "B3")).toMatchObject({ ...common, bold: false, horizontal: "general", wrap: false, color: null, fill: null });
  const wanted = await expected(excel2016, (editor) => {
    const range = core.parseRange("A2:B3")!;
    for (const patch of [{ bold: true }, { italic: true }, { underline: true }, { strike: true }, { horizontal: "right" }, { vertical: "middle" }, { wrap: true }, { color: "#1155cc" }, { fill: "#ffee99" }] satisfies core.FormatPatch[])
      core.setFormat(editor, patch, range);
    const last = core.parseRange("B3:B3")!;
    for (const patch of [{ bold: false }, { horizontal: "general" }, { wrap: false }, { color: null }, { fill: null }] satisfies core.FormatPatch[])
      core.setFormat(editor, patch, last);
  });
  expect(differences(received, wanted)).toEqual([]);
});

test("숫자 표시 형식을 바꾸면 보이는 글자만 바뀌고 값은 그대로다", async ({ page }) => {
  await openDemo(page, excel2016);
  const b2 = cell(page, "B2");
  await b2.click();
  await expect(b2).toHaveText("1234.5");
  // 일반 형식에서는 지금 보이는 자릿수에서 시작한다.
  await button(page, "소수 늘리기").click();
  await expect(b2).toHaveText("1234.50");
  await button(page, "실행 취소").click();
  await button(page, "소수 줄이기").click();
  await expect(b2).toHaveText("1235");
  await button(page, "실행 취소").click();
  await button(page, "쉼표").click();
  await expect(b2).toHaveText("1,235");
  await pressed(page, "쉼표");
  await button(page, "소수 늘리기").click();
  await button(page, "소수 늘리기").click();
  await expect(b2).toHaveText("1,234.50");
  await button(page, "쉼표").click();
  await expect(b2).toHaveText("1234.50");
  await released(page, "쉼표");
  await button(page, "소수 줄이기").click();
  await expect(b2).toHaveText("1234.5");
  await button(page, "퍼센트").click();
  await expect(b2).toHaveText("123450.0%");
  await button(page, "소수 줄이기").click();
  await expect(b2).toHaveText("123450%");
  await pressed(page, "퍼센트");
  await expect(button(page, "소수 줄이기")).toBeDisabled();

  await cell(page, "G2").click();
  await pressed(page, "쉼표");
  await button(page, "일반").click();
  await expect(cell(page, "G2")).toHaveText("-9876543");
  await button(page, "날짜").click();
  await button(page, "실행 취소").click();
  await cell(page, "A3").click();
  await page.keyboard.type("46380");
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowUp");
  await button(page, "날짜").click();
  await expect(cell(page, "A3")).toHaveText("2026-12-24");
  await pressed(page, "날짜");
  // 날짜에는 자릿수가 없다.
  await expect(button(page, "소수 늘리기")).toBeDisabled();
  // 해석하지 못하는 형식은 바꾸기 전까지 그대로 둔다.
  await cell(page, "H2").click();
  for (const name of ["일반", "쉼표", "퍼센트", "날짜"]) await released(page, name);

  const bytes = await receiveBytes(page);
  expect(checkPackage(bytes, { sourceStyles: excel2016["xl/styles.xml"] as string })).toEqual([]);
  const received = await read(bytes);
  const codes = ["B2", "G2", "A3", "H2"].map((name) => formatOf(received, name).numberFormat.code);
  expect(codes).toEqual(["0%", "General", "yyyy-mm-dd", '[>=1000]#\\ ?/?;[Red]"작음"']);
  expect(core.getValues(received, received.sheets[0]!.id, core.parseRange("A2:B3")!)).toEqual([
    ["사과", 1234.5],
    [new Date(2026, 11, 24), 1.0000000000000001e-7],
  ]);
});

test("통화처럼 버튼으로 만들 수 없는 숫자 형식은 자릿수를 바꾸지 않는다", async ({ page }) => {
  const codes = ['"₩"#,##0', "#,##0;[Red]\\-#,##0", "#,##0%"];
  const styles = PLAIN_STYLES.replace(
    "<fonts",
    `<numFmts count="3">${codes.map((code, i) => `<numFmt numFmtId="${164 + i}" formatCode="${code.replaceAll('"', "&quot;")}"/>`).join("")}</numFmts><fonts`,
  ).replace(/<cellXfs.*<\/cellXfs>/, `<cellXfs count="4"><xf/>${codes.map((_, i) => `<xf numFmtId="${164 + i}"/>`).join("")}</cellXfs>`);
  const cells = ["A1", "B1", "C1"].map((ref, i) => `<c r="${ref}" s="${i + 1}"><v>12345</v></c>`);
  await openDemo(page, book({ styles, sheets: [["통화", worksheet(`<sheetData><row r="1">${cells.join("")}</row></sheetData>`)]] }));
  for (const [name, text] of [["A1", "₩12,345"], ["B1", "12,345"], ["C1", "1,234,500%"]] as const) {
    await cell(page, name).click();
    for (const label of ["소수 늘리기", "소수 줄이기"]) {
      await expect(button(page, label)).toBeDisabled();
      await button(page, label).click({ force: true });
    }
    await expect(cell(page, name)).toHaveText(text);
  }
  await expect(button(page, "실행 취소")).toBeDisabled();
});

test("줄 전체의 서식은 빈 칸까지 걸리고, 되돌리면 원본의 서식이다", async ({ page }) => {
  await openDemo(page, excel2016);
  await rowHead(page, "3").click();
  await button(page, "배경색 적용").click();
  for (const name of ["A3", "D3", "J3"]) await expect(cell(page, name)).toHaveCSS("background-color", "rgb(255, 242, 204)");
  await expect(cell(page, "J4")).not.toHaveCSS("background-color", "rgb(255, 242, 204)");
  await button(page, "굵게").click();
  const bold = await receive(page);
  expect(formatOf(bold, "J3")).toMatchObject({ bold: true, fill: "#FFF2CC" });
  expect(formatOf(bold, "C3")).toMatchObject({ bold: true, numberFormat: { kind: "date" } });

  await button(page, "실행 취소").click();
  await button(page, "실행 취소").click();
  await expect(button(page, "실행 취소")).toBeDisabled();
  await released(page, "굵게");
  // 덧붙인 서식 항목은 파일에 남을 수 있어, 문서 전체가 아니라 칸의 서식을 견준다.
  const [received, original] = [await receive(page), await expected(excel2016)];
  for (const name of ["A1", "A3", "B3", "C3", "D3", "J3"]) expect(formatOf(received, name)).toEqual(formatOf(original, name));
  expect(core.getUsedRange(received, received.sheets[0]!.id)).toEqual(core.getUsedRange(original, original.sheets[0]!.id));
});

test("버튼을 눌러도 포커스가 표에 남아 이어서 고르고, 키보드만으로도 서식을 바꾼다", async ({ page }) => {
  await openDemo(page, excel2016);
  await cell(page, "A2").click();
  await button(page, "굵게").click();
  await page.keyboard.press("ArrowDown");
  await released(page, "굵게");
  await page.keyboard.press("ArrowUp");
  await pressed(page, "굵게");

  await walk(page, "Shift+Tab", button(page, "기울임"));
  await page.keyboard.press("Space");
  await pressed(page, "기울임");
  await expect(button(page, "기울임")).toBeFocused();
  await page.keyboard.press("Space");
  await released(page, "기울임");
  await walk(page, "Tab", editorBox(page));
  await page.keyboard.press("ControlOrMeta+z");
  await pressed(page, "기울임");
});
