import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BarChart, type ChartRange, DonutChart, FunnelChart, LineChart } from "./index";

/** 프레임을 손으로 넘긴다. */
let frames = new Map<number, FrameRequestCallback>();
let now = 0;
const tick = (ms: number) => act(() => {
  now += ms;
  const due = [...frames.values()];
  frames.clear();
  due.forEach((callback) => callback(now));
});
beforeEach(() => {
  frames = new Map();
  let id = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => (frames.set(++id, callback), id));
  vi.stubGlobal("cancelAnimationFrame", (handle: number) => frames.delete(handle));
});
afterEach(() => vi.unstubAllGlobals());

const DAYS = [{ label: "12/1", title: "12월 1일" }, { label: "12/2", title: "12월 2일" }, { label: "12/3", title: "12월 3일" }];
/** 선의 점마다 세로 자리. 눈금이 0~100이면 위가 12, 아래가 212다. */
const points = (container: HTMLElement) => [...container.querySelector(".dds-chart__line")!.getAttribute("d")!.matchAll(/,([\d.]+)/g)].map((match) => Number(match[1]));
const line = (values: (number | null)[], name = "매출") => <LineChart label="매출" categories={DAYS.slice(0, values.length)} series={[{ name, values }]} />;

describe("값이 바뀔 때", () => {
  it("보이던 자리에서 새 값까지 이어지고, 처음과 끝은 정확한 값이다. 처음 그릴 때는 움직이지 않는다", () => {
    const { container, rerender } = render(<StrictMode>{line([0, 50, 100])}</StrictMode>);
    expect(frames.size).toBe(0);
    expect(points(container)).toEqual([212, 112, 12]);
    rerender(<StrictMode>{line([100, 50, 100])}</StrictMode>);
    expect(points(container)).toEqual([212, 112, 12]);
    tick(16);
    tick(200);
    const middle = points(container)[0]!;
    expect(middle).toBeGreaterThan(12);
    expect(middle).toBeLessThan(212);
    // 움직이는 중에 또 바뀌면 보이는 자리에서 이어 간다.
    rerender(<StrictMode>{line([50, 50, 100])}</StrictMode>);
    expect(points(container)[0]).toBe(middle);
    tick(16);
    tick(400);
    expect(points(container)).toEqual([112, 112, 12]);
    expect(frames.size).toBe(0);
  });

  it("개수나 이름이 바뀌거나 빈 값이 끼면 바로 새 값이다", () => {
    const { container, rerender } = render(line([0, 50, 100]));
    rerender(line([100, 100]));
    expect(points(container)).toEqual([12, 12]);
    rerender(line([50, 100], "주문"));
    expect(points(container)).toEqual([112, 12]);
    expect(frames.size).toBe(0);
    rerender(line([100, null], "주문"));
    tick(16);
    expect(container.querySelector(".dds-chart__line")!.getAttribute("d")).toBe("");
  });

  it("열 번을 이어 바꿔도 프레임 요청은 하나뿐이고, 떼면 남지 않는다", () => {
    const { rerender, unmount } = render(line([0, 50, 100]));
    for (let step = 1; step <= 10; step++) {
      rerender(line([step, 50, 100]));
      tick(100);
      expect(frames.size).toBe(1);
    }
    unmount();
    expect(frames.size).toBe(0);
  });

  it("움직이는 동안에도 낭독과 표는 새 값이다", async () => {
    const user = userEvent.setup();
    const { rerender } = render(line([0, 50, 100]));
    await user.tab();
    rerender(line([100, 50, 100]));
    await user.keyboard("{Home}");
    expect(screen.getByRole("status").textContent).toBe("12월 1일, 매출 100");
  });

  it("움직임 줄이기에서는 바로 바뀐다", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const { container, rerender } = render(line([0, 50, 100]));
    rerender(line([100, 50, 100]));
    expect(points(container)).toEqual([12, 112, 12]);
    expect(frames.size).toBe(0);
  });

  it("도넛과 깔때기는 이름이 같을 때만 움직이고, 합이 0에서 바뀌어도 깨지지 않는다", () => {
    const donut = (a: number, b: number, name = "단골") => <DonutChart label="등급" valueName="회원" items={[{ label: "일반", value: a }, { label: name, value: b }]} />;
    const { container, rerender } = render(donut(50, 50));
    const arc = () => Number(container.querySelector(".dds-chart__arc")!.getAttribute("stroke-dasharray")!.split(" ")[0]);
    const half = arc();
    rerender(donut(25, 75));
    expect(arc()).toBe(half);
    tick(16);
    tick(400);
    expect(arc()).toBeLessThan(half);
    rerender(donut(50, 50, "휴면"));
    expect(arc()).toBe(half);
    rerender(donut(0, 0, "휴면"));
    rerender(donut(50, 50, "휴면"));
    expect(arc()).toBe(half);
    expect(container.innerHTML).not.toMatch(/NaN|Infinity/);

    const funnel = (value: number) => <FunnelChart label="가입" valueName="회원" steps={[{ label: "방문", value: 100 }, { label: "가입", value }]} />;
    const view = render(funnel(50));
    const size = () => view.container.querySelectorAll<HTMLElement>(".dds-chart__funnel-track > span")[1]!.style.inlineSize;
    view.rerender(funnel(20));
    expect(size()).toBe("50%");
    tick(16);
    tick(400);
    expect(size()).toBe("20%");
  });
});

describe("구간 고르기", () => {
  // 시험 환경은 그림의 폭이 600이다. 다섯 자리가 고르게 놓인다.
  const WEEKS = ["1주", "2주", "3주", "4주", "5주"];
  const series = [{ name: "주문", values: [10, 20, 30, 40, 50] }];
  const setup = (props: { range?: ChartRange | null } = {}) => {
    const onRangeChange = vi.fn();
    const view = render(<BarChart label="주문" categories={WEEKS} series={series} onRangeChange={onRangeChange} {...props} />);
    const plot = screen.getByRole("group", { name: "주문" });
    const rect = () => view.container.querySelector(".dds-chart__range rect");
    const at = (index: number) => ({ target: plot, coords: { clientX: 36 + ((600 - 48) / 5) * (index + 0.5), clientY: 100 } });
    return { ...view, onRangeChange, plot, rect, at, user: userEvent.setup() };
  };

  it("끌기는 앞뒤 어느 쪽이든 같은 구간이고 놓을 때 한 번 부른다. 끌지 않고 누르면 풀린다", async () => {
    const { onRangeChange, user, at, rect, container } = setup();
    await user.pointer([{ keys: "[MouseLeft>]", ...at(1) }, at(2), at(3)]);
    expect(onRangeChange).not.toHaveBeenCalled();
    expect(rect()).not.toBeNull();
    await user.pointer({ keys: "[/MouseLeft]", ...at(3) });
    await user.pointer([{ keys: "[MouseLeft>]", ...at(4) }, at(0), { keys: "[/MouseLeft]", ...at(0) }]);
    expect(onRangeChange.mock.calls).toEqual([[{ start: 1, end: 3 }], [{ start: 0, end: 4 }]]);
    await user.pointer([{ keys: "[MouseLeft>]", ...at(3) }, at(2), { keys: "[/MouseLeft]", ...at(2) }]);
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: 2, end: 3 });
    expect([...container.querySelectorAll(".dds-chart__bar")].map((bar) => bar.hasAttribute("data-outside"))).toEqual([true, true, false, false, true]);
    expect(screen.getByRole("status").textContent).toBe("3주부터 4주까지 골랐습니다.");
    await user.pointer([{ keys: "[MouseLeft]", ...at(4) }]);
    expect(onRangeChange).toHaveBeenLastCalledWith(null);
    expect(rect()).toBeNull();
  });

  it("Shift+클릭, 손가락으로 두 번 누르기, Shift+화살표도 같은 구간을 만든다", async () => {
    const { onRangeChange, user, at, container } = setup();
    await user.pointer([{ keys: "[MouseLeft]", ...at(3) }]);
    await user.keyboard("{Shift>}");
    await user.pointer([{ keys: "[MouseLeft]", ...at(1) }]);
    await user.keyboard("{/Shift}");
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: 1, end: 3 });
    await user.keyboard("{Escape}");
    expect(onRangeChange).toHaveBeenLastCalledWith(null);

    await user.pointer([{ keys: "[TouchA]", ...at(1) }]);
    expect(container.querySelector(".dds-chart__tip")!.textContent).toContain("끝을 누르세요");
    expect(onRangeChange).toHaveBeenCalledTimes(2);
    await user.pointer([{ keys: "[TouchA]", ...at(3) }]);
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: 1, end: 3 });
    expect(container.querySelector(".dds-chart__tip")!.textContent).not.toContain("끝을 누르세요");
    await user.pointer([{ keys: "[TouchA]", ...at(2) }]);
    expect(onRangeChange).toHaveBeenLastCalledWith(null);

    await user.keyboard("{Home}{ArrowRight}{Shift>}{ArrowRight}{ArrowRight}{/Shift}");
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: 1, end: 3 });
    expect(screen.getByRole("status").textContent).toBe("2주부터 4주까지 골랐습니다.");
  });

  it("Escape는 끌기, 구간, 값 풍선 차례로 풀고, 바깥 창까지 가지 않는다", async () => {
    const { onRangeChange, user, at, container, rect } = setup();
    const outer = vi.fn();
    document.addEventListener("keydown", outer);
    await user.pointer([{ keys: "[MouseLeft>]", ...at(1) }, at(3)]);
    await user.keyboard("{Escape}");
    await user.pointer({ keys: "[/MouseLeft]", ...at(3) });
    expect(onRangeChange).not.toHaveBeenCalled();
    expect(rect()).toBeNull();
    await user.keyboard("{Home}{Shift>}{ArrowRight}{/Shift}");
    outer.mockClear();
    await user.keyboard("{Escape}");
    expect(onRangeChange).toHaveBeenLastCalledWith(null);
    expect(screen.getByRole("status").textContent).toBe("2주, 주문 20");
    await user.keyboard("{Escape}");
    expect(container.querySelector(".dds-chart__tip")).toBeNull();
    expect(outer).not.toHaveBeenCalled();
    document.removeEventListener("keydown", outer);
  });

  it("구간을 풀면 지금 자리에서 다시 넓히고, 데이터가 줄면 잡아 둔 시작을 버린다", async () => {
    const { onRangeChange, user, at, rerender } = setup();
    await user.tab();
    await user.keyboard("{Home}{Shift>}{ArrowRight}{ArrowRight}{/Shift}{Escape}{Shift>}{ArrowRight}{/Shift}");
    expect(onRangeChange).toHaveBeenLastCalledWith({ start: 2, end: 3 });
    await user.keyboard("{Escape}");
    const short = <BarChart label="주문" categories={WEEKS.slice(0, 3)} series={series} onRangeChange={onRangeChange} />;
    // 손가락으로 끝 주를 시작으로 누른 채 기간이 짧아진다.
    await user.pointer([{ keys: "[TouchA]", ...at(4) }]);
    rerender(short);
    expect(document.querySelector(".dds-chart__tip")?.textContent ?? "").not.toContain("끝을 누르세요");
    onRangeChange.mockClear();
    await user.keyboard("{Home}{Shift>}{ArrowRight}{/Shift}");
    expect(onRangeChange.mock.calls).toEqual([[{ start: 0, end: 1 }]]);
  });

  it("Shift+클릭의 앞자리도 데이터가 줄면 버린다", async () => {
    const { onRangeChange, user, at, rerender } = setup();
    await user.pointer([{ keys: "[MouseLeft]", ...at(4) }]);
    rerender(<BarChart label="주문" categories={WEEKS.slice(0, 3)} series={series} onRangeChange={onRangeChange} />);
    await user.keyboard("{Shift>}");
    await user.pointer([{ keys: "[MouseLeft]", ...at(1) }]);
    await user.keyboard("{/Shift}");
    expect(onRangeChange).not.toHaveBeenCalled();
  });

  it("준 구간을 따르고, 번호가 넘치면 고르지 않은 것으로 보며, 표에서는 행의 바탕이 다르다", async () => {
    const { onRangeChange, user, at, rect, rerender, container } = setup({ range: { start: 1, end: 2 } });
    expect(rect()).not.toBeNull();
    await user.pointer([{ keys: "[MouseLeft]", ...at(4) }]);
    expect(onRangeChange).toHaveBeenLastCalledWith(null);
    // 부모가 받아들이지 않으면 그대로다.
    expect(rect()).not.toBeNull();
    rerender(<BarChart label="주문" categories={WEEKS} series={series} onRangeChange={onRangeChange} range={{ start: 1, end: 5 }} />);
    expect(rect()).toBeNull();
    rerender(<BarChart label="주문" view="table" categories={WEEKS} series={series} onRangeChange={onRangeChange} range={{ start: 1, end: 2 }} />);
    expect([...container.querySelectorAll("tbody tr")].map((row) => row.hasAttribute("data-on"))).toEqual([false, true, true, false, false]);
  });

  it("onRangeChange가 없거나 눕힌 막대면 고를 수 없다", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const user = userEvent.setup();
    const onRangeChange = vi.fn();
    const { container } = render(
      <>
        <LineChart label="선" categories={WEEKS} series={series} range={{ start: 0, end: 1 }} />
        <BarChart label="눕힌 막대" orientation="horizontal" categories={WEEKS} series={series} onRangeChange={onRangeChange} />
      </>,
    );
    screen.getByRole("group", { name: "눕힌 막대" }).focus();
    await user.keyboard("{Home}{Shift>}{ArrowDown}{/Shift}");
    expect(onRangeChange).not.toHaveBeenCalled();
    expect(container.querySelector(".dds-chart__range")).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("vertical bars"));
    warn.mockRestore();
  });
});
