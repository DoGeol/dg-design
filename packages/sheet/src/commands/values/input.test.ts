import { describe, expect, it } from "vitest";
import { createEditor } from "../../editor/editor";
import { canUndo, undo } from "../../editor/history";
import { cellFormat, cellText, cellValue } from "../../editor/cell-read";
import { ERROR_NAMES, KIND, readCell, writeCell } from "../../model/column-store";
import type { NumberFormatSpec } from "../../model/types";
import { addString } from "../../model/workbook";
import { createWorkbook } from "../../styles/create-workbook";
import { derive } from "../../styles/derive";
import { DEFAULT_STYLES, parseStyles } from "../../styles/parse";
import { editText } from "./input";
import { setCell } from "./set-cell";

const A1 = { row: 0, col: 0 };

function start(spec?: NumberFormatSpec, date1904 = false) {
  const workbook = createWorkbook();
  workbook.date1904 = date1904;
  const sheet = workbook.sheets[0]!;
  const s = spec ? derive(workbook.styles, 0, { numberFormat: spec })! : 0;
  sheet.cols[0] = { v: new Float64Array(100), k: new Uint8Array(100), s: new Uint16Array(100).fill(s) };
  return { editor: createEditor(workbook), workbook, sheet, s };
}

/** A열에 형식 코드를 건 문서. 명령으로 줄 수 없는 형식은 파일에서 온다. */
function startIn(code: string) {
  const { workbook, sheet } = start();
  workbook.styles = parseStyles(
    DEFAULT_STYLES.replace("<fonts", `<numFmts count="1"><numFmt numFmtId="200" formatCode="${code}"/></numFmts><fonts`).replace(
      "</cellXfs>",
      `<xf numFmtId="200" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs>`,
    ),
    null,
  );
  sheet.colFormat[0] = 1;
  return { editor: createEditor(workbook), workbook, sheet };
}

function typed(input: string, spec?: NumberFormatSpec, date1904?: boolean) {
  const { editor, workbook, sheet } = start(spec, date1904);
  expect(setCell(editor, A1, input)).toEqual({ ok: true });
  return [cellValue(workbook, sheet, 0, 0), cellText(workbook, sheet, 0, 0)];
}

describe("친 글자", () => {
  it.each<[string, number]>([
    ["0", 0],
    ["-12.50", -12.5],
    ["1.5e3", 1500],
    ["1E-7", 1e-7],
    ["1,234,567.5", 1234567.5],
    ["-1,234", -1234],
    ["123456789012345", 123456789012345],
    ["0.000123456789012345", 0.000123456789012345],
    // 회계 형식의 칸을 복사하면 앞뒤에 공백이 붙어 온다
    [" 1,234,567 ", 1234567],
  ])("%s는 숫자다", (input, value) => expect(typed(input)[0]).toBe(value));

  it.each([
    "=1+1",
    "TRUE",
    "007",
    "00",
    "+5",
    ".5",
    "5.",
    "1,23",
    "1234,567",
    "0,123",
    "1234567890123456",
    "1.234567890123456",
    // 담을 수 없는 수. 무한대나 0으로 바뀌면 안 된다
    "1e999",
    "1e-999",
    "%",
    "2026-12-24",
    "<b>굵게</b>",
    " ",
    " 007 ",
  ])("%s는 글자다", (input) => expect(typed(input)).toEqual([input, input]));

  it.each<[string, number, string]>([
    ["25%", 0.25, "25%"],
    ["-1,234.50%", -12.345, "-1234.50%"],
    // 100으로 나누면 0.011000000000000001이다
    ["1.1%", 0.011, "1.1%"],
  ])("일반 형식의 칸에 친 %s는 퍼센트 서식까지 준다", (input, value, text) => expect(typed(input)).toEqual([value, text]));

  it("다른 형식의 칸에 친 퍼센트는 서식을 두고 값만 넣는다", () => {
    expect(typed("25%", { kind: "number", decimals: 2, comma: false })).toEqual([0.25, "0.25"]);
  });

  it.each<[string, Date]>([
    ["2026-12-24", new Date(2026, 11, 24)],
    ["2026/12/24", new Date(2026, 11, 24)],
    ["2026-12-24 09:05", new Date(2026, 11, 24, 9, 5)],
    ["2026-12-24 23:59:59", new Date(2026, 11, 24, 23, 59, 59)],
  ])("날짜 형식의 칸에 친 %s는 날짜다", (input, value) => {
    expect(typed(input, { kind: "date" })).toEqual([value, "2026-12-24"]);
    expect(typed(input, { kind: "date" }, true)[0]).toEqual(value);
  });

  it.each(["2026-02-30", "2026-12/24", "2026-12-24 24:00", "2026-12-24 10:60", "1899-12-30", "26-12-24"])(
    "날짜 형식의 칸에 친 %s는 글자다",
    (input) => expect(typed(input, { kind: "date" })[0]).toBe(input),
  );

  it.each<[code: string, input: string, value: number, text: string]>([
    ["h:mm", "14:00", 14 / 24, "14:00"],
    ["h:mm:ss", " 9:05:30 ", 32_730 / 86_400, "9:05:30"],
    ["[h]:mm", "25:30", 1.0625, "25:30"],
  ])("시각만 보이는 %s 칸에 친 %s는 시각이다", (code, input, value, text) => {
    const { editor, workbook, sheet } = startIn(code);
    setCell(editor, A1, input);
    expect(readCell(sheet, 0, 0)).toMatchObject({ k: KIND.number, v: value });
    expect(cellText(workbook, sheet, 0, 0)).toBe(text);
  });

  it.each([
    ["h:mm", "25:30"],
    ["h:mm", "14:60"],
    // 1900년 1월 0일이나 다른 시각으로 보이게 된다
    ["yyyy-mm-dd", "14:00"],
    ["yyyy-mm-dd h:mm", "14:00"],
    ["mm:ss", "05:30"],
    // 글자 형식은 친 그대로 지킨다
    ["@", "2.50"],
    ["@", "25%"],
    ["@", " 5"],
  ])("%s 칸에 친 %s는 글자다", (code, input) => {
    const { editor, workbook, sheet } = startIn(code);
    setCell(editor, A1, input);
    expect([cellValue(workbook, sheet, 0, 0), cellText(workbook, sheet, 0, 0)]).toEqual([input, input]);
  });

  it("칸 안의 줄바꿈은 LF로 넣는다", () => expect(typed("가\r\n나\r다")[0]).toBe("가\n나\n다"));
});

describe("편집 글자를 그대로 넣으면 문서와 기록이 바뀌지 않는다", () => {
  it.each<[string, number, number, string, NumberFormatSpec?]>([
    ["17자리 소수", KIND.number, 0.1 + 0.2, "0.30000000000000004"],
    ["나눗셈 결과", KIND.number, 2 / 3, "0.6666666666666666", { kind: "number", decimals: 2, comma: true }],
    ["큰 수", KIND.number, 1e21, "1e+21"],
    ["참", KIND.boolean, 1, "TRUE"],
    ["거짓", KIND.boolean, 0, "FALSE"],
    ["오류", KIND.error, ERROR_NAMES.indexOf("#N/A"), "#N/A"],
    ["날짜", KIND.number, 46380, "2026-12-24", { kind: "date" }],
    ["시간 든 날짜", KIND.number, 46380.123456789, "2026-12-24 02:57:47", { kind: "date" }],
    ["달력에 없는 날", KIND.number, 60, "1900-02-29", { kind: "date" }],
    ["날짜로 못 읽는 수", KIND.number, -1.5, "-1.5", { kind: "date" }],
    ["빈 칸", KIND.empty, 0, "", { kind: "date" }],
  ])("%s", (_, k, v, expected, spec) => {
    const { editor, workbook, sheet, s } = start(spec);
    writeCell(sheet, 0, 0, k, v, s);
    expect(editText(workbook, sheet, 0, 0)).toBe(expected);
    expect(setCell(editor, A1, expected)).toEqual({ ok: true });
    expect(readCell(sheet, 0, 0)).toEqual({ k, v, s });
    expect(canUndo(editor)).toBe(false);
  });

  it("CR이 든 글자와 리치 글자. 입력 칸은 CR을 LF로 바꿔 돌려준다", () => {
    const { editor, workbook, sheet } = start();
    const id = addString(workbook, "가\r\n나");
    workbook.richStrings.set(id, "<t>가</t>");
    writeCell(sheet, 0, 0, KIND.text, id, 0);
    expect(editText(workbook, sheet, 0, 0)).toBe("가\n나");
    setCell(editor, A1, "가\n나");
    expect(readCell(sheet, 0, 0).v).toBe(id);
    expect(canUndo(editor)).toBe(false);
  });
});

describe("setCell", () => {
  it("서식이 걸린 열의 빈 칸은 그 서식을 물려받고, 비우면 다시 물려받는다", () => {
    const { editor, workbook, sheet } = start();
    const bold = derive(workbook.styles, 0, { bold: true })!;
    sheet.colFormat[3] = bold;
    const cell = { row: 2, col: 3 };
    setCell(editor, cell, "10%");
    expect(cellFormat(workbook, sheet, 2, 3)).toMatchObject({ bold: true, numberFormat: { kind: "percent" } });
    undo(editor);
    setCell(editor, cell, "글자");
    expect(readCell(sheet, 2, 3).s).toBe(bold);
    setCell(editor, cell, "");
    expect(readCell(sheet, 2, 3)).toEqual({ k: 0, v: 0, s: 0 });
    expect(cellFormat(workbook, sheet, 2, 3).bold).toBe(true);
  });

  it("병합에 덮인 칸에 넣으면 왼쪽 위 칸으로 간다", () => {
    const { editor, sheet } = start();
    sheet.merges.push({ r1: 1, c1: 1, r2: 3, c2: 2 });
    setCell(editor, { row: 3, col: 2 }, "7");
    expect([readCell(sheet, 1, 1).v, readCell(sheet, 3, 2).k]).toEqual([7, KIND.empty]);
  });

  it("할 수 없으면 문서와 기록을 두고 이유를 준다", () => {
    const { editor, sheet } = start();
    const before = structuredClone(sheet);
    const long = "가".repeat(32_768);
    expect(setCell(editor, A1, long)).toEqual({ ok: false, code: "text-too-long" });
    for (const cell of [{ row: 100, col: 0 }, { row: 0, col: 26 }, { row: -1, col: 0 }, { row: 0.5, col: 0 }, { row: NaN, col: 0 }])
      expect(setCell(editor, cell, "1")).toEqual({ ok: false, code: "out-of-range" });
    expect(sheet).toEqual(before);
    expect(canUndo(editor)).toBe(false);
    expect(setCell(editor, A1, long.slice(1))).toEqual({ ok: true });
  });
});
