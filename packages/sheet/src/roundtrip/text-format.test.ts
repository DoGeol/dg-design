import { expect, it } from "vitest";
import { createEditor, getFormat, getSheets, getValues, loadWorkbook, readXlsx, setCell, setFormat, writeXlsx } from "../core";

const CODES = ["1,234", "1e5", "2.50", "007", "25%"];
const column = { r1: 0, c1: 0, r2: CODES.length - 1, c2: 0 };

it("글자 형식을 준 칸은 저장하고 다시 읽어도 적은 그대로다", async () => {
  const editor = createEditor();
  expect(setFormat(editor, { numberFormat: { kind: "text" } }, column)).toEqual({ ok: true });
  CODES.forEach((code, row) => setCell(editor, { row, col: 0 }, code));

  const saved = await writeXlsx(editor.workbook);
  if (!saved.ok) throw new Error(saved.code);
  const opened = await readXlsx(saved.blob);
  if (!opened.ok) throw new Error(opened.code);
  loadWorkbook(editor, opened.workbook);

  const values = () => getValues(editor.workbook, getSheets(editor.workbook)[0]!.id, column).flat();
  expect(values()).toEqual(CODES);
  expect(getFormat(editor, { row: 0, col: 0 }).numberFormat).toEqual({ kind: "text", decimals: 0, comma: false, code: "@" });
  // 다시 연 파일에서도 이어서 글자로 적힌다.
  setCell(editor, { row: 0, col: 0 }, "5,678");
  expect(values()[0]).toBe("5,678");
});
