import type { Meta, StoryObj } from "@storybook/react-vite";
import { Sparkline } from "@dg-design/chart";
import { Card, Stat } from "@dg-design/react";

import { Caption, DensityColumns } from "./new-kinds-frame";

const meta = {
  title: "Stat",
  component: Stat,
  args: { label: "매출", value: "9,824만 원", change: "12.4%", trend: "up", intent: "positive", description: "앞 30일보다" },
} satisfies Meta<typeof Stat>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

const grid = { display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" } as const;
const wave = [40, 52, 46, 41, 38, 36, 44, 51, 60, 54, 47, 46, 45, 43];

/** 카드에 넣은 지표 넷과, 차이·추세선이 없는 지표, 좁은 칸의 긴 글. */
export const StateMatrix: Story = {
  name: "State matrix",
  render: () => (
    <DensityColumns>
      {() => (
        <>
          <div style={grid}>
            <Card>
              <Stat label="매출" value="9,824만 원" change="12.4%" trend="up" intent="positive" description="앞 30일보다">
                <Sparkline values={wave} height={28} />
              </Stat>
            </Card>
            <Card>
              <Stat label="새 회원" value="342명" change="3.0%" trend="down" intent="critical" description="앞 30일보다">
                <Sparkline values={[...wave].reverse()} height={28} />
              </Stat>
            </Card>
            <Card>
              <Stat label="환불" value="28건" change="5건" trend="up" intent="critical" description="앞 30일보다" />
            </Card>
            <Card>
              <Stat label="평균 준비 시간" value="1시간 20분" change="변화 없음" />
            </Card>
          </div>
          <Caption>값만, 좁은 칸</Caption>
          <div style={{ display: "flex", gap: 24 }}>
            <Stat label="대기 중인 승인" value="7건" />
            <Stat style={{ width: 132 }} label="이번 달에 다시 산 사람" value="1,204,000명" change="120.5%" trend="up" description="지난달 같은 날보다" />
          </div>
        </>
      )}
    </DensityColumns>
  ),
};
