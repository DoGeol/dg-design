import type { Meta, StoryObj } from "@storybook/react-vite";
import { Field, Tabs, TextField } from "@dg-design/react";
import * as React from "react";

import { Caption, DensityColumns } from "./new-kinds-frame";

// RadioGroup과 같은 이유로 component를 지정하지 않는다 — barrel엔 Tabs 객체 하나뿐이라
// 개별 compound의 컴포넌트 타입에 이름을 붙일 수 없다(TS4023). 모든 스토리가 render를 쓴다.
const meta = {
  title: "Tabs",
} satisfies Meta;

export default meta;

/**
 * 기본 데모. 기능 테스트(Playwright)가 이 스토리 id(`tabs--functional-demo`)를 쓴다 —
 * 탭 3개·패널마다 입력 하나 구성을 바꾸지 않는다. 비활성 Content가 언마운트가 아니라
 * hidden으로 남는다는 계약(폼 상태 보존)을 입력에 값을 채운 채 탭을 오가며 확인하는 용도다.
 */
export const FunctionalDemo: StoryObj<typeof meta> = {
  name: "Functional demo",
  render: () => (
    <div style={{ padding: 24, maxWidth: 360 }}>
      <Tabs.Root defaultValue="basic">
        <Tabs.List aria-label="사용자 설정">
          <Tabs.Trigger value="basic">기본 정보</Tabs.Trigger>
          <Tabs.Trigger value="contact">연락처</Tabs.Trigger>
          <Tabs.Trigger value="permission">권한</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="basic">
          <Field.Root>
            <Field.Label>이름</Field.Label>
            <TextField placeholder="홍길동" />
          </Field.Root>
        </Tabs.Content>
        <Tabs.Content value="contact">
          <Field.Root>
            <Field.Label>이메일</Field.Label>
            <TextField placeholder="you@example.com" />
          </Field.Root>
        </Tabs.Content>
        <Tabs.Content value="permission">
          <Field.Root>
            <Field.Label>역할</Field.Label>
            <TextField placeholder="관리자" />
          </Field.Root>
        </Tabs.Content>
      </Tabs.Root>
    </div>
  ),
};

/**
 * 모션 데모: 포인터로 고른 탭만 밑줄이 이동하는지 확인한다. 처음은 정지 상태이며
 * 라벨 길이가 제각각이라 위치와 폭을 같이 맞춰야 한다. 패널 안 입력으로 상태 보존도 같이 본다.
 */
function MotionDemoView() {
  const [value, setValue] = React.useState("summary");
  const [rtl, setRtl] = React.useState(false);
  const [extra, setExtra] = React.useState(false);

  return (
    <div
      dir={rtl ? "rtl" : "ltr"}
      style={{ padding: 24, display: "flex", flexDirection: "column", gap: 24 }}
    >
      <div data-testid="motion-tabs">
        <Tabs.Root value={value} onValueChange={setValue}>
          <Tabs.List aria-label="계정">
            <Tabs.Trigger value="summary">요약</Tabs.Trigger>
            <Tabs.Trigger value="billing">결제 및 정산 내역</Tabs.Trigger>
            <Tabs.Trigger value="alerts">알림</Tabs.Trigger>
            {extra ? <Tabs.Trigger value="logs">감사 로그</Tabs.Trigger> : null}
          </Tabs.List>
          <Tabs.Content value="summary">요약 패널</Tabs.Content>
          <Tabs.Content value="billing">
            <label htmlFor="motion-memo">메모</label>
            <input id="motion-memo" />
          </Tabs.Content>
          <Tabs.Content value="alerts">알림 패널</Tabs.Content>
          {extra ? <Tabs.Content value="logs">감사 로그 패널</Tabs.Content> : null}
        </Tabs.Root>
      </div>

      <div data-testid="motion-none-tabs">
        <Tabs.Root defaultValue="summary" motion="none">
          <Tabs.List aria-label="모션 없음">
            <Tabs.Trigger value="summary">요약</Tabs.Trigger>
            <Tabs.Trigger value="billing">결제 및 정산 내역</Tabs.Trigger>
          </Tabs.List>
          <Tabs.Content value="summary">요약 패널</Tabs.Content>
          <Tabs.Content value="billing">결제 패널</Tabs.Content>
        </Tabs.Root>
      </div>

      <div data-testid="motion-responsive-tabs">
        <Tabs.Root defaultValue="summary" responsive={600}>
          <Tabs.List aria-label="반응형">
            <Tabs.Trigger value="summary">요약</Tabs.Trigger>
            <Tabs.Trigger value="billing">결제 및 정산 내역</Tabs.Trigger>
          </Tabs.List>
          <Tabs.Content value="summary">요약 패널</Tabs.Content>
          <Tabs.Content value="billing">결제 패널</Tabs.Content>
        </Tabs.Root>
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" data-testid="set-alerts" onClick={() => setValue("alerts")}>
          프로그램 선택
        </button>
        <button type="button" data-testid="toggle-rtl" onClick={() => setRtl((on) => !on)}>
          RTL 토글
        </button>
        <button type="button" data-testid="toggle-extra" onClick={() => setExtra((on) => !on)}>
          탭 추가/제거
        </button>
      </div>
    </div>
  );
}

export const MotionDemo: StoryObj<typeof meta> = {
  name: "Motion demo",
  render: () => <MotionDemoView />,
};

/** VR 기준. FunctionalDemo와 안 겹치게 폼 없이 트리거·패널 시각만 담은 단순 3탭 구성. */
export const StateMatrix: StoryObj<typeof meta> = {
  name: "State matrix",
  render: () => (
    <div style={{ padding: 24, maxWidth: 320 }}>
      <Tabs.Root defaultValue="a">
        <Tabs.List aria-label="상태 확인용 탭">
          <Tabs.Trigger value="a">탭 A</Tabs.Trigger>
          <Tabs.Trigger value="b">탭 B</Tabs.Trigger>
          <Tabs.Trigger value="c">탭 C</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="a">A 패널 내용</Tabs.Content>
        <Tabs.Content value="b">B 패널 내용</Tabs.Content>
        <Tabs.Content value="c">C 패널 내용</Tabs.Content>
      </Tabs.Root>
    </div>
  ),
};

const Drawn = ({ name }: { name: string }) => {
  const [at] = React.useState(() => new Date().toLocaleTimeString("ko"));
  return <p>{name}: {at}에 처음 그렸습니다</p>;
};
function LazyDemoView() {
  const [count, setCount] = React.useState(3);
  return (
    <div style={{ padding: 24, maxWidth: 420, display: "grid", gap: 16 }}>
      <Tabs.Root defaultValue="all" lazy>
        <Tabs.List aria-label="알림">
          <Tabs.Trigger value="all">전체</Tabs.Trigger>
          <Tabs.Trigger value="unread" count={count}>읽지 않음</Tabs.Trigger>
          <Tabs.Trigger value="me">나에게</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="all"><Drawn name="전체" /></Tabs.Content>
        <Tabs.Content value="unread"><Drawn name="읽지 않음" /></Tabs.Content>
        <Tabs.Content value="me"><Drawn name="나에게" /></Tabs.Content>
      </Tabs.Root>
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" onClick={() => setCount((n) => n + 1)}>한 건 더</button>
        <button type="button" onClick={() => setCount(0)}>모두 읽음</button>
      </div>
    </div>
  );
}

/** 이름 뒤의 건수. 두 모양과 크기, 비활성, 0(숨김), 100 이상. */
export const CountStateMatrix: StoryObj<typeof meta> = {
  name: "Count state matrix",
  render: () => (
    <DensityColumns>
      {() =>
        (["badge", "text"] as const).map((countVariant) => (
          <React.Fragment key={countVariant}>
            <Caption>{countVariant}</Caption>
            {(["medium", "small"] as const).map((size) => (
              <Tabs.Root key={size} defaultValue="unread" size={size} countVariant={countVariant} style={{ marginBottom: 16 }}>
                <Tabs.List aria-label={`${countVariant} ${size}`}>
                  <Tabs.Trigger value="all" count={128}>전체</Tabs.Trigger>
                  <Tabs.Trigger value="unread" count={3}>읽지 않음</Tabs.Trigger>
                  <Tabs.Trigger value="none" count={0}>나에게</Tabs.Trigger>
                  <Tabs.Trigger value="off" count={12} disabled>보관</Tabs.Trigger>
                </Tabs.List>
              </Tabs.Root>
            ))}
          </React.Fragment>
        ))
      }
    </DensityColumns>
  ),
};

/** 처음 열 때 내용을 그린다. 그린 때를 적어 두어 다시 열어도 그대로인지 본다. */
export const LazyDemo: StoryObj<typeof meta> = {
  name: "Lazy demo",
  render: () => <LazyDemoView />,
};

export const Responsive: StoryObj<typeof meta> = {
  name: "Responsive",
  render: () => (
    <div style={{ padding: 24, width: "100%", maxWidth: 800, boxSizing: "border-box" }}>
      <p style={{ marginBottom: 12, fontSize: 13, color: "var(--dds-color-fg-neutral-weak)" }}>
        화면 너비 600px 이상에서 탭 목록이 숨겨지고 모든 패널이 나란히 표시됩니다.
      </p>
      <Tabs.Root defaultValue="info" responsive={600}>
        <Tabs.List aria-label="반응형 탭">
          <Tabs.Trigger value="info">정보</Tabs.Trigger>
          <Tabs.Trigger value="settings">설정</Tabs.Trigger>
          <Tabs.Trigger value="logs">로그</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="info">
          <div style={{ padding: 16, border: "1px solid var(--dds-color-stroke-neutral-weak)", borderRadius: 8 }}>
            <h4 style={{ margin: 0, marginBottom: 8 }}>정보 패널</h4>
            <p style={{ margin: 0 }}>기본 정보가 표시됩니다.</p>
          </div>
        </Tabs.Content>
        <Tabs.Content value="settings">
          <div style={{ padding: 16, border: "1px solid var(--dds-color-stroke-neutral-weak)", borderRadius: 8 }}>
            <h4 style={{ margin: 0, marginBottom: 8 }}>설정 패널</h4>
            <p style={{ margin: 0 }}>설정 항목들이 표시됩니다.</p>
          </div>
        </Tabs.Content>
        <Tabs.Content value="logs">
          <div style={{ padding: 16, border: "1px solid var(--dds-color-stroke-neutral-weak)", borderRadius: 8 }}>
            <h4 style={{ margin: 0, marginBottom: 8 }}>로그 패널</h4>
            <p style={{ margin: 0 }}>시스템 로그가 표시됩니다.</p>
          </div>
        </Tabs.Content>
      </Tabs.Root>
    </div>
  ),
};

function OverflowDemoView() {
  const [value, setValue] = React.useState("1");
  return (
    <div style={{ padding: 16, minHeight: 2000 }}>
      <Tabs.Root value={value} onValueChange={setValue}>
        <Tabs.List aria-label="프로젝트">
          {Array.from({ length: 20 }, (_, i) => (
            <Tabs.Trigger key={i} value={String(i + 1)}>
              프로젝트 {i + 1}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        <Tabs.Content value={value}>프로젝트 {value} 내용</Tabs.Content>
      </Tabs.Root>
      <button
        type="button"
        data-testid="select-15"
        style={{ position: "fixed", bottom: 16 }}
        onClick={() => setValue("15")}
      >
        프로그램 선택
      </button>
    </div>
  );
}

/** 화면보다 긴 탭 목록 — 목록만 가로로 스크롤되고 고른 탭이 보이는 자리로 온다. */
export const OverflowDemo: StoryObj<typeof meta> = {
  name: "Overflow demo",
  render: () => <OverflowDemoView />,
};
