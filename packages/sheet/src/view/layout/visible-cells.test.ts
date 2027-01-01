import { expect, it } from "vitest";
import type { Merge, Range } from "../../model/types";
import type { VisibleRow } from "./types";
import { visibleRows } from "./visible-cells";

const range = (r1: number, c1: number, r2: number, c2: number): Range => ({ r1, c1, r2, c2 });
/** `행: 열 열[행수x열수]` 꼴. */
const show = (rows: VisibleRow[]) =>
  rows.map(({ row, cells }) =>
    `${row}: ${cells.map((c) => (c.rowSpan * c.colSpan > 1 ? `${c.col}[${c.rowSpan}x${c.colSpan}]` : c.col)).join(" ")}`,
  );

it("병합이 없으면 창의 칸이 모두 나온다", () => {
  expect(show(visibleRows([], range(5, 2, 6, 4)))).toEqual(["5: 2 3 4", "6: 2 3 4"]);
  expect(visibleRows([], range(0, 0, -1, -1))).toEqual([]);
});

it("세로로만 옮기면 병합이 없는 행은 같은 칸을 돌려줘 다시 그리지 않는다", () => {
  const merges = [range(7, 2, 7, 3)];
  const before = visibleRows(merges, range(5, 2, 7, 4));
  const after = visibleRows(merges, range(6, 2, 8, 4));
  expect(after[0]!.cells).toBe(before[1]!.cells);
  expect(show(after)).toEqual(["6: 2 3 4", "7: 2[1x2] 4", "8: 2 3 4"]);
  expect(show(visibleRows(merges, range(6, 3, 6, 5)))).toEqual(["6: 3 4 5"]);
});

it("병합은 왼쪽 위 칸에 한 번 나오고 가려진 칸은 없다", () => {
  const merges = [range(1, 1, 2, 2), range(1, 3, 1, 4), range(9, 0, 9, 1)];
  expect(show(visibleRows(merges, range(0, 0, 3, 4)))).toEqual([
    "0: 0 1 2 3 4",
    "1: 0 1[2x2] 3[1x2]",
    "2: 0 3 4",
    "3: 0 1 2 3 4",
  ]);
});

it("창보다 위에서 시작한 병합은 그 행에 병합 칸만 넣어 따로 준다", () => {
  const merges = [range(3, 2, 60, 2), range(3, 0, 40, 0), range(10, 3, 41, 3)];
  expect(show(visibleRows(merges, range(40, 0, 42, 3)))).toEqual([
    "3: 0[38x1] 2[58x1]",
    "10: 3[32x1]",
    "40: 1",
    "41: 0 1",
    "42: 0 1 3",
  ]);
});

it("창보다 왼쪽에서 시작했거나 창 밖으로 넘치는 병합도 제 크기다", () => {
  expect(show(visibleRows([range(5, 1, 5, 12)], range(4, 5, 6, 8)))).toEqual(["4: 5 6 7 8", "5: 1[1x12]", "6: 5 6 7 8"]);
  expect(show(visibleRows([range(0, 0, 99, 25)], range(40, 5, 41, 8)))).toEqual(["0: 0[100x26]", "40: ", "41: "]);
});

it("어떤 창에서도 창의 칸마다 그것을 덮는 칸이 꼭 하나다", () => {
  const merges: Merge[] = [];
  for (let r = 0; r < 60; r += 7) for (let c = r % 3; c < 20; c += 5) merges.push(range(r, c, r + (c % 6) + 1, c + (r % 4)));
  for (let r1 = 0; r1 < 50; r1 += 3)
    for (let c1 = 0; c1 < 15; c1 += 2) {
      const window = range(r1, c1, r1 + 9, c1 + 4);
      const hits = new Map<string, number>();
      for (const { row, cells } of visibleRows(merges, window))
        for (const { col, rowSpan, colSpan } of cells)
          for (let r = Math.max(row, r1); r < row + rowSpan && r <= window.r2; r++)
            for (let c = Math.max(col, c1); c < col + colSpan && c <= window.c2; c++)
              hits.set(`${r},${c}`, (hits.get(`${r},${c}`) ?? 0) + 1);
      expect(hits.size).toBe(50);
      expect(new Set(hits.values())).toEqual(new Set([1]));
    }
});
