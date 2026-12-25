import type { CSSProperties } from "react";
import { describe, expect, it } from "vitest";
import { KIND, writeCell } from "../../model/column-store";
import { createSheet } from "../../model/sheet";
import type { CellFormat, FormatPatch } from "../../model/types";
import { createWorkbook } from "../../styles/create-workbook";
import { derive } from "../../styles/derive";
import { resolveFormat } from "../../styles/resolve";
import { cellStyle } from "./cell-style";

const { styles } = createWorkbook();
/** 테두리와 글꼴은 바꾸는 명령이 없어, 푼 서식을 직접 끼운 번호를 만든다. */
let nextId = 1000;
const custom = (format: Partial<CellFormat>) => {
  styles.resolved[nextId] = { ...resolveFormat(styles, 0), ...format };
  return nextId++;
};
const line = (width: 1 | 2 | 3, color: string | null = "#000000") => ({ width, style: "solid" as const, color });

function setup() {
  const sheet = createSheet("표", 20, 10);
  return {
    sheet,
    put: (row: number, col: number, s: number, k: number = KIND.empty) => writeCell(sheet, row, col, k, 0, s),
    at: (row: number, col: number, rowSpan = 1, colSpan = 1): CSSProperties =>
      cellStyle(styles, sheet, row, { col, rowSpan, colSpan }),
  };
}

describe("글자와 정렬", () => {
  it("서식이 없으면 정렬만 있다", () => {
    expect(setup().at(3, 3)).toEqual({ textAlign: "left", justifyContent: "flex-end" });
  });

  it("바꿀 수 있는 서식을 모두 스타일로 옮긴다", () => {
    const { put, at } = setup();
    const patch: FormatPatch = {
      bold: true, italic: true, underline: true, strike: true,
      color: "#FF0000", fill: "#00FF00", horizontal: "center", vertical: "middle", wrap: true,
    };
    put(1, 1, derive(styles, 0, patch)!);
    expect(at(1, 1)).toEqual({
      textAlign: "center", justifyContent: "center", whiteSpace: "pre-wrap", overflowWrap: "anywhere",
      fontWeight: "bold", fontStyle: "italic", textDecoration: "underline line-through",
      color: "#FF0000", backgroundColor: "#00FF00",
    });
  });

  it("검정이나 자동인 글자는 표의 글자색을 따르고, 채움이 있으면 검정이다", () => {
    const { put, at } = setup();
    const look = (patch: FormatPatch) => {
      put(1, 1, derive(styles, 0, patch)!);
      const { color, backgroundColor } = at(1, 1);
      return [color, backgroundColor];
    };
    expect(look({ color: "#000000" })).toEqual([undefined, undefined]);
    expect(look({ fill: "#FFFF00" })).toEqual(["#000000", "#FFFF00"]);
    expect(look({ color: "#000000", fill: "#FFFF00" })).toEqual(["#000000", "#FFFF00"]);
  });

  it("정렬을 정하지 않으면 값의 종류를 따르고, 정했으면 그대로다", () => {
    const { put, at } = setup();
    const left = derive(styles, 0, { horizontal: "left" })!;
    [KIND.text, KIND.number, KIND.boolean, KIND.error].forEach((kind, row) => {
      put(row, 1, 0, kind);
      put(row, 2, left, kind);
    });
    expect([0, 1, 2, 3].map((row) => at(row, 1).textAlign)).toEqual(["left", "right", "center", "center"]);
    expect([0, 1, 2, 3].map((row) => at(row, 2).textAlign)).toEqual(["left", "left", "left", "left"]);
    // 앞의 숫자 칸이 같은 서식의 글자 칸에 새지 않는다
    expect(at(0, 1).textAlign).toBe("left");
  });

  it("글꼴 이름은 따옴표로 묶고 크기는 기본 글꼴과의 비율이다", () => {
    const { put, at } = setup();
    put(1, 1, custom({ fontName: `a";} b\\`, fontSize: 22 }));
    expect(at(1, 1)).toMatchObject({ fontFamily: expect.stringContaining(String.raw`"a\";} b\\", sans-serif`), fontSize: "2em" });
  });

  it("빈 칸은 행과 열의 서식을 물려받는다", () => {
    const { sheet, at } = setup();
    sheet.colFormat[2] = derive(styles, 0, { fill: "#111111" })!;
    sheet.rowFormat[4] = derive(styles, 0, { fill: "#222222" })!;
    expect([at(3, 2), at(4, 2), at(4, 3)].map((style) => style.backgroundColor)).toEqual(["#111111", "#222222", "#222222"]);
  });
});

describe("테두리", () => {
  it("맞닿은 변은 왼쪽·위 칸이 한 번만 그리고, 표의 첫 줄만 왼쪽·위 선을 그린다", () => {
    const { put, at } = setup();
    const all = custom({ border: { top: line(1), right: line(1), bottom: line(1), left: line(1) } });
    for (const row of [0, 1]) for (const col of [0, 1]) put(row, col, all);
    const css = "1px solid #000000";
    expect(at(0, 0)).toMatchObject({ borderTop: css, borderRight: css, borderBottom: css, borderLeft: css });
    expect(at(1, 1)).toEqual({ textAlign: "left", justifyContent: "flex-end", borderRight: css, borderBottom: css });
  });

  it("옆 칸이나 아래 칸에만 있는 선도 보이고, 둘 다 있으면 굵은 쪽이다", () => {
    const { put, at } = setup();
    put(3, 3, custom({ border: { left: line(2, "#0000FF"), top: line(1, null) } }));
    expect(at(3, 2).borderRight).toBe("2px solid #0000FF");
    expect(at(2, 3).borderBottom).toBe("1px solid var(--sheet-fg)");
    put(3, 2, custom({ border: { right: line(1) } }));
    expect(at(3, 2).borderRight).toBe("2px solid #0000FF");
    put(3, 2, custom({ border: { right: line(3) } }));
    expect(at(3, 2).borderRight).toBe("3px solid #000000");
  });

  it("병합의 오른쪽·아래 선은 가려진 칸과 그 바깥 칸에서 온다", () => {
    const { put, at } = setup();
    put(1, 1, custom({ border: { left: line(1), top: line(1) } }));
    put(1, 3, custom({ border: { right: line(2) } }));
    put(2, 1, custom({ border: { bottom: line(3) } }));
    expect(at(1, 1, 2, 3)).toMatchObject({ borderRight: "2px solid #000000", borderBottom: "3px solid #000000" });
    put(2, 1, 0);
    put(3, 1, custom({ border: { top: line(1) } }));
    expect(at(1, 1, 2, 3).borderBottom).toBe("1px solid #000000");
  });

  it("표의 끝 칸도 그린다", () => {
    const { sheet, put, at } = setup();
    put(19, 9, custom({ border: { right: line(1), bottom: line(1) } }));
    expect(sheet.rowCap).toBe(20);
    expect(at(19, 9)).toMatchObject({ borderRight: "1px solid #000000", borderBottom: "1px solid #000000" });
  });
});
