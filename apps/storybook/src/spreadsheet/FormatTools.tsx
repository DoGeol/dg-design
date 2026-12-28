import type { FormEvent } from "react";
import { type FormatPatch, type NumberFormatSpec, getDisplayTexts, getFormat, getSelection, setFormat } from "@dg-design/sheet";
import type { ToolsProps } from "./StructureTools";

const LETTERS = [
  ["bold", "굵게"],
  ["italic", "기울임"],
  ["underline", "밑줄"],
  ["strike", "취소선"],
] as const;
const HORIZONTAL = [
  ["left", "왼쪽", "왼쪽 정렬"],
  ["center", "가운데", "가운데 정렬"],
  ["right", "오른쪽", "오른쪽 정렬"],
] as const;
const VERTICAL = [
  ["top", "위", "위쪽 맞춤"],
  ["middle", "가운데", "세로 가운데 맞춤"],
  ["bottom", "아래", "아래쪽 맞춤"],
] as const;
const COLORS = [
  ["color", "글자색", "#c00000"],
  ["fill", "배경색", "#fff2cc"],
] as const;

/** 고른 칸의 서식을 바꾸는 버튼. 눌림 상태는 활성 셀의 서식이고, 바꾸기는 고른 범위 전체에 한다. */
export function FormatTools({ editor, run }: ToolsProps) {
  const format = getFormat(editor);
  const { kind, decimals, comma, code } = format.numberFormat;
  const apply = (patch: FormatPatch) => run(() => setFormat(editor, patch));
  const applyNumber = (numberFormat: NumberFormatSpec) => apply({ numberFormat });

  function submitColor(event: FormEvent<HTMLFormElement>, key: "color" | "fill"): void {
    event.preventDefault();
    apply({ [key]: String(new FormData(event.currentTarget).get("color")) });
  }

  // 이 버튼들이 만드는 꼴일 때만 자릿수를 바꾼다. 통화나 날짜의 자릿수를 바꾸면 그 형식을 잃는다.
  const canSetDecimals = /^(General|(#,##)?0(\.0+)?|0(\.0+)?%)$/.test(code);
  // 일반 형식에는 정해진 자릿수가 없어 지금 보이는 글자에서 센다.
  function shownDecimals(): number {
    if (kind !== "general") return decimals;
    const { sheetId, active } = getSelection(editor);
    const range = { r1: active.row, c1: active.col, r2: active.row, c2: active.col };
    const text = getDisplayTexts(editor.workbook, sheetId, range)[0]![0]!;
    return /^-?\d+\.(\d+)$/.exec(text)?.[1]!.length ?? 0;
  }
  const shown = shownDecimals();
  function setDecimals(next: number): void {
    if (canSetDecimals && next >= 0) applyNumber(kind === "percent" ? { kind, decimals: next } : { kind: "number", decimals: next, comma });
  }
  const NUMBERS: [label: string, isOn: boolean, spec: NumberFormatSpec][] = [
    ["일반", kind === "general", { kind: "general" }],
    ["쉼표", kind === "number" && comma, { kind: "number", decimals, comma: !(kind === "number" && comma) }],
    ["퍼센트", kind === "percent", { kind: "percent", decimals }],
    ["날짜", kind === "date", { kind: "date" }],
    ["글자", kind === "text", { kind: "text" }],
  ];

  return (
    <>
      <div role="group" aria-label="글자 모양">
        {LETTERS.map(([key, label]) => (
          <button key={key} className={`is-${key}`} aria-pressed={format[key]} onClick={() => apply({ [key]: !format[key] })}>
            {label}
          </button>
        ))}
      </div>
      {COLORS.map(([key, label, initial]) => (
        <div key={key} role="group" aria-label={label}>
          <form onSubmit={(event) => submitColor(event, key)}>
            <label>
              {label} <input name="color" type="color" defaultValue={initial} />
            </label>
            <button aria-label={`${label} 적용`}>적용</button>
          </form>
          <button aria-label={`${label} 지우기`} onClick={() => apply({ [key]: null })}>
            지우기
          </button>
        </div>
      ))}
      <div role="group" aria-label="가로 정렬">
        <span>가로</span>
        {HORIZONTAL.map(([value, text, label]) => {
          const isOn = format.horizontal === value;
          return (
            // 켜진 것을 다시 누르면 값의 종류를 따르는 기본 정렬로 돌아간다.
            <button key={value} aria-label={label} aria-pressed={isOn} onClick={() => apply({ horizontal: isOn ? "general" : value })}>
              {text}
            </button>
          );
        })}
      </div>
      <div role="group" aria-label="세로 정렬">
        <span>세로</span>
        {VERTICAL.map(([value, text, label]) => (
          <button key={value} aria-label={label} aria-pressed={format.vertical === value} onClick={() => apply({ vertical: value })}>
            {text}
          </button>
        ))}
        <button aria-pressed={format.wrap} onClick={() => apply({ wrap: !format.wrap })}>
          줄바꿈
        </button>
      </div>
      <div role="group" aria-label="숫자 표시 형식">
        <span>숫자</span>
        {NUMBERS.map(([label, isOn, spec]) => (
          <button key={label} aria-pressed={isOn} onClick={() => applyNumber(spec)}>
            {label}
          </button>
        ))}
        <button aria-disabled={!canSetDecimals} onClick={() => setDecimals(shown + 1)}>
          소수 늘리기
        </button>
        <button aria-disabled={!canSetDecimals || shown === 0} onClick={() => setDecimals(shown - 1)}>
          소수 줄이기
        </button>
      </div>
    </>
  );
}
