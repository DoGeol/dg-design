import { expect, it } from "vitest";
import { builtinFormat, builtinId, describeFormat } from "./builtin";
import { formatValue } from "./format";
import { parseFormat } from "./parse";

it("내장 번호를 형식 코드로 바꾼다", () => {
  expect(builtinFormat(0)).toBe("General");
  expect(builtinFormat(4)).toBe("#,##0.00");
  expect(builtinFormat(14)).toBe("yyyy-mm-dd");
  expect(builtinFormat(31)).toBe("yyyy-mm-dd");
  expect(builtinFormat(58)).toBe("yyyy-mm-dd");
  expect(formatValue(0.5625, builtinFormat(32)!, false)).toBe("13시 30분");

  expect(builtinFormat(23)).toBeUndefined();
  expect(builtinFormat(164)).toBeUndefined();
});

it("내장 형식은 모두 해석한다", () => {
  const codes = Array.from({ length: 164 }, (_, id) => builtinFormat(id)).filter((code) => code !== undefined);
  expect(codes).toHaveLength(53);
  expect(codes.filter((code) => !parseFormat(code))).toEqual([]);
  expect(formatValue(-1234.5, builtinFormat(40)!, false)).toBe("(1,234.50)");
  expect(formatValue(46000.75, builtinFormat(22)!, false)).toBe("2025-12-09 18:00");
});

it("통화와 회계의 내장 번호는 기호 없이 쉼표와 자릿수를 보인다", () => {
  const shown = (id: number, value: number) => formatValue(value, builtinFormat(id)!, false);
  expect([5, 6, 7, 8].map((id) => shown(id, -1234567))).toEqual(["-1,234,567", "-1,234,567", "-1,234,567.00", "-1,234,567.00"]);
  expect([41, 42, 43, 44].map((id) => shown(id, -1234567).trim())).toEqual(["-1,234,567", "-1,234,567", "-1,234,567.00", "-1,234,567.00"]);
  expect([shown(41, 0).trim(), shown(43, 0).trim(), shown(43, 1.5).trim()]).toEqual(["-", "-", "1.50"]);
  expect(describeFormat(builtinFormat(44)!)).toEqual({ kind: "number", decimals: 2, comma: true });
});

it("형식 코드로 내장 번호를 고른다. 로캘을 타는 번호는 고르지 않는다", () => {
  expect(["General", "0", "0.00", "#,##0", "#,##0.00", "0%", "0.00%", "@"].map(builtinId)).toEqual([0, 1, 2, 3, 4, 9, 10, 49]);
  expect(builtinId("yyyy-mm-dd")).toBeUndefined();
  expect(builtinId("0.000")).toBeUndefined();
});

it.each([
  ["General", "general", 0, false],
  ["", "general", 0, false],
  ["0", "number", 0, false],
  ["#,##0.00", "number", 2, true],
  ["#,##0.00_);(#,##0.0)", "number", 2, true],
  ['"₩"#,##0', "number", 0, true],
  ["0.0%", "percent", 1, false],
  ["yyyy-mm-dd;@", "date", 0, false],
  ["[h]:mm:ss", "date", 0, false],
  ['"d"0', "number", 0, false],
  ["@", "text", 0, false],
  ['"<"@">"', "other", 0, false],
  ["0.00E+00", "other", 2, false],
  ["#,##0,", "other", 0, true],
  ['General"원"', "other", 0, false],
  ["# ?/?", "other", 0, false],
  ["[>100]0.0;0", "other", 0, false],
])("describeFormat(%j)", (code, kind, decimals, comma) => {
  expect(describeFormat(code)).toEqual({ kind, decimals, comma });
});
