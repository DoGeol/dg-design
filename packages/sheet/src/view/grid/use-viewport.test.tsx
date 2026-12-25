import { act, render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { createSheet } from "../../model/sheet";
import type { CellRef } from "../../model/types";
import { colAxis, rowAxis } from "../layout/axis";
import { useViewport } from "./use-viewport";

// 행 20px(넷째는 400px), 열 64px. 보이는 자리는 200 × 100.
const sheet = createSheet("시트");
sheet.rowHeight[3] = 300;
const [rows, cols] = [rowAxis(sheet), colAxis(sheet)];

it.each<[string, from: [top: number, left: number], CellRef, inset: number, to: [top: number, left: number]]>([
  ["보이는 칸이면 그대로 둔다", [10, 10], { row: 1, col: 1 }, 0, [10, 10]],
  ["아래와 오른쪽의 칸은 끝을 맞춘다", [0, 0], { row: 4, col: 4 }, 0, [380, 120]],
  ["위와 왼쪽의 칸은 시작을 맞춘다", [900, 900], { row: 2, col: 3 }, 0, [40, 192]],
  ["화면보다 큰 칸은 시작을 보인다", [0, 0], { row: 3, col: 0 }, 0, [60, 0]],
  ["화면 키보드가 가린 만큼 더 올린다", [0, 0], { row: 4, col: 0 }, 50, [430, 0]],
])("reveal: %s", (_, [top, left], cell, inset, to) => {
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(124);
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(248);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(24);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(48);
  let viewport!: ReturnType<typeof useViewport>;
  function Probe() {
    viewport = useViewport(sheet, rows, cols);
    return (
      <div ref={viewport.root}>
        <div ref={viewport.corner} />
      </div>
    );
  }
  render(<Probe />);
  expect(viewport.head.current).toEqual({ width: 48, height: 24 });
  const root = viewport.root.current!;
  Object.assign(root, { scrollTop: top, scrollLeft: left });
  // 표의 아래쪽 6px은 페이지 끝 아래에 있다. 그것은 키보드가 가린 것이 아니다.
  vi.spyOn(root, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 248, 130));
  vi.stubGlobal("visualViewport", { offsetTop: 0, height: 124 - inset });
  viewport.reveal(cell);
  expect([root.scrollTop, root.scrollLeft]).toEqual(to);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("숨은 동안 온 스크롤은 표가 다시 보일 때 한다", () => {
  const height = vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(124);
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(248);
  let resized = () => {};
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resized = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
  let viewport!: ReturnType<typeof useViewport>;
  function Probe({ now }: { now: typeof sheet }) {
    viewport = useViewport(now, rows, cols);
    return (
      <div ref={viewport.root}>
        <div ref={viewport.corner} />
      </div>
    );
  }
  const { rerender } = render(<Probe now={sheet} />);
  const root = viewport.root.current!;
  const position = () => [root.scrollTop, root.scrollLeft];
  /** 브라우저는 다시 보일 때 옛 자리를 되살린다. */
  const whileHidden = (work: () => void) => {
    height.mockReturnValue(0);
    act(resized);
    work();
    Object.assign(root, { scrollTop: 900, scrollLeft: 900 });
    height.mockReturnValue(124);
    act(resized);
  };

  whileHidden(() => {});
  expect(position()).toEqual([900, 900]);
  whileHidden(() => rerender(<Probe now={createSheet("다른 시트")} />));
  expect(position()).toEqual([0, 0]);
  whileHidden(() => viewport.reveal({ row: 2, col: 3 }));
  expect(position()).toEqual([40, 192]);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
