import { expect, it } from "vitest";
import { createSheet } from "../../model/sheet";
import { colAxis, indexAt, rowAxis, spanPx } from "./axis";
import { visibleWindow } from "./window";

it("파일의 높이와 너비를 px로 쌓고, 적지 않은 줄은 기본 크기다", () => {
  const sheet = createSheet("표", 4, 3);
  sheet.rowHeight[1] = 30;
  sheet.colWidth[0] = 20;
  // 표를 벗어난 열 정보는 세지 않는다
  sheet.colWidth[3] = 255;
  expect([...rowAxis(sheet).offsets]).toEqual([0, 20, 60, 80, 100]);
  expect([...colAxis(sheet).offsets]).toEqual([0, 140, 204, 268]);
  expect(spanPx(rowAxis(sheet), 1, 2)).toBe(60);

  sheet.defaultRowHeight = 16.5;
  sheet.defaultColWidth = 9.140625;
  expect([...rowAxis(sheet).offsets]).toEqual([0, 22, 62, 84, 106]);
  expect([...colAxis(sheet).offsets]).toEqual([0, 140, 204, 268]);
});

it("px에서 줄을 찾는다. 경계는 다음 줄이고 표 밖은 끝 줄이다", () => {
  const sheet = createSheet("표", 4);
  sheet.rowHeight[1] = 30;
  const rows = rowAxis(sheet);
  expect([-5, 0, 19, 20, 59, 60, 99, 100, 9999].map((px) => indexAt(rows, px))).toEqual([0, 0, 0, 1, 1, 2, 3, 3, 3]);
});

it("보이는 줄에 앞뒤로 몇 줄을 더해 창을 잡고 표 안으로 자른다", () => {
  const sheet = createSheet("표", 1000, 100);
  const rows = rowAxis(sheet);
  const cols = colAxis(sheet);
  const size = { width: 639, height: 199 };
  expect(visibleWindow(rows, cols, { top: 0, left: 0, ...size })).toEqual({ r1: 0, c1: 0, r2: 15, c2: 11 });
  expect(visibleWindow(rows, cols, { top: 2000, left: 640, ...size })).toEqual({ r1: 94, c1: 8, r2: 115, c2: 21 });
  // 행을 지워 표가 짧아진 뒤 스크롤이 아직 아래에 있을 때도 끝 줄을 그린다
  expect(visibleWindow(rows, cols, { top: 1e6, left: 1e6, ...size })).toEqual({ r1: 993, c1: 97, r2: 999, c2: 99 });
});

it("줄이 없으면 빈 창이다", () => {
  const sheet = createSheet("표", 0, 0);
  const window = visibleWindow(rowAxis(sheet), colAxis(sheet), { top: 0, left: 0, width: 500, height: 500 });
  expect(window).toEqual({ r1: 0, c1: 0, r2: -1, c2: -1 });
});
