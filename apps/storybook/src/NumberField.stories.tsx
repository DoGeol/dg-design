import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, Field, NumberField } from "@dg-design/react";
import * as React from "react";

import { Caption, DensityColumns } from "./new-kinds-frame";

const SIZES = ["xsmall", "small", "medium", "large"] as const;

const meta = {
  title: "NumberField",
  component: NumberField,
  argTypes: {
    size: { control: "radio", options: SIZES },
    min: { control: "number" },
    max: { control: "number" },
    step: { control: "number" },
    grouping: { control: "boolean" },
    disabled: { control: "boolean" },
    readOnly: { control: "boolean" },
  },
  args: { "aria-label": "금액", size: "medium", min: 0, max: 5_000_000, defaultValue: 1_234_567, suffix: "원" },
} satisfies Meta<typeof NumberField>;

export default meta;

type Story = StoryObj<typeof meta>;

/** 범위·자릿수·쉼표를 컨트롤 패널에서 바꿔 보는 스토리 */
export const Playground: Story = {
  decorators: [(Story) => <div style={{ maxWidth: 320 }}><Story /></div>],
};

const STATES = {
  기본: { defaultValue: 1_234_567 },
  "빈 칸": { placeholder: "최소 금액" },
  단위: { defaultValue: 1_234_567, suffix: "원" },
  "쉼표 없음": { defaultValue: 2026, grouping: false, suffix: "년" },
  소수: { defaultValue: -12.5, step: 0.1, suffix: "°" },
  오류: { defaultValue: 1_234_567, "aria-invalid": true, suffix: "원" },
  비활성: { defaultValue: 1_234_567, disabled: true, suffix: "원" },
  "읽기 전용": { defaultValue: 1_234_567, readOnly: true, suffix: "원" },
} satisfies Record<string, React.ComponentProps<typeof NumberField>>;

/** 크기 3종 x 상태, 데스크톱과 모바일 밀도 */
export const StateMatrix: Story = {
  render: () => (
    <DensityColumns>
      {() =>
        SIZES.map((size) => (
          <React.Fragment key={size}>
            <Caption>size: {size}</Caption>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
              {Object.entries(STATES).map(([name, props]) => (
                <Field.Root key={name}>
                  <Field.Label>{name}</Field.Label>
                  <NumberField size={size} {...props} />
                </Field.Root>
              ))}
            </div>
          </React.Fragment>
        ))
      }
    </DensityColumns>
  ),
};

/** 저장·이웃한 버튼·pointerdown을 막는 캔버스. Playwright가 `numberfield--form-demo`를 쓴다. */
export const FormDemo: Story = {
  name: "Form demo",
  render: function FormDemo() {
    const [clicks, setClicks] = React.useState(0);
    const [saved, setSaved] = React.useState("저장 전");
    return (
      <form
        style={{ display: "grid", gap: 12, maxWidth: 320 }}
        onSubmit={(event) => {
          event.preventDefault();
          setSaved(`저장한 값 ${new FormData(event.currentTarget).get("amount")}`);
        }}
      >
        <Field.Root required>
          <Field.Label>할인 금액</Field.Label>
          <NumberField name="amount" min={1} max={50_000} suffix="원" defaultValue={1_234} />
        </Field.Root>
        {/* 오류 문구가 누르는 도중에 끼어들면 이 버튼이 밀려 클릭을 놓친다. */}
        <Button
          type="button"
          intent="neutral"
          variant="outline"
          size="xsmall"
          onClick={() => setClicks((count) => count + 1)}
        >
          계산 {clicks}
        </Button>
        <Button type="submit">저장</Button>
        <output>{saved}</output>
        {/* 이미지 편집기처럼 기본 동작을 막고 직접 blur를 부르는 영역. 여기를 누르면 mouseup이 오지 않는다. */}
        <div
          data-testid="canvas"
          style={{ height: 80, touchAction: "none", border: "1px dashed var(--dds-color-stroke-neutral)" }}
          onPointerDown={(event) => {
            event.preventDefault();
            (document.activeElement as HTMLElement | null)?.blur();
          }}
        />
      </form>
    );
  },
};
