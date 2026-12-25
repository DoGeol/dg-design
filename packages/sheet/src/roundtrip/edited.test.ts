import { describe, expect, it } from "vitest";
import { parseCell } from "../model/address";
import { ERROR_NAMES, KIND, cutColumns, cutRows, putColumns, putRows, readCell, writeCell } from "../model/column-store";
import { createSheet, formatIdAt } from "../model/sheet";
import type { FormatPatch, Workbook } from "../model/types";
import { formatValue } from "../numfmt/format";
import { derive } from "../styles/derive";
import { resolveFormat } from "../styles/resolve";
import { READABLE } from "../testing/fixtures";
import { type Parts, zipFixture } from "../testing/zip-fixture";
import { open, roundTrip, save } from "./round-trip";
import { putText, sampleBook } from "./sample-book";
import { differences } from "./same-document";

// 명령 함수가 없는 단계라 문서 모델을 바로 고친다. 명령의 왕복은 명령 태스크가 더한다.

const place = (ref: string) => {
  const { row, col } = parseCell(ref)!;
  return [row, col] as const;
};

/** 화면에 보일 글자. */
function shown(workbook: Workbook, ref: string, index = 0): string {
  const sheet = workbook.sheets[index]!;
  const { k, v } = readCell(sheet, ...place(ref));
  if (k === KIND.empty) return "";
  if (k === KIND.error) return ERROR_NAMES[v]!;
  const value = k === KIND.text ? workbook.strings[v]! : k === KIND.boolean ? v === 1 : v;
  return formatValue(value, formatOf(workbook, ref, index).numberFormat.code, workbook.date1904);
}

const formatOf = (workbook: Workbook, ref: string, index = 0) =>
  resolveFormat(workbook.styles, formatIdAt(workbook.sheets[index]!, ...place(ref)));

function setFormat(workbook: Workbook, ref: string, patch: FormatPatch): void {
  const sheet = workbook.sheets[0]!;
  const { k, v, s } = readCell(sheet, ...place(ref));
  writeCell(sheet, ...place(ref), k, v, derive(workbook.styles, s, patch)!);
}

const openParts = (parts: Parts) => open(zipFixture(parts));
const stylesOf = (parts: Parts) => String(parts["xl/styles.xml"]);

describe("고친 뒤 받은 파일을 다시 읽으면 화면과 같다", () => {
  it("값", async () => {
    const workbook = await openParts(READABLE.excel2016);
    const sheet = workbook.sheets[0]!;
    putText(workbook, 0, ...place("A2"), " 새 글자\n둘째 줄 ");
    writeCell(sheet, ...place("B2"), KIND.boolean, 0, 0);
    writeCell(sheet, ...place("C2"), KIND.number, 46381, readCell(sheet, ...place("C2")).s);
    writeCell(sheet, ...place("F2"), KIND.empty, 0, 0);
    writeCell(sheet, ...place("G2"), KIND.number, 1234567, readCell(sheet, ...place("G2")).s);
    putText(workbook, 0, 199, 40, "멀리");
    const { again } = await roundTrip(workbook, stylesOf(READABLE.excel2016));
    expect(["A2", "B2", "C2", "D2", "E2", "F2", "G2", "AO200"].map((ref) => shown(again, ref))).toEqual([
      " 새 글자\n둘째 줄 ",
      "FALSE",
      "2026-12-25",
      "12.50%",
      "TRUE",
      "",
      "1,234,567",
      "멀리",
    ]);
  });

  it("고친 리치 칸은 평문이 되고, 고치지 않은 리치 칸은 원문이 남는다", async () => {
    const workbook = await openParts(READABLE.text);
    putText(workbook, 0, ...place("A2"), "합계");
    const { again } = await roundTrip(workbook);
    expect([...again.richStrings.values()]).toEqual([workbook.richStrings.get(8), [...workbook.richStrings.values()].at(-1)]);
    expect([shown(again, "A2"), shown(again, "A9"), shown(again, "B2")]).toEqual(["합계", "두 조각", "안쪽 글자"]);
  });

  it("서식. 원본의 서식 위에 바꾼 것만 바뀐다", async () => {
    const workbook = await openParts(READABLE.excel2016);
    const before = { ...formatOf(workbook, "A1") };
    setFormat(workbook, "A1", { bold: false, color: null, fill: null, horizontal: "right", vertical: "middle", wrap: false });
    setFormat(workbook, "B2", { bold: true, italic: true, underline: true, strike: true, color: "#1550A9", fill: "#FFF2CC" });
    setFormat(workbook, "B2", { numberFormat: { kind: "number", decimals: 1, comma: true } });
    setFormat(workbook, "D2", { numberFormat: { kind: "percent", decimals: 0 } });
    setFormat(workbook, "C2", { numberFormat: { kind: "general" } });
    setFormat(workbook, "G2", { numberFormat: { kind: "date" } });
    // 값이 없는 칸
    setFormat(workbook, "K9", { fill: "#00FF00" });
    workbook.sheets[0]!.rowFormat[4] = derive(workbook.styles, 0, { bold: true })!;
    const { again } = await roundTrip(workbook, stylesOf(READABLE.excel2016));

    // 테두리와 글꼴은 바꿀 수 없지만 남아야 한다
    expect(before.border.left).toBeDefined();
    expect(formatOf(again, "A1")).toEqual({
      ...before,
      bold: false,
      color: null,
      fill: null,
      horizontal: "right",
      vertical: "middle",
      wrap: false,
    });
    expect(formatOf(again, "B2")).toMatchObject({ bold: true, italic: true, underline: true, strike: true, color: "#1550A9", fill: "#FFF2CC" });
    expect(["B2", "D2", "C2"].map((ref) => shown(again, ref))).toEqual(["1,234.5", "13%", "46380"]);
    expect(formatOf(again, "G2").numberFormat.kind).toBe("date");
    expect([formatOf(again, "K9").fill, formatOf(again, "Z5").bold, formatOf(again, "Z6").bold]).toEqual(["#00FF00", true, false]);
  });

  it("행·열 넣기와 지우기, 줄 크기, 병합, 시트", async () => {
    const workbook = await openParts(READABLE.merges);
    const sheet = workbook.sheets[0]!;
    putText(workbook, 0, ...place("A8"), "지울 줄");
    putText(workbook, 0, ...place("A9"), "끝 줄");
    cutRows(sheet, 7, 1);
    putRows(sheet, 5, 2);
    cutColumns(sheet, 4, 3);
    putColumns(sheet, 4, 1);
    sheet.merges.splice(1, 1);
    sheet.merges.push({ r1: 9, c1: 0, r2: 10, c2: 4 });
    sheet.rowHeight[9] = 48.75;
    sheet.colWidth[0] = 22.5;
    sheet.name = "고친 이름";
    const added = createSheet("더한 시트");
    workbook.sheets.unshift(added);
    writeCell(added, 0, 0, KIND.number, 1, 0);

    const { again } = await roundTrip(workbook, stylesOf(READABLE.merges));
    expect(again.sheets.map(({ name }) => name)).toEqual(["더한 시트", "고친 이름"]);
    const second = again.sheets[1]!;
    expect(again.strings).toEqual(["끝 줄"]);
    expect([shown(again, "A10", 1), shown(again, "A1", 1), shown(again, "B5", 1)]).toEqual(["끝 줄", "1", "TRUE"]);
    expect(second.merges).toEqual([
      { r1: 0, c1: 0, r2: 1, c2: 2 },
      { r1: 4, c1: 1, r2: 4, c2: 2 },
      { r1: 9, c1: 0, r2: 10, c2: 4 },
    ]);
    expect([second.rowHeight[9], second.colWidth[0]]).toEqual([48.75, 22.5]);
  });

  it("내용 아래 빈 줄에 준 높이", async () => {
    const workbook = await openParts(READABLE.excel2016);
    const sheet = workbook.sheets[0]!;
    sheet.rowHeight.fill(30, 0, sheet.rowCount);
    const { again } = await roundTrip(workbook);
    expect([again.sheets[0]!.rowCount, again.sheets[0]!.rowHeight[sheet.rowCount - 1]]).toEqual([sheet.rowCount, 30]);
  });

  it("값을 모두 지운 문서", async () => {
    const workbook = await openParts(READABLE.colsRows);
    for (const sheet of workbook.sheets) {
      cutRows(sheet, 0, sheet.rowCount - 1);
      cutColumns(sheet, 0, sheet.colCount - 1);
    }
    await roundTrip(workbook, stylesOf(READABLE.colsRows));
  });
});

it.each(["부르자마자", "쓰는 도중"])("받는 동안 고쳐도 받기를 부른 때의 문서다: %s", { timeout: 30_000 }, async (when) => {
  const build = () => {
    const workbook = sampleBook();
    for (let r = 0; r < 30_000; r++) {
      putText(workbook, 2, r, 0, `고객 ${r}`);
      writeCell(workbook.sheets[2]!, r, 1, KIND.number, r / 7, 0);
    }
    return workbook;
  };
  const workbook = build();
  let edits = 0;
  const edit = () => {
    if (edits++) return;
    const [first, , third] = workbook.sheets;
    const red = derive(workbook.styles, 0, { fill: "#FF0000" })!;
    cutRows(third!, 10, 20_000);
    putColumns(third!, 0, 1);
    putText(workbook, 2, 0, 0, "새 글자", red);
    putText(workbook, 0, 0, 1, "새 글자", red);
    first!.merges.length = 0;
    first!.name = "바뀐 이름";
    first!.colWidth.fill(30);
    workbook.date1904 = false;
    workbook.sheets.reverse();
  };
  const saving = save(workbook, when === "쓰는 도중" ? (fraction) => fraction < 1 && edit() : undefined);
  if (when === "부르자마자") edit();
  const again = await open(await saving);
  expect(edits).toBeGreaterThan(0);
  expect(differences(build(), again)).toEqual([]);
  // 고친 문서도 그대로 받을 수 있다
  await roundTrip(workbook);
});
