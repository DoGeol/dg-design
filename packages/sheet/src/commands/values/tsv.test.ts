import { describe, expect, it } from "vitest";
import { formatTsv, parseTsv } from "./tsv";

describe("탭과 줄바꿈으로 나눈 글자", () => {
  it("탭·줄바꿈·따옴표가 든 칸만 감싼다", () => {
    expect(formatTsv([["가", "1,234", ""], ["줄\n바꿈", "탭\t", '5" 관']])).toBe('가\t1,234\t\n"줄\n바꿈"\t"탭\t"\t"5"" 관"');
  });

  it("만든 글자를 읽으면 처음과 같다", () => {
    const rows = [
      ['"', '""', '"가"', 'a"b'],
      ["\n", "\t", '"\n"\t"', ""],
      ["", " 앞뒤 ", "끝\n", "한글 😀"],
    ];
    expect(parseTsv(formatTsv(rows))).toEqual(rows);
  });

  it.each<[string, string, string[][]]>([
    ["Excel은 CRLF로 나누고 끝에 하나를 더 싣는다", '가\t나\r\n"첫\n둘"\t\r\n', [["가", "나"], ["첫\n둘", ""]]],
    ["끝의 줄바꿈은 하나만 뗀다", "가\n\n", [["가"], [""]]],
    ["줄마다 칸 수가 다르다", "가\n나\t다", [["가"], ["나", "다"]]],
    ["닫지 않은 따옴표는 글자다", '"가\t나\n다', [['"가', "나"], ["다"]]],
    ["닫은 뒤에 글자가 있으면 글자다", '"가" 나\t다', [['"가" 나', "다"]]],
    ["빈 따옴표는 빈 칸이다", '""\t1', [["", "1"]]],
    ["빈 글자는 빈 칸 하나다", "", [[""]]],
  ])("%s", (_, text, rows) => expect(parseTsv(text)).toEqual(rows));
});
