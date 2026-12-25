import { describe, expect, it } from "vitest";
import { cellName, columnName, MAX_COLS, MAX_ROWS, parseCell, parseRange, rangeName } from "./address";

describe("A1 주소", () => {
  it.each([
    [0, "A"],
    [25, "Z"],
    [26, "AA"],
    [51, "AZ"],
    [52, "BA"],
    [701, "ZZ"],
    [702, "AAA"],
    [MAX_COLS - 1, "XFD"],
  ])("열 %i는 %s", (col, name) => {
    expect(columnName(col)).toBe(name);
  });

  it("모든 열 이름이 번호로 되돌아온다", () => {
    for (let col = 0; col < MAX_COLS; col++) expect(parseCell(`${columnName(col)}1`)?.col).toBe(col);
  });

  it("칸 이름과 번호가 오간다", () => {
    expect(cellName({ row: 9, col: 27 })).toBe("AB10");
    expect(parseCell("AB10")).toEqual({ row: 9, col: 27 });
    expect(parseCell(`XFD${MAX_ROWS}`)).toEqual({ row: MAX_ROWS - 1, col: MAX_COLS - 1 });
  });

  it.each(["", "A", "1", "A0", "A01", "a1", "$A$1", "A1 ", "A-1", "XFE1", "AAAA1", `A${MAX_ROWS + 1}`, "A99999999"])(
    "주소가 아니거나 한계 밖인 %j는 null",
    (text) => {
      expect(parseCell(text)).toBeNull();
    },
  );

  it("범위를 읽고 쓴다", () => {
    expect(parseRange("B2:D5")).toEqual({ r1: 1, c1: 1, r2: 4, c2: 3 });
    expect(parseRange("D2:B5")).toEqual({ r1: 1, c1: 1, r2: 4, c2: 3 });
    expect(parseRange("C3")).toEqual({ r1: 2, c1: 2, r2: 2, c2: 2 });
    expect(rangeName({ r1: 1, c1: 1, r2: 4, c2: 3 })).toBe("B2:D5");
    expect(rangeName({ r1: 2, c1: 2, r2: 2, c2: 2 })).toBe("C3");
    for (const bad of ["", ":", "A1:", ":A1", "A:B", "1:2", "A1:B2:C3"]) expect(parseRange(bad)).toBeNull();
  });
});
