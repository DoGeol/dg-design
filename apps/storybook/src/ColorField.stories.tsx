import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, ColorField, Dialog, Field } from "@dg-design/react";
import * as React from "react";

import { Caption, DensityColumns } from "./new-kinds-frame";

const SIZES = ["xsmall", "small", "medium", "large"] as const;

const meta = {
  title: "ColorField",
  component: ColorField,
  argTypes: {
    size: { control: "radio", options: SIZES },
    placeholder: { control: "text" },
    required: { control: "boolean" },
    disabled: { control: "boolean" },
    readOnly: { control: "boolean" },
  },
  args: { "aria-label": "강조색", size: "medium", placeholder: "#2b7fff", defaultValue: "#e5484d" },
} satisfies Meta<typeof ColorField>;

export default meta;

type Story = StoryObj<typeof meta>;

/** 크기와 기본색(placeholder)을 컨트롤 패널에서 바꿔 보는 스토리 */
export const Playground: Story = {
  decorators: [(Story) => <div style={{ maxWidth: 320 }}><Story /></div>],
};

const STATES = {
  기본: { defaultValue: "#2b7fff" },
  흰색: { defaultValue: "#ffffff" },
  검정: { defaultValue: "#000000" },
  "빈 칸": {},
  "빈 칸, 기본색 있음": { placeholder: "#2b7fff" },
  오류: { defaultValue: "#2b7fff", "aria-invalid": true },
  비활성: { defaultValue: "#2b7fff", disabled: true },
  "읽기 전용": { defaultValue: "#2b7fff", readOnly: true },
} satisfies Record<string, React.ComponentProps<typeof ColorField>>;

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
                  <ColorField size={size} {...props} />
                </Field.Root>
              ))}
            </div>
          </React.Fragment>
        ))
      }
    </DensityColumns>
  ),
};

/** 두 콜백과 저장이 불린 순서를 적는다. Playwright가 `colorfield--form-demo`를 쓴다. */
export const FormDemo: Story = {
  name: "Form demo",
  render: function FormDemo() {
    const [clicks, setClicks] = React.useState(0);
    const [log, setLog] = React.useState<string[]>([]);
    const add = (event: string, value: unknown) => setLog((prev) => [...prev, `${event} ${value || "없음"}`]);
    const callbacks = {
      onValueChange: (value: string | null) => add("change", value),
      onValueCommit: (value: string | null) => add("commit", value),
    };
    return (
      <form
        style={{ display: "grid", gap: 12, maxWidth: 320 }}
        onSubmit={(event) => {
          event.preventDefault();
          add("save", new FormData(event.currentTarget).get("accent"));
        }}
      >
        <Field.Root>
          <Field.Label>강조색</Field.Label>
          <ColorField name="accent" placeholder="#2b7fff" defaultValue="#e5484d" {...callbacks} />
        </Field.Root>
        {/* 오류 문구가 누르는 도중에 끼어들면 이 버튼이 밀려 클릭을 놓친다. */}
        <Button
          type="button"
          intent="neutral"
          variant="outline"
          size="xsmall"
          onClick={() => setClicks((count) => count + 1)}
        >
          미리보기 {clicks}
        </Button>
        <Field.Root>
          <Field.Label>배경색</Field.Label>
          <ColorField {...callbacks} />
        </Field.Root>
        <Button type="submit">저장</Button>
        <Dialog.Root>
          <Dialog.Trigger asChild>
            <Button type="button" intent="neutral" variant="outline">
              창에서 고르기
            </Button>
          </Dialog.Trigger>
          <Dialog.Overlay />
          <Dialog.Content>
            <Dialog.Title>문서 스타일</Dialog.Title>
            <Field.Root>
              <Field.Label>제목색</Field.Label>
              <ColorField defaultValue="#e5484d" {...callbacks} />
            </Field.Root>
          </Dialog.Content>
        </Dialog.Root>
        <output data-testid="log" style={{ whiteSpace: "pre-line" }}>
          {log.join("\n")}
        </output>
      </form>
    );
  },
};
