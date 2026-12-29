import type { Meta, StoryObj } from "@storybook/react-vite";
import { Field } from "@dg-design/react/field";
import { TimeField } from "@dg-design/react/time-field";
import * as React from "react";

import { Caption, DensityColumns } from "./new-kinds-frame";

const meta = { title: "TimeField" } satisfies Meta;
export default meta;

/** Playwright가 `timefield--functional-demo`를 쓴다. */
function Demo() {
  const [start, setStart] = React.useState<string | null>("14:15");
  const [end, setEnd] = React.useState<string | null>("15:00");
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 160px)", gap: 12, padding: 24 }}>
      <Field.Root>
        <Field.Label>시작</Field.Label>
        <TimeField value={start} onValueChange={setStart} />
      </Field.Root>
      <Field.Root>
        <Field.Label>끝</Field.Label>
        <TimeField value={end} startTime={start} onValueChange={setEnd} />
      </Field.Root>
      <p data-testid="log">{`${start}~${end}`}</p>
    </div>
  );
}

export const FunctionalDemo: StoryObj<typeof meta> = { name: "Functional demo", render: () => <Demo /> };

export const StateMatrix: StoryObj<typeof meta> = {
  name: "State matrix",
  render: () => (
    <DensityColumns>
      {() => (
        <div style={{ display: "grid", gap: 12, maxWidth: 220 }}>
          <Caption>값 있음 · 빈 칸 · 24시간제</Caption>
          <TimeField aria-label="값" value="14:30" />
          <TimeField aria-label="빈 칸" placeholder="오전 9:00" />
          <TimeField aria-label="24시간제" value="09:05" hourCycle={24} />
          <Caption>오류 · 읽기 전용 · 비활성</Caption>
          <TimeField aria-label="오류" value="09:00" aria-invalid />
          <TimeField aria-label="읽기 전용" value="09:00" readOnly />
          <TimeField aria-label="비활성" value="09:00" disabled />
        </div>
      )}
    </DensityColumns>
  ),
};
