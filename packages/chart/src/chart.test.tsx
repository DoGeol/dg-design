import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { BarChart, ChartFrame, DonutChart, FunnelChart, Heatmap, LineChart, Sparkline } from "./index";

const DAYS = [{ label: "12/1", title: "12월 1일" }, { label: "12/2", title: "12월 2일" }, { label: "12/3", title: "12월 3일" }];
const SERIES = [{ name: "이번", values: [100, 250, 180] }, { name: "앞", values: [90, null, 160], color: "neutral" as const, dashed: true }];
const said = () => screen.getByRole("status").textContent;
const table = () => screen.getAllByRole("row").map((row) => [...row.children].map((cell) => cell.textContent));

describe("값 고르기", () => {
  it("화살표·Home·End로 옮기며 읽고, 끝에서 멈추고, Escape는 값 풍선만 닫는다", async () => {
    const user = userEvent.setup();
    const outer = vi.fn();
    document.addEventListener("keydown", outer);
    const { container } = render(<LineChart label="매출" categories={DAYS} series={SERIES} />);
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole("group", { name: "매출" }));
    expect(said()).toBe("");
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(said()).toBe("12월 2일, 이번 250, 앞 –");
    await user.keyboard("{End}{ArrowRight}");
    expect(said()).toBe("12월 3일, 이번 180, 앞 160");
    await user.keyboard("{Home}");
    expect(container.querySelector(".dds-chart__tip")!.textContent).toBe("12월 1일이번100앞90");
    outer.mockClear();
    await user.keyboard("{Escape}");
    expect(container.querySelector(".dds-chart__tip")).toBeNull();
    expect(outer).not.toHaveBeenCalled();
    await user.keyboard("{Escape}");
    expect(outer).toHaveBeenCalledTimes(1);
    document.removeEventListener("keydown", outer);
  });

  it("히트맵은 ↑↓로 한 줄을 건너뛰고 첫 줄 위로는 가지 않는다", async () => {
    const user = userEvent.setup();
    render(<Heatmap label="주문" valueName="주문" rows={[{ label: "월", title: "월요일" }, { label: "화", title: "화요일" }]} columns={["0시", "1시", "2시"]} values={[[1, 2, 3], [4, null, 6]]} />);
    await user.tab();
    await user.keyboard("{ArrowRight}{ArrowRight}{ArrowDown}");
    expect(said()).toBe("화요일 1시, 주문 –");
    await user.keyboard("{ArrowUp}{ArrowUp}");
    expect(said()).toBe("월요일 1시, 주문 2");
  });

  it("값이 줄어 고른 자리가 사라지면 값 풍선도 사라진다", async () => {
    const user = userEvent.setup();
    const { container, rerender } = render(<LineChart label="매출" categories={DAYS} series={SERIES} />);
    await user.tab();
    await user.keyboard("{End}");
    rerender(<LineChart label="매출" categories={DAYS.slice(0, 1)} series={SERIES} />);
    expect(container.querySelector(".dds-chart__tip")).toBeNull();
  });
});

describe("ChartFrame", () => {
  it("제목이 차트의 이름이 되고, 버튼이 같은 값을 표로 바꾼다", async () => {
    const user = userEvent.setup();
    render(
      <ChartFrame title="일별 매출" description="최근 3일">
        <LineChart categories={DAYS} series={SERIES} format={(value) => `${value}원`} />
      </ChartFrame>,
    );
    expect(screen.getByRole("region", { name: "일별 매출" })).toBeTruthy();
    expect(screen.getByRole("group", { name: "일별 매출" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "표로 보기" }));
    expect(document.querySelector("svg")).toBeNull();
    expect(table()).toEqual([["", "이번", "앞"], ["12월 1일", "100원", "90원"], ["12월 2일", "250원", "–"], ["12월 3일", "180원", "160원"]]);
    await user.click(screen.getByRole("button", { name: "차트로 보기" }));
    expect(screen.getByRole("group", { name: "일별 매출" })).toBeTruthy();
  });

  it("문구를 일부만 바꾸고, 이름이 없는 차트는 개발 콘솔에 알린다", () => {
    render(<ChartFrame title="Sales" messages={{ showTable: "View as table", showChart: undefined }}><LineChart categories={DAYS} series={SERIES} /></ChartFrame>);
    expect(screen.getByRole("button", { name: "View as table" })).toBeTruthy();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<LineChart categories={DAYS} series={SERIES} />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("accessible name"));
    warn.mockRestore();
  });
});

describe("LineChart", () => {
  const paths = (container: HTMLElement) => [...container.querySelectorAll(".dds-chart__line")].map((path) => path.getAttribute("d")!);

  it("빈 값에서 선을 끊고, 혼자 남은 점은 점으로 남긴다", () => {
    const { container } = render(<LineChart label="매출" categories={["a", "b", "c", "d", "e"]} series={[{ name: "값", values: [1, 2, null, 4, null] }]} />);
    expect(paths(container)[0]).toMatch(/^M[\d.,]+L[\d.,]+$/);
    expect(container.querySelectorAll(".dds-chart__dot")).toHaveLength(1);
  });

  it("값이 하나뿐이거나 전부 0이거나 음수여도 좌표가 숫자다", () => {
    for (const values of [[5], [0, 0, 0], [-5, 3, -8]]) {
      const { container, unmount } = render(<LineChart area label="매출" categories={values.map(String)} series={[{ name: "값", values }]} />);
      expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
      expect(paths(container)).toHaveLength(1);
      unmount();
    }
  });

  it("색은 놓인 순서를 따르고 직접 정할 수 있으며, 여섯을 넘으면 돌려 쓰지 않고 회색이다", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { container } = render(
      <LineChart label="매출" categories={["a", "b"]} series={Array.from({ length: 7 }, (_, index) => ({ name: `${index}`, values: [index, index], ...(index === 0 ? { color: 4 as const } : {}) }))} />,
    );
    const colors = [...container.querySelectorAll<HTMLElement>(".dds-chart__legend .dds-chart__key")].map((key) => key.style.getPropertyValue("--_color"));
    expect(colors).toEqual(["4", "2", "3", "4", "5", "6"].map((slot) => `var(--dds-chart-${slot})`).concat("var(--dds-chart-neutral)"));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("6 colors"));
    warn.mockRestore();
  });
});

describe("BarChart", () => {
  const stacked = { categories: ["1주", "2주"], series: [{ name: "카드", values: [10, 20] }, { name: "이체", values: [5, 0] }, { name: "환불", values: [-3, -4] }] };

  it("쌓으면 합계를 더해 보이고, 0인 조각은 그리지 않으며, 음수는 0 아래로 쌓는다", async () => {
    const user = userEvent.setup();
    const { container } = render(<BarChart label="주문" layout="stacked" {...stacked} />);
    expect(container.querySelectorAll('.dds-chart__bar:not([d=""])')).toHaveLength(5);
    expect(container.querySelectorAll('.dds-chart__bar[data-grow="down"]')).toHaveLength(2);
    await user.tab();
    await user.keyboard("{Home}");
    expect(said()).toBe("1주, 카드 10, 이체 5, 환불 -3, 합계 12");
  });

  it("표에도 합계가 있다. 계열이 하나면 합계도 범례도 없다", () => {
    const { container, rerender } = render(<BarChart label="주문" view="table" layout="stacked" {...stacked} />);
    expect(table()[0]).toEqual(["", "카드", "이체", "환불", "합계"]);
    rerender(<BarChart label="주문" layout="stacked" categories={["1주"]} series={[{ name: "주문", values: [3] }]} />);
    expect(container.querySelector(".dds-chart__legend")).toBeNull();
  });

  it("눕힌 막대는 값이 없는 것과 0을 가른다", () => {
    const { container } = render(<BarChart label="상품" orientation="horizontal" categories={["이불", "양말", "수건"]} series={[{ name: "판매", values: [412, null, 0] }]} />);
    expect([...container.querySelectorAll(".dds-chart__value")].map((node) => node.textContent)).toEqual(["412", "–", "0"]);
  });

  it("눕히면 이름과 값이 글로 보인다", () => {
    const { container } = render(<BarChart label="상품" orientation="horizontal" categories={["이불", "양말"]} series={[{ name: "판매", values: [412, 0] }]} format={(value) => `${value}개`} />);
    expect([...container.querySelectorAll("svg text")].map((text) => text.textContent)).toEqual(["이불", "412개", "양말", "0개"]);
    expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
  });
});

describe("DonutChart", () => {
  it("비율을 범례에 적고, 0인 조각은 그리지 않는다", () => {
    const { container } = render(<DonutChart label="등급" valueName="회원" items={[{ label: "일반", value: 30 }, { label: "단골", value: 10 }, { label: "휴면", value: 0 }]} />);
    expect([...container.querySelectorAll(".dds-chart__legend li")].map((item) => item.textContent)).toEqual(["일반75%", "단골25%", "휴면0%"]);
    expect([...container.querySelectorAll(".dds-chart__arc")].map((arc) => arc.getAttribute("stroke-width"))).toEqual(["26", "26", "0"]);
  });

  it("합이 0이면 고리 대신 글을 보인다", () => {
    render(<DonutChart label="등급" valueName="회원" items={[{ label: "일반", value: 0 }]} />);
    expect(screen.getByText("보여 줄 값이 없습니다.")).toBeTruthy();
  });
});

it("깔때기는 앞 단계에 견준 비율을 글로 적고, 첫 단계가 0이어도 깨지지 않는다", () => {
  const { container, rerender } = render(<FunnelChart label="가입" valueName="회원" steps={[{ label: "방문", value: 200 }, { label: "가입", value: 50 }, { label: "주문", value: 5 }]} />);
  const list = screen.getByRole("list", { name: "가입" });
  expect(within(list).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["방문200", "가입앞 단계의 25%50", "주문앞 단계의 10%5"]);
  rerender(<FunnelChart label="가입" valueName="회원" steps={[{ label: "방문", value: 0 }, { label: "가입", value: 0 }]} />);
  expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
});

it("추세선은 이름을 줄 때만 읽히고, 값이 둘보다 적으면 그리지 않는다", () => {
  const { container, rerender } = render(<Sparkline values={[3, 3, 3]} />);
  expect(container.querySelector("svg")!.getAttribute("aria-hidden")).toBe("true");
  expect(container.innerHTML).not.toMatch(/NaN/);
  rerender(<Sparkline values={[1, 2]} label="오르는 중" />);
  expect(screen.getByRole("img", { name: "오르는 중" })).toBeTruthy();
  rerender(<Sparkline values={[1]} />);
  expect(container.querySelector("svg")).toBeNull();
});

it("값이 하나도 없으면 모두 글로 알린다", () => {
  for (const chart of [
    <LineChart label="a" categories={[]} series={SERIES} />,
    <LineChart label="a" categories={DAYS} series={[]} />,
    <BarChart label="a" categories={[]} series={SERIES} />,
    <BarChart label="a" categories={DAYS} series={[]} view="table" />,
    <Heatmap label="a" valueName="b" rows={[]} columns={[]} values={[]} />,
    <FunnelChart label="a" valueName="b" steps={[]} />,
  ]) {
    const { container, unmount } = render(chart);
    expect(container.textContent).toContain("보여 줄 값이 없습니다.");
    unmount();
  }
});

it("서버에서는 이름과 높이만 자리 잡고 오류가 없다", () => {
  const html = renderToString(<ChartFrame title="매출"><LineChart categories={DAYS} series={SERIES} /></ChartFrame>);
  expect(html).toContain("height:240px");
  expect(html).not.toContain("<svg");
});

it("DOM 속성과 className을 바깥 요소에 넘긴다", () => {
  render(<BarChart label="주문" categories={["a"]} series={[{ name: "b", values: [1] }]} data-testid="box" className="mine" id="chart" />);
  expect(screen.getByTestId("box").className).toBe("dds-chart mine");
  expect(screen.getByTestId("box").id).toBe("chart");
});

describe("불러오는 중", () => {
  const waiting = () => screen.queryByRole("img", { name: "매출, 불러오는 중입니다" });

  it.each([
    ["선", <LineChart label="매출" loading categories={DAYS} series={[]} />],
    ["막대", <BarChart label="매출" loading categories={[]} series={[]} />],
    ["눕힌 막대", <BarChart label="매출" loading orientation="horizontal" categories={DAYS} series={[{ name: "이번", values: [null, null, null] }]} />],
    ["도넛", <DonutChart label="매출" valueName="원" loading items={[]} />],
    ["깔때기", <FunnelChart label="매출" valueName="원" loading steps={[]} />],
    ["히트맵", <Heatmap label="매출" valueName="원" loading rows={["월"]} columns={["1"]} values={[]} />],
  ])("%s: 값이 없으면 빈 문구 대신 자리를 그린다", (_, chart) => {
    const { container } = render(chart);
    expect(waiting()).not.toBeNull();
    expect(container.querySelectorAll(".dds-chart__place").length).toBeGreaterThan(0);
    expect(screen.queryByText("보여 줄 값이 없습니다.")).toBeNull();
  });

  it("값이 있으면 차트를 그대로 둔다", () => {
    const { container } = render(<LineChart label="매출" loading categories={DAYS} series={SERIES} />);
    expect(container.querySelector(".dds-chart__place")).toBeNull();
    expect(container.querySelector("svg")).not.toBeNull();
  });

  it("한 번 보인 자리는 적어도 0.4초 있고, 값이 오면 겹쳐서 사라진다", () => {
    vi.useFakeTimers();
    const pass = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
    const chart = (loading: boolean) => <LineChart label="매출" loading={loading} categories={DAYS} series={loading ? [] : SERIES} />;
    const { container, rerender } = render(chart(true));
    pass(250);
    rerender(chart(false));
    expect(waiting()).not.toBeNull();
    pass(400);
    expect(waiting()).toBeNull();
    expect(container.querySelector("[data-leaving]")?.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelector("svg")).not.toBeNull();
    pass(250);
    expect(container.querySelector("[data-leaving]")).toBeNull();
    vi.useRealTimers();
  });

  it("값 없이 끝나면 빈 문구를 보인다", () => {
    const { rerender } = render(<LineChart label="매출" loading categories={DAYS} series={[]} />);
    rerender(<LineChart label="매출" categories={DAYS} series={[]} />);
    expect(screen.getByText("보여 줄 값이 없습니다.")).not.toBeNull();
  });
});
