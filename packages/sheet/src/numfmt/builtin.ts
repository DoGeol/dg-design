import { parseFormat } from "./parse";

export interface FormatInfo {
  kind: "general" | "number" | "percent" | "date" | "text" | "other";
  decimals: number;
  comma: boolean;
}

const ACCOUNTING = '_-* #,##0_-;\\-* #,##0_-;_-* "-"_-;_-@_-';
const ACCOUNTING_2 = '_-* #,##0.00_-;\\-* #,##0.00_-;_-* "-"??_-;_-@_-';

const BUILTIN: Record<number, string> = {
  0: "General", 1: "0", 2: "0.00", 3: "#,##0", 4: "#,##0.00",
  // 5~8, 42, 44는 통화다. 기호는 만든 로캘에 달렸는데 파일에 없어, 틀린 통화를 보이지 않게 숫자만 보인다.
  5: "#,##0;-#,##0", 6: "#,##0;[Red]-#,##0", 7: "#,##0.00;-#,##0.00", 8: "#,##0.00;[Red]-#,##0.00",
  9: "0%", 10: "0.00%", 11: "0.00E+00",
  14: "yyyy-mm-dd", 15: "d-mmm-yy", 16: "d-mmm", 17: "mmm-yy",
  18: "h:mm AM/PM", 19: "h:mm:ss AM/PM", 20: "h:mm", 21: "h:mm:ss", 22: "yyyy-mm-dd h:mm",
  37: "#,##0 ;(#,##0)", 38: "#,##0 ;[Red](#,##0)", 39: "#,##0.00;(#,##0.00)", 40: "#,##0.00;[Red](#,##0.00)",
  41: ACCOUNTING, 42: ACCOUNTING, 43: ACCOUNTING_2, 44: ACCOUNTING_2,
  45: "mm:ss", 46: "[h]:mm:ss", 47: "mm:ss.0", 48: "##0.0E+0", 49: "@",
};

/** 파일에 코드가 적히지 않는 내장 번호의 형식 코드. 모르는 번호이면 undefined. */
export function builtinFormat(id: number): string | undefined {
  // 27~36, 50~58은 로캘마다 모양이 다른 날짜 자리다. 한국어에서 32·33은 시각이라 날짜로 보이면 1900년이 된다.
  if (id === 32) return 'h"시" mm"분"';
  if (id === 33) return 'h"시" mm"분" ss"초"';
  if ((id >= 27 && id <= 36) || (id >= 50 && id <= 58)) return "yyyy-mm-dd";
  return BUILTIN[id];
}

/** 형식 코드에 맞는 내장 번호. 어느 로캘에서나 모양이 같은 번호만 준다. 없으면 undefined(사용자 형식으로 만든다). */
export function builtinId(code: string): number | undefined {
  return [0, 1, 2, 3, 4, 9, 10, 49].find((id) => BUILTIN[id] === code);
}

/** 형식 코드의 종류·자릿수·쉼표. 첫 구역을 본다. 통화처럼 글자가 붙어도 숫자다. */
export function describeFormat(code: string): FormatInfo {
  const section = parseFormat(code)?.numbers[0];
  const pattern = section?.number;
  let kind: FormatInfo["kind"] = "other";
  if (code === "@") kind = "text";
  else if (section?.kind === "date") kind = "date";
  else if (section?.kind === "general" && section.tokens.length === 1) kind = "general";
  else if (section?.percent && pattern) kind = "percent";
  else if (pattern && !pattern.exponentDigits && section.shift === 0) kind = "number";
  return { kind, decimals: pattern?.fraction.length ?? 0, comma: pattern?.comma ?? false };
}

/** 시각만 보이는 형식인가. `elapsed`는 하루를 넘는 시간도 그대로 보이는 `[h]`다. 날짜도 보이거나 시가 없으면(`mm:ss`) null. */
export function timeKind(code: string): "clock" | "elapsed" | null {
  const parts = parseFormat(code)?.numbers[0]?.tokens.map((token) => (token.type === "date" ? token.part : "")) ?? [];
  if (parts.some((part) => ["y", "m", "d", "aaa"].includes(part))) return null;
  return parts.includes("[h]") ? "elapsed" : parts.includes("h") ? "clock" : null;
}
