import { describe, expect, it } from "vitest";
import { checkWorkbook, MAX_TEXT_LENGTH, sheetNameError } from "./check";
import { KIND, writeCell } from "./column-store";
import { createSheet } from "./sheet";

describe("시트 이름", () => {
  it.each(["A", "가".repeat(31), "it's", "값 & <1> \"따옴표\"", "2026-12", " ", "a.b,c;d!"])("%j는 된다", (name) => {
    expect(sheetNameError(name, ["다른 시트"])).toBeNull();
  });

  it.each(["", "가".repeat(32), "a:b", "a\\b", "a/b", "a?b", "a*b", "a[b", "a]b", "'a", "a'", "'"])(
    "%j는 쓸 수 없다",
    (name) => {
      expect(sheetNameError(name, [])).toBe("invalid-sheet-name");
    },
  );

  it("대소문자만 다른 이름도 겹친 것이다", () => {
    expect(sheetNameError("DATA", ["요약", "data"])).toBe("duplicate-sheet-name");
    expect(sheetNameError("data2", ["요약", "data"])).toBeNull();
  });
});

describe("문서 검사", () => {
  const document = (...names: string[]) => ({ sheets: names.map((name) => createSheet(name)), strings: ["가"] });

  it("멀쩡한 문서는 걸리지 않는다", () => {
    const doc = document("하나", "둘");
    doc.strings.push("가".repeat(MAX_TEXT_LENGTH));
    doc.sheets[0]!.merges.push({ r1: 0, c1: 0, r2: 1, c2: 1 });
    writeCell(doc.sheets[1]!, 0, 0, KIND.number, -1e308, 0);
    expect(checkWorkbook(doc)).toBeNull();
  });

  it("규칙 밖 이름과 겹친 이름을 찾는다", () => {
    expect(checkWorkbook(document("하나", "a/b"))).toBe("sheet-name");
    expect(checkWorkbook(document("Data", "요약", "data"))).toBe("sheet-name");
  });

  it("뒤 시트의 겹친 병합을 찾는다", () => {
    const doc = document("하나", "둘");
    doc.sheets[1]!.merges.push({ r1: 0, c1: 0, r2: 1, c2: 1 }, { r1: 1, c1: 1, r2: 2, c2: 2 });
    expect(checkWorkbook(doc)).toBe("merge-overlap");
  });

  it("한계를 한 글자 넘은 글자를 찾는다", () => {
    const doc = document("하나");
    doc.strings.push("가".repeat(MAX_TEXT_LENGTH + 1));
    expect(checkWorkbook(doc)).toBe("text-too-long");
  });

  it.each([Infinity, -Infinity, NaN])("숫자 칸의 %d를 찾는다", (value) => {
    const doc = document("하나", "둘");
    writeCell(doc.sheets[1]!, 99, 25, KIND.number, value, 0);
    expect(checkWorkbook(doc)).toBe("non-finite");
  });
});
