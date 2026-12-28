import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, RadioGroup, Skeleton, SkeletonGroup, SkeletonText } from "@dg-design/react";
import * as React from "react";

const RADII = ["none", "small", "medium", "full"] as const;

const meta = {
  title: "Skeleton",
  component: Skeleton,
  args: { radius: "medium", style: { width: 160, height: 20 } },
  argTypes: { radius: { control: "radio", options: RADII } },
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const FunctionalDemo: Story = {
  name: "Functional demo",
  render: (args) => <Skeleton {...args} />,
};

export const StateMatrix: Story = {
  name: "State matrix",
  render: () => (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 24, padding: 24 }}>
      {RADII.map((radius) => (
        <div key={radius} style={{ display: "grid", gap: 8 }}>
          <span style={{ font: "500 12px sans-serif" }}>{radius}</span>
          <Skeleton radius={radius} style={{ width: radius === "full" ? 72 : 160, height: 24 }} />
        </div>
      ))}
      <div>
        <h3 style={{ margin: 0, fontSize: 20, lineHeight: 1.4 }}><SkeletonText style={{ width: "50%" }} /></h3>
        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6 }}><SkeletonText lines={3} /></p>
      </div>
    </div>
  ),
};

const PEOPLE = [["김하늘", "디자인팀 · 오늘 09:12"], ["박도윤", "운영팀 · 어제 18:40"], ["이서준", "고객지원팀 · 12월 26일"]] as const;
const TEXT: React.CSSProperties = { flex: 1, fontSize: 16, lineHeight: 1.5 };
const SMALL: React.CSSProperties = { display: "block", fontSize: 14 };

const Row = ({ face, children }: { face: React.ReactNode; children: React.ReactNode }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>{face}<div style={TEXT}>{children}</div></div>
);

/** 응답이 걸리는 시간을 골라 본다. 0.1초면 자리가 보이지 않는다. */
export const Loading: Story = {
  render: function Loading() {
    const [animation, setAnimation] = React.useState<"wave" | "pulse" | "shimmer">("wave");
    const [loading, setLoading] = React.useState(false);
    const [count, setCount] = React.useState(0);
    const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
    const load = (ms: number) => {
      setLoading(true);
      clearTimeout(timer.current);
      if (ms) timer.current = setTimeout(() => { setLoading(false); setCount((now) => now + 1); }, ms);
    };
    return (
      <div style={{ display: "grid", gap: 20, maxWidth: 420 }}>
        <RadioGroup.Root variant="segmented" aria-label="빛의 움직임" value={animation} onValueChange={(value) => setAnimation(value as typeof animation)}>
          <RadioGroup.Item value="wave">한 줄기 빛</RadioGroup.Item>
          <RadioGroup.Item value="pulse">함께 숨쉬기</RadioGroup.Item>
          <RadioGroup.Item value="shimmer">칸마다</RadioGroup.Item>
        </RadioGroup.Root>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {[100, 300, 2000].map((ms) => <Button key={ms} size="small" variant="weak" onClick={() => load(ms)}>{ms / 1000}초</Button>)}
          <Button size="small" variant="weak" onClick={() => load(0)}>끝나지 않음</Button>
        </div>
        <SkeletonGroup
          loading={loading}
          animation={animation}
          label="담당자를 불러오는 중입니다"
          fallback={PEOPLE.map(([name]) => (
            <Row key={name} face={<Skeleton radius="full" style={{ width: 44, height: 44, flexShrink: 0 }} />}>
              <b><SkeletonText style={{ width: "30%" }} /></b>
              <small style={SMALL}><SkeletonText style={{ width: "55%" }} /></small>
            </Row>
          ))}
        >
          {PEOPLE.map(([name, about]) => (
            <Row key={name} face={<span style={{ width: 44, height: 44, borderRadius: "50%", background: "var(--dds-color-bg-brand-weak)" }} />}>
              <b>{name}</b>
              <small style={SMALL}>{about} · {count}번째</small>
            </Row>
          ))}
        </SkeletonGroup>
      </div>
    );
  },
};
