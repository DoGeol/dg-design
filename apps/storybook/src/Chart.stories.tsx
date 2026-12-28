import type { Meta, StoryObj } from "@storybook/react-vite";
import { BarChart, ChartFrame, type ChartPalette, DonutChart, FunnelChart, Heatmap, LineChart, Sparkline } from "@dg-design/chart";
import { Card } from "@dg-design/react/card";
import { RadioGroup } from "@dg-design/react/radio-group";
import * as React from "react";

const meta = { title: "Chart" } satisfies Meta;
export default meta;

const won = (value: number) => `${value.toLocaleString("ko-KR")}원`;
const unit = (name: string) => (value: number) => `${value.toLocaleString("ko-KR")}${name}`;

/** 난수 없이 늘 같은 물결. */
const wave = (count: number, base: number, size: number, seed: number) =>
  Array.from({ length: count }, (_, i) => Math.round(base + size * (0.55 * Math.sin((i / 7) * Math.PI * 2 + seed) + 0.3 * Math.sin(i * 1.7 + seed * 3) + (0.5 * i) / count)));

const DAYS = Array.from({ length: 30 }, (_, index) => {
  const date = new Date(Date.UTC(2026, 10, 28 + index));
  const [month, day] = [date.getUTCMonth() + 1, date.getUTCDate()];
  return { label: `${month}/${day}`, title: `${month}월 ${day}일 ${"일월화수목금토"[date.getUTCDay()]}요일` };
});
const REVENUE = [
  { name: "이번 30일", values: wave(30, 3_100_000, 900_000, 0.4) },
  { name: "앞 30일", values: wave(30, 2_600_000, 700_000, 2.1), color: "neutral" as const, dashed: true },
];
const VISITS = [
  { name: "검색", values: wave(30, 880, 150, 0.9) },
  { name: "광고", values: wave(30, 560, 190, 2.6) },
  { name: "직접 입력", values: wave(30, 300, 80, 4.4) },
];
const WEEKS = ["11월 4주", "12월 1주", "12월 2주", "12월 3주", "12월 4주"];
const PAYMENTS = [
  { name: "카드", values: [212, 238, 226, 281, 304] },
  { name: "간편결제", values: [148, 171, 190, 214, 246] },
  { name: "계좌이체", values: [41, 38, 52, 47, 58] },
];
const TIERS = [{ label: "새싹", value: 1840 }, { label: "일반", value: 2960 }, { label: "단골", value: 1120 }, { label: "으뜸", value: 380 }];
const PRODUCTS = ["겨울 이불 세트", "전기 주전자", "두꺼운 양말 묶음", "책상 등", "머그컵"];
const WEEKDAYS = [..."월화수목금토일"].map((label) => ({ label, title: `${label}요일` }));
const HOURS = Array.from({ length: 24 }, (_, hour) => ({ label: `${hour}`, title: `${hour}시` }));
const HEAT = WEEKDAYS.map((_, row) => HOURS.map((_, hour) => (hour < 6 ? 0 : Math.max(0, Math.round(14 * Math.sin(((hour - 6) / 18) * Math.PI) + (row > 4 ? 6 : 0) + 3 * Math.sin(hour * 2.3 + row))))));
const STEPS = [{ label: "방문", value: 4820 }, { label: "회원 가입", value: 1690 }, { label: "첫 주문", value: 610 }, { label: "다시 주문", value: 240 }];

const Tile = ({ name, value, change, values }: { name: string; value: string; change: string; values: number[] }) => (
  <Card>
    <p style={{ margin: 0, fontSize: 13, color: "var(--dds-color-fg-neutral-weak)" }}>{name}</p>
    <p style={{ margin: "2px 0", fontSize: 22, fontWeight: 600 }}>{value}</p>
    <p style={{ margin: "0 0 8px", fontSize: 13, color: "var(--dds-color-fg-neutral-weak)" }}>{change}</p>
    <Sparkline values={values} />
  </Card>
);

const wide = { gridColumn: "1 / -1" };

function Board({ palette = "categorical", layout = "stacked" }: { palette?: ChartPalette; layout?: "grouped" | "stacked" }) {
  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))" }}>
      <Tile name="매출" value="9,824만 원" change="앞 30일보다 12.4% 늘었습니다" values={wave(12, 60, 18, 0.2)} />
      <Tile name="주문" value="1,916건" change="앞 30일보다 8.1% 늘었습니다" values={wave(12, 50, 14, 1.4)} />
      <Card style={wide}>
        <ChartFrame title="일별 매출" description="최근 30일"><LineChart area categories={DAYS} series={REVENUE} format={won} /></ChartFrame>
      </Card>
      <Card style={wide}>
        <ChartFrame title="들어온 길" description="최근 30일 하루 방문자"><LineChart categories={DAYS} series={VISITS} palette={palette} format={unit("명")} /></ChartFrame>
      </Card>
      <Card style={wide}>
        <ChartFrame title="결제 수단별 주문" description="최근 5주"><BarChart layout={layout} categories={WEEKS} series={PAYMENTS} palette={palette} format={unit("건")} /></ChartFrame>
      </Card>
      <Card>
        <ChartFrame title="등급별 회원" description="12월 27일 기준"><DonutChart items={TIERS} valueName="회원" palette={palette} format={unit("명")} /></ChartFrame>
      </Card>
      <Card>
        <ChartFrame title="많이 팔린 상품" description="최근 30일"><BarChart orientation="horizontal" categories={PRODUCTS} series={[{ name: "판매", values: [412, 365, 298, 176, 121] }]} format={unit("개")} /></ChartFrame>
      </Card>
      <Card style={wide}>
        <ChartFrame title="요일·시간대별 주문" description="최근 30일 하루 평균"><Heatmap rows={WEEKDAYS} columns={HOURS} values={HEAT} valueName="주문" format={unit("건")} /></ChartFrame>
      </Card>
      <Card style={wide}>
        <ChartFrame title="가입에서 주문까지" description="최근 30일"><FunnelChart steps={STEPS} valueName="사람" format={unit("명")} /></ChartFrame>
      </Card>
    </div>
  );
}

/** 색과 막대 놓는 법을 바꿔 본다. Playwright가 `chart--functional-demo`를 쓴다. */
export const FunctionalDemo: StoryObj<typeof meta> = {
  name: "Functional demo",
  render: function Demo() {
    const [palette, setPalette] = React.useState<ChartPalette>("categorical");
    const [layout, setLayout] = React.useState<"grouped" | "stacked">("stacked");
    return (
      <div style={{ display: "grid", gap: 16, maxWidth: 760, margin: "0 auto", padding: 16 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          <RadioGroup.Root variant="segmented" aria-label="색" value={palette} onValueChange={(value) => setPalette(value as ChartPalette)}>
            <RadioGroup.Item value="categorical">여러 색</RadioGroup.Item>
            <RadioGroup.Item value="ordinal">청록 농도</RadioGroup.Item>
          </RadioGroup.Root>
          <RadioGroup.Root variant="segmented" aria-label="막대" value={layout} onValueChange={(value) => setLayout(value as "grouped" | "stacked")}>
            <RadioGroup.Item value="stacked">쌓기</RadioGroup.Item>
            <RadioGroup.Item value="grouped">나란히</RadioGroup.Item>
          </RadioGroup.Root>
        </div>
        <Board palette={palette} layout={layout} />
      </div>
    );
  },
};

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section style={{ width: 460 }}>
    <h2 style={{ margin: "0 0 12px", fontSize: 14 }}>{title}</h2>
    {children}
  </section>
);

/** 여러 색과 농도, 그리고 음수·빈 값·점 하나처럼 그리기 까다로운 값. */
export const StateMatrix: StoryObj<typeof meta> = {
  name: "State matrix",
  render: () => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 40, padding: 24, alignItems: "flex-start" }}>
      <Section title="여러 색"><Board /></Section>
      <Section title="청록 농도, 나란한 막대"><Board palette="ordinal" layout="grouped" /></Section>
      <Section title="까다로운 값">
        <div style={{ display: "grid", gap: 24 }}>
          <LineChart label="여섯 계열" categories={["1월", "2월", "3월"]} series={[1, 2, 3, 4, 5, 6].map((n) => ({ name: `계열 ${n}`, values: [n * 8, n * 9, n * 10] }))} />
          <LineChart label="음수와 빈 값" categories={["1월", "2월", "3월", "4월", "5월", "6월"]} series={[{ name: "이익", values: [12, -8, null, 5, null, 14] }]} />
          <LineChart label="점 하나" height={140} categories={["12월"]} series={[{ name: "매출", values: [30] }]} />
          <BarChart label="음수 막대" categories={["1월", "2월", "3월"]} series={[{ name: "입금", values: [30, 42, 38] }, { name: "출금", values: [-22, -31, -45] }]} layout="stacked" />
          <BarChart label="눕힌 여러 계열" orientation="horizontal" categories={["아주 길어서 한 줄에 다 들어가지 않는 상품 이름을 가진 겨울 이불 세트와 베개 묶음", "머그컵"]} series={PAYMENTS.slice(0, 2)} />
          <DonutChart label="조각 하나" valueName="회원" items={[{ label: "일반", value: 10 }]} />
          <LineChart label="표" view="table" categories={DAYS.slice(0, 3)} series={REVENUE} format={won} />
          <LineChart label="빈 차트" categories={[]} series={[]} />
        </div>
      </Section>
    </div>
  ),
};

/** 값을 기다리는 자리. 버튼을 누르면 값이 온다. */
export const Loading: StoryObj<typeof meta> = {
  render: function Loading() {
    const [loading, setLoading] = React.useState(true);
    const none = <T,>(items: T[]) => (loading ? [] : items);
    return (
      <div style={{ display: "grid", gap: 24, padding: 24, maxWidth: 960 }}>
        <button type="button" onClick={() => setLoading(!loading)}>{loading ? "값이 옴" : "다시 불러오기"}</button>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 32, alignItems: "start" }}>
          <LineChart data-testid="line" label="매출" loading={loading} categories={DAYS} series={none(REVENUE.slice(0, 1))} />
          <BarChart data-testid="bars" label="결제" loading={loading} categories={WEEKS} series={none(PAYMENTS.slice(0, 1))} />
          <BarChart data-testid="rows" label="많이 팔린 상품" orientation="horizontal" loading={loading} categories={PRODUCTS} series={loading ? [{ name: "판매", values: [] }] : [{ name: "판매", values: [412, 365, 298, 176, 121] }]} />
          <DonutChart data-testid="donut" label="등급" valueName="회원" loading={loading} items={none(TIERS)} />
          <FunnelChart data-testid="funnel" label="등급별 회원" valueName="회원" loading={loading} steps={none(TIERS)} />
          <Heatmap data-testid="heat" label="요일과 시간별 주문" valueName="주문" loading={loading} rows={WEEKDAYS} columns={HOURS} values={none(WEEKDAYS.map((_, row) => HOURS.map((_, hour) => (row * 7 + hour * 5) % 23)))} />
        </div>
      </div>
    );
  },
};
