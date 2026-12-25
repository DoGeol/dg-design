import { expect, it } from "vitest";
import { dateToSerial, serialToDate } from "./date";

it.each([false, true])("일련번호 → 달력 → 일련번호가 같다 (1904: %s)", (date1904) => {
  const last = date1904 ? 2_957_003 : 2_958_465;
  const serials = [...Array.from({ length: 1000 }, (_, i) => i), ...Array.from({ length: 1000 }, (_, i) => last - i * 2900)];
  const back = serials.map((serial) => {
    const { year, month, day } = serialToDate(serial, date1904)!;
    return dateToSerial(year, month, day, date1904);
  });
  expect(back).toEqual(serials);
});

it("알려진 날", () => {
  expect(dateToSerial(1900, 1, 1, false)).toBe(1);
  expect(dateToSerial(1900, 2, 29, false)).toBe(60);
  expect(dateToSerial(1900, 3, 1, false)).toBe(61);
  expect(dateToSerial(2025, 12, 9, false)).toBe(46000);
  expect(dateToSerial(1904, 1, 1, true)).toBe(0);
});

it("없는 날과 나타낼 수 없는 해는 null", () => {
  expect(dateToSerial(2026, 2, 29, false)).toBeNull();
  expect(dateToSerial(2026, 13, 1, false)).toBeNull();
  expect(dateToSerial(1900, 2, 30, false)).toBeNull();
  expect(dateToSerial(1899, 12, 31, false)).toBeNull();
  expect(dateToSerial(1903, 12, 31, true)).toBeNull();
  expect(dateToSerial(26, 1, 1, false)).toBeNull();
  expect(dateToSerial(10000, 1, 1, false)).toBeNull();
  expect(serialToDate(-0.5, false)).toBeNull();
  expect(serialToDate(2_958_465.9999999, false)).toBeNull();
  expect(serialToDate(NaN, false)).toBeNull();
});

it("시각은 초에서 반올림한다", () => {
  expect(serialToDate(46000 + 0.1, false)).toMatchObject({ hour: 2, minute: 24, second: 0 });
  expect(serialToDate(46000.99999999, false)).toMatchObject({ day: 10, hour: 0, minute: 0, second: 0 });
  expect(serialToDate(1 / 86400 / 4, false, 2)).toMatchObject({ second: 0, fraction: 25 });
});
