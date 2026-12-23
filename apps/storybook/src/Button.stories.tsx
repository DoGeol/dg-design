import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, ButtonGroup, ChevronDownIcon, DropdownMenu } from "@dg-design/react";
import * as React from "react";

const INTENTS = ["brand", "neutral", "critical"] as const;
const VARIANTS = ["solid", "weak", "ghost", "outline"] as const;
const SIZES = ["xsmall", "small", "medium", "large"] as const;

const meta = {
  title: "Button",
  component: Button,
  argTypes: {
    intent: { control: "radio", options: INTENTS },
    variant: { control: "radio", options: VARIANTS },
    size: { control: "radio", options: SIZES },
    disabled: { control: "boolean" },
  },
  args: {
    intent: "brand",
    variant: "solid",
    size: "medium",
    disabled: false,
    children: "Button",
  },
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;

/** intent/variant/size/disabled를 컨트롤 패널에서 직접 조작하는 스토리 */
export const Playground: Story = {};

/**
 * intent(3) x variant(4) 그리드. 각 셀은 size(4) 행을 담은 서브 그리드라
 * 48조합 전체를 한 화면에서 육안 확인할 수 있다.
 */
function CombinationGrid({ disabled = false }: { disabled?: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
      {INTENTS.map((intent) => (
        <section key={intent}>
          <h2 style={{ font: "600 14px sans-serif", marginBottom: 12 }}>
            intent: {intent}
          </h2>
          <table style={{ borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th />
                {VARIANTS.map((variant) => (
                  <th
                    key={variant}
                    style={{
                      font: "500 12px sans-serif",
                      padding: 8,
                      textAlign: "left",
                    }}
                  >
                    {variant}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SIZES.map((size) => (
                <tr key={size}>
                  <th
                    style={{
                      font: "500 12px sans-serif",
                      padding: 8,
                      textAlign: "right",
                    }}
                  >
                    {size}
                  </th>
                  {VARIANTS.map((variant) => (
                    <td key={variant} style={{ padding: 8 }}>
                      <Button
                        intent={intent}
                        variant={variant}
                        size={size}
                        disabled={disabled}
                      >
                        Button
                      </Button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}

/** intent(3) x variant(4) x size(4) = 48조합 전체 그리드 */
export const AllCombinations: Story = {
  render: () => <CombinationGrid />,
};

/** disabled 상태 48조합 — hover해도 색이 바뀌지 않는지 육안 확인용 */
export const Disabled: Story = {
  render: () => (
    <div style={{ overflowX: "auto" }}>
      <CombinationGrid disabled />
    </div>
  ),
};

const PlusIcon = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

/** iconOnly: size 4종 x variant 4종 + disabled. 아이콘은 xsmall 14, small·medium 16, large 20. */
export const IconOnly: Story = {
  name: "Icon only",
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, padding: 24 }}>
      {SIZES.map((size) => (
        <div key={size} style={{ display: "flex", gap: 12, alignItems: "center" }}>
          {VARIANTS.map((variant) => (
            <Button key={variant} iconOnly size={size} variant={variant} aria-label="추가">
              <PlusIcon size={size === "large" ? 20 : size === "xsmall" ? 14 : 16} />
            </Button>
          ))}
          <Button iconOnly size={size} disabled aria-label="추가 (비활성)">
            <PlusIcon size={size === "large" ? 20 : size === "xsmall" ? 14 : 16} />
          </Button>
        </div>
      ))}
    </div>
  ),
};

/**
 * 모션 데모: 로딩이 켜지고 꺼질 때 라벨과 중앙 Spinner가 교차하는지, 그동안 버튼 크기가
 * 그대로인지 본다. 처음은 정지 상태(로딩 꺼짐)이고 버튼을 눌러야 바뀐다.
 */
function MotionDemoView() {
  const [loading, setLoading] = React.useState(false);

  return (
    <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16, width: 320 }}>
      <div data-testid="motion-button">
        <Button loading={loading}>저장하기</Button>
      </div>

      <div data-testid="motion-icon-button">
        <Button loading={loading} intent="neutral" variant="weak">
          <span aria-hidden="true">★</span>
          즐겨찾기에 추가
        </Button>
      </div>

      <div data-testid="motion-full-button">
        <Button loading={loading} style={{ width: "100%" }}>
          전체 폭 버튼
        </Button>
      </div>

      <div data-testid="motion-none-button">
        <Button loading={loading} motion="none">
          모션 없음
        </Button>
      </div>

      <div data-testid="motion-aschild">
        <Button asChild variant="ghost">
          <a href="#none">링크형 버튼</a>
        </Button>
      </div>

      <button type="button" data-testid="toggle-loading" onClick={() => setLoading((on) => !on)}>
        로딩 토글
      </button>
    </div>
  );
}

export const MotionDemo: StoryObj<typeof meta> = {
  name: "Motion demo",
  render: () => <MotionDemoView />,
};

const LONG_LABEL = "선택한 예약 항목을 전부 삭제하고 닫기";

/** 긴 라벨과 좁은 이웃. 버튼은 부모보다 넓을 때만 줄바꿈하고, 이웃이 많은 줄에서 먼저 눌리지 않는다. */
export const LongLabelDemo: StoryObj<typeof meta> = {
  name: "Long label demo",
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, width: 280 }}>
      <div data-testid="block">
        <Button intent="critical">{`${LONG_LABEL} 목록으로 돌아가기`}</Button>
      </div>
      <div data-testid="full">
        <Button style={{ width: "100%" }}>{`${LONG_LABEL} 목록으로 돌아가기`}</Button>
      </div>
      <div data-testid="icon">
        <Button>
          <PlusIcon size={16} />
          {`${LONG_LABEL} 목록으로 돌아가기`}
        </Button>
      </div>
      <div data-testid="phone" style={{ width: 328 }}>
        <Button size="large">{`${LONG_LABEL} 목록으로 돌아가기`}</Button>
      </div>
      <div data-testid="pair" style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "flex-end" }}>
        <Button intent="neutral" variant="weak">
          취소
        </Button>
        <Button intent="critical">{`${LONG_LABEL} 목록으로 돌아가기`}</Button>
      </div>
      <div data-testid="toolbar" style={{ display: "flex", gap: 8, minHeight: 80 }}>
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          자리가 모자라면 말줄임되어야 하는 아주 긴 화면 제목
        </span>
        <Button size="small">새로 만들기</Button>
      </div>
      <div data-testid="grid" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 8, minHeight: 80 }}>
        <span>옆 칸이 넓은 그리드 줄</span>
        <Button size="small">상세 보기</Button>
      </div>
      <div data-testid="fixed">
        <Button style={{ width: 80 }}>저장하기</Button>
      </div>
    </div>
  ),
};

function LoadingFormView() {
  const [saving, setSaving] = React.useState(false);
  const [submits, setSubmits] = React.useState(0);
  return (
    <form
      style={{ display: "flex", flexDirection: "column", gap: 12, alignItems: "flex-start" }}
      onSubmit={(event) => {
        event.preventDefault();
        setSubmits((count) => count + 1);
        setSaving(true);
      }}
    >
      <input aria-label="이름" />
      <Button type="submit" loading={saving}>
        저장
      </Button>
      <button type="button" onClick={() => setSaving(false)}>
        저장 끝내기
      </button>
      <output>{submits}</output>
      <Button asChild disabled intent="neutral" variant="weak">
        <a href="#moved">비활성 링크</a>
      </Button>
    </form>
  );
}

/** 저장 중에도 포커스가 버튼에 남고 다시 제출되지 않는다. 비활성 링크는 이동하지 않는다. */
export const LoadingFormDemo: StoryObj<typeof meta> = {
  name: "Loading form demo",
  render: () => <LoadingFormView />,
};

/**
 * xsmall(28) — 표 행·툴바 안의 작은 행동. 모바일 밀도에서는 보이는 크기 그대로 투명 영역만 44로 넓어진다.
 * VR 기능 테스트(`button--xsmall-touch-demo`)가 조작 영역을 잰다.
 */
export const XsmallTouchDemo: StoryObj<typeof meta> = {
  name: "Xsmall touch demo",
  render: () => (
    <div style={{ display: "flex", gap: 48, padding: 24 }}>
      {[undefined, "mobile"].map((density) => (
        <section key={density ?? "desktop"} data-dds-density={density}>
          <h2 style={{ font: "600 14px sans-serif", margin: "0 0 12px" }}>{density ?? "desktop"}</h2>
          <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
            <Button size="xsmall" intent="neutral" variant="weak">
              편집
            </Button>
            <Button size="xsmall" intent="neutral" variant="ghost" iconOnly aria-label={`추가 ${density ?? "desktop"}`}>
              <PlusIcon size={14} />
            </Button>
          </div>
        </section>
      ))}
    </div>
  ),
};

/** 주 버튼과 메뉴 버튼 한 쌍. */
function Pair({
  label,
  first,
  second,
  ...button
}: { label: string; first?: React.ComponentProps<typeof Button>; second?: React.ComponentProps<typeof Button> } & Pick<
  React.ComponentProps<typeof Button>,
  "intent" | "variant" | "size"
>) {
  return (
    <ButtonGroup aria-label={label}>
      <Button type="button" {...button} {...first}>{first?.children ?? "발행"}</Button>
      <Button type="button" iconOnly aria-label={`${label} 더 고르기`} {...button} {...second}>
        <ChevronDownIcon size={16} />
      </Button>
    </ButtonGroup>
  );
}

function GroupDemoView() {
  const [submits, setSubmits] = React.useState(0);
  const [picked, setPicked] = React.useState("");
  return (
    <div style={{ display: "grid", gap: 24, padding: 24, justifyItems: "start" }}>
      <form
        style={{ display: "flex", gap: 8, alignItems: "center" }}
        onSubmit={(event) => {
          event.preventDefault();
          setSubmits((count) => count + 1);
        }}
      >
        <input aria-label="제목" />
        <ButtonGroup aria-label="발행">
          <Button type="submit">발행</Button>
          <DropdownMenu.Root placement="bottom-end">
            <DropdownMenu.Trigger asChild>
              <Button type="button" iconOnly aria-label="다른 발행 방법">
                <ChevronDownIcon size={16} />
              </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Content>
              <DropdownMenu.Item onSelect={() => setPicked("예약 발행")}>예약 발행</DropdownMenu.Item>
              <DropdownMenu.Item onSelect={() => setPicked("초안으로 저장")}>초안으로 저장</DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Root>
        </ButtonGroup>
        <output>{`제출 ${submits} ${picked}`}</output>
      </form>

      {INTENTS.map((intent) => (
        <div key={intent} style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center" }}>
          {VARIANTS.map((variant) => (
            <Pair key={variant} label={`${intent} ${variant}`} intent={intent} variant={variant} />
          ))}
        </div>
      ))}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center" }}>
        {VARIANTS.map((variant) => (
          <Pair key={variant} label={`비활성 ${variant}`} variant={variant} first={{ disabled: true }} second={{ disabled: true }} />
        ))}
        <Pair label="뒤만 비활성" variant="outline" second={{ disabled: true }} />
        <Pair label="앞만 비활성" variant="outline" first={{ disabled: true }} />
        <Pair label="로딩" first={{ loading: true }} second={{ disabled: true }} />
      </div>
      <div style={{ display: "flex", gap: 48, alignItems: "center" }}>
        {SIZES.map((size) => (
          <Pair key={size} label={size} size={size} />
        ))}
      </div>
      <div dir="rtl" style={{ display: "flex", gap: 48, alignItems: "center" }}>
        <Pair label="rtl" />
        <Pair label="rtl xsmall" size="xsmall" />
      </div>
      <ButtonGroup aria-label="세 개">
        <Button intent="neutral" variant="weak">이전</Button>
        <Button intent="neutral" variant="weak">오늘</Button>
        <Button intent="neutral" variant="weak">다음</Button>
      </ButtonGroup>
      {/* 세로로 늘리는 부모 안에서도 버튼 높이는 그대로다. */}
      <div data-testid="stretch" style={{ display: "flex", minHeight: 80 }}>
        <Pair label="늘리는 부모" />
      </div>
      <div data-testid="narrow" style={{ width: 160 }}>
        <Pair label="좁은 폭" first={{ children: "예약한 시간에 맞춰 전체 공개로 발행" }} />
      </div>
      {/* asChild는 줄바꿈하지 않으니 라벨이 눌리는 대신 부모를 넘는다. */}
      <div style={{ width: 160 }}>
        <Pair label="좁은 폭 링크" first={{ asChild: true, children: <a href="#publish">예약한 시간에 맞춰 전체 공개로 발행</a> }} />
      </div>
    </div>
  );
}

/** 붙인 버튼(ButtonGroup). 메뉴는 닫힌 상태로 시작한다. */
export const GroupDemo: StoryObj<typeof meta> = {
  name: "Group demo",
  render: () => <GroupDemoView />,
};
