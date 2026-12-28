import type { Meta, StoryObj } from "@storybook/react-vite";
import { BarChart, ChartFrame, type ChartRange, DonutChart, FunnelChart, LineChart } from "@dg-design/chart";
import { Button } from "@dg-design/react/button";
import { Card } from "@dg-design/react/card";
import { RadioGroup } from "@dg-design/react/radio-group";
import * as React from "react";

const meta = { title: "Chart Range" } satisfies Meta;
export default meta;

const won = (value: number) => `${value.toLocaleString("ko-KR")}원`;
const DAYS = Array.from({ length: 21 }, (_, index) => ({ label: `12/${index + 7}`, title: `12월 ${index + 7}일` }));
const WEEKS = ["11월 4주", "12월 1주", "12월 2주", "12월 3주", "12월 4주"];
const wave = (base: number, size: number, seed: number) =>
  DAYS.map((_, i) => Math.round((base + size * Math.sin(i * 0.9 + seed) + (size / 2) * Math.sin(i * 2.1 + seed * 2)) / 1000) * 1000);
const SHOPS = [
  { name: "강남점", sales: wave(3_100_000, 620_000, 0), orders: [[212, 238, 226, 281, 304], [148, 171, 190, 214, 246], [41, 38, 52, 47, 0]], tiers: [1840, 2960, 1120, 380], steps: [4820, 1690, 610, 240] },
  { name: "부산점", sales: wave(2_100_000, 540_000, 2), orders: [[120, 131, 150, 148, 172], [96, 118, 102, 139, 131], [60, 52, 71, 66, 80]], tiers: [900, 1200, 860, 410], steps: [2600, 1310, 720, 390] },
  { name: "대전점", sales: wave(1_300_000, 480_000, 4), orders: [[64, 70, 58, 82, 77], [88, 81, 97, 110, 126], [22, 30, 26, 24, 33]], tiers: [610, 380, 290, 60], steps: [1900, 420, 130, 90] },
];

/** 지점을 바꾸면 값이 이어서 움직이고, 고른 구간의 합계를 앱이 계산한다. */
export const FunctionalDemo: StoryObj<typeof meta> = {
  name: "Functional demo",
  render: function Demo() {
    const [at, setAt] = React.useState(0);
    const [week, setWeek] = React.useState(false);
    const [range, setRange] = React.useState<ChartRange | null>(null);
    const [told, setTold] = React.useState(0);
    const shop = SHOPS[at]!;
    const days = week ? DAYS.slice(-7) : DAYS;
    const sales = week ? shop.sales.slice(-7) : shop.sales;
    const picked = range && range.end < days.length ? range : { start: 0, end: days.length - 1 };
    const sum = sales.slice(picked.start, picked.end + 1).reduce((total, value) => total + value, 0);
    return (
      <div style={{ display: "grid", gap: 16, maxWidth: 760, margin: "0 auto", padding: 16 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          <RadioGroup.Root variant="segmented" aria-label="지점" value={shop.name} onValueChange={(name) => setAt(SHOPS.findIndex((item) => item.name === name))}>
            {SHOPS.map((item) => <RadioGroup.Item key={item.name} value={item.name}>{item.name}</RadioGroup.Item>)}
          </RadioGroup.Root>
          <Button size="small" variant="weak" onClick={() => setWeek(!week)}>{week ? "21일 보기" : "7일 보기"}</Button>
        </div>
        <Card>
          <ChartFrame title="일별 매출" description={`${days[picked.start]!.title} ~ ${days[picked.end]!.title} 합계 ${won(sum)}`} actions={range ? <Button size="xsmall" intent="neutral" variant="ghost" onClick={() => setRange(null)}>구간 풀기</Button> : null}>
            <LineChart
              area
              categories={days}
              series={[{ name: "매출", values: sales }]}
              format={won}
              range={range}
              onRangeChange={(next) => {
                setRange(next);
                setTold(told + 1);
              }}
            />
          </ChartFrame>
        </Card>
        <p>알림 <output>{told}</output>번</p>
        <Card>
          <ChartFrame title="결제 수단별 주문">
            <BarChart layout="stacked" categories={WEEKS} series={["카드", "간편결제", "계좌이체"].map((name, index) => ({ name, values: shop.orders[index]! }))} onRangeChange={() => {}} />
          </ChartFrame>
        </Card>
        <Card>
          <ChartFrame title="등급별 회원"><DonutChart valueName="회원" palette="ordinal" items={["새싹", "일반", "단골", "으뜸"].map((label, index) => ({ label, value: shop.tiers[index]! }))} /></ChartFrame>
        </Card>
        <Card>
          <ChartFrame title="가입에서 주문까지"><FunnelChart valueName="사람" steps={["방문", "회원 가입", "첫 주문", "다시 주문"].map((label, index) => ({ label, value: shop.steps[index]! }))} /></ChartFrame>
        </Card>
      </div>
    );
  },
};

/** 구간을 고른 선, 막대, 표. */
export const StateMatrix: StoryObj<typeof meta> = {
  name: "State matrix",
  render: () => {
    const lines = [{ name: "강남점", values: SHOPS[0]!.sales }, { name: "부산점", values: SHOPS[1]!.sales }];
    const bars = ["카드", "간편결제"].map((name, index) => ({ name, values: SHOPS[0]!.orders[index]! }));
    const pick = () => {};
    return (
      <div style={{ display: "grid", gap: 32, maxWidth: 560, padding: 24 }}>
        <LineChart label="가운데" categories={DAYS} series={lines} range={{ start: 6, end: 12 }} onRangeChange={pick} />
        <LineChart label="끝까지" categories={DAYS} series={lines} range={{ start: 14, end: 20 }} onRangeChange={pick} />
        <BarChart label="쌓은 막대" layout="stacked" categories={WEEKS} series={bars} range={{ start: 1, end: 3 }} onRangeChange={pick} />
        <BarChart label="하나만" categories={WEEKS} series={bars} range={{ start: 2, end: 2 }} onRangeChange={pick} />
        <LineChart label="표" view="table" categories={DAYS.slice(0, 5)} series={lines} format={won} range={{ start: 1, end: 3 }} onRangeChange={pick} />
      </div>
    );
  },
};

/** 값 500개를 이어서 바꾼다. 프레임이 밀리는지 재는 데 쓴다. */
export const Many: StoryObj<typeof meta> = {
  render: function ManyStory() {
    const [seed, setSeed] = React.useState(0);
    return (
      <div style={{ maxWidth: 900, padding: 16 }}>
        <Button onClick={() => setSeed(seed + 1)}>값 바꾸기</Button>
        <LineChart label="값 500개" categories={Array.from({ length: 500 }, (_, i) => `${i}`)} series={[0, 1, 2].map((line) => ({ name: `계열 ${line}`, values: Array.from({ length: 500 }, (_, i) => 500 + Math.round(200 * Math.sin(i / 9 + seed + line * 2) + line * 90)) }))} />
      </div>
    );
  },
};
