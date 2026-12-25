import { expect, it } from "vitest";
import type { Merge } from "../../model/types";
import { deleteFromMerges, insertIntoMerges } from "./shift-merges";

// 5~8번째 줄(4..7)에 걸친 두 칸 폭의 병합
const wide: Merge = { r1: 4, c1: 1, r2: 7, c2: 2 };
const narrow: Merge = { ...wide, c2: 1 };
const lines = (merges: Merge[]) => merges.map(({ r1, r2 }) => [r1, r2]);
/** 행과 열을 맞바꾼다. */
const flip = ({ r1, c1, r2, c2 }: Merge): Merge => ({ r1: c1, c1: r1, r2: c2, c2: r2 });

it.each<[string, number, number, [number, number]]>([
  ["병합보다 아래", 8, 3, [4, 7]],
  ["마지막 줄 앞은 안이다", 7, 3, [4, 10]],
  ["첫 줄 바로 다음은 안이다", 5, 1, [4, 8]],
  ["첫 줄 앞은 밖이다", 4, 2, [6, 9]],
  ["병합보다 위", 0, 2, [6, 9]],
])("넣기: %s", (_, at, count, expected) => {
  expect(lines(insertIntoMerges([wide], "row", at, count))).toEqual([expected]);
  expect(insertIntoMerges([flip(wide)], "col", at, count)).toEqual(insertIntoMerges([wide], "row", at, count).map(flip));
});

it.each<[string, Merge, number, number, [number, number][]]>([
  ["병합보다 아래", wide, 8, 3, [[4, 7]]],
  ["병합보다 위", wide, 1, 3, [[1, 4]]],
  ["위쪽이 걸침", wide, 3, 3, [[3, 4]]],
  ["아래쪽이 걸침", wide, 6, 5, [[4, 5]]],
  ["안에 듦", wide, 5, 2, [[4, 5]]],
  ["다 들어감", wide, 4, 4, []],
  ["넘치게 들어감", wide, 2, 9, []],
  ["두 칸 폭에서 한 줄이 남으면 병합이다", wide, 4, 3, [[4, 4]]],
  ["한 칸이 되면 사라진다", narrow, 4, 3, []],
  ["아래에서 지워 한 칸이 되어도 사라진다", narrow, 5, 3, []],
])("지우기: %s", (_, merge, at, count, expected) => {
  expect(lines(deleteFromMerges([merge], "row", at, count))).toEqual(expected);
  expect(deleteFromMerges([flip(merge)], "col", at, count)).toEqual(deleteFromMerges([merge], "row", at, count).map(flip));
});
