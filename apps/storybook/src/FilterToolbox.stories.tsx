import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, Chip, Field, FilterChip, FilterToolbox, Select, TextField } from "@dg-design/react";
import * as React from "react";

import { DensityColumns } from "./new-kinds-frame";

const meta = {
  title: "FilterToolbox",
} satisfies Meta;

export default meta;

const STATUS = [
  { value: "all", label: "전체" },
  { value: "published", label: "발행됨" },
  { value: "draft", label: "초안" },
] as const;

function Toolbox({
  initialStatus = "published",
  initialMine = true,
  initialTags = ["접근성"],
  flush,
}: {
  initialStatus?: string;
  initialMine?: boolean;
  initialTags?: string[];
  flush?: boolean;
}) {
  const [status, setStatus] = React.useState(initialStatus);
  const [mine, setMine] = React.useState(initialMine);
  const [tags, setTags] = React.useState(initialTags);
  const isDefault = status === "all" && !mine && tags.length === 0;
  return (
    <FilterToolbox.Root aria-label="글 필터" flush={flush}>
      <FilterToolbox.Chips>
        <Select.Root value={status} onValueChange={setStatus}>
          <Select.Trigger variant="chip" active={status !== "all"} aria-label="상태">
            상태: {STATUS.find((s) => s.value === status)?.label}
          </Select.Trigger>
          <Select.Content>
            {STATUS.map((s) => (
              <Select.Option key={s.value} value={s.value}>
                {s.label}
              </Select.Option>
            ))}
          </Select.Content>
        </Select.Root>
        <FilterChip pressed={mine} onPressedChange={setMine}>
          내 글
        </FilterChip>
        {tags.map((tag) => (
          <Chip key={tag} onRemove={() => setTags((prev) => prev.filter((t) => t !== tag))} removeLabel={`태그 ${tag} 필터 제거`}>
            태그: {tag}
          </Chip>
        ))}
      </FilterToolbox.Chips>
      <FilterToolbox.Count>{isDefault ? 24 : 3}개</FilterToolbox.Count>
      <FilterToolbox.Actions>
        <Button
          size="small"
          intent="neutral"
          variant="ghost"
          disabled={isDefault}
          onClick={() => {
            setStatus("all");
            setMine(false);
            setTags([]);
          }}
        >
          초기화
        </Button>
      </FilterToolbox.Actions>
    </FilterToolbox.Root>
  );
}

export const FunctionalDemo: StoryObj<typeof meta> = {
  name: "Functional demo",
  render: () => (
    <div style={{ maxWidth: 640, padding: 24 }}>
      <Toolbox />
    </div>
  ),
};

/** 라벨 있는 입력이 한 줄을 다 쓰는 필터. 결과 수와 초기화는 다음 줄의 양 끝에 선다. 결과 수가 없어도 초기화는 오른쪽 끝이다. */
export const LabeledFieldsDemo: StoryObj<typeof meta> = {
  name: "Labeled fields demo",
  render: () => (
    <div style={{ display: "grid", gap: 32, maxWidth: 800, padding: 24 }}>
      {(
        [
          ["주문 필터", "16건"],
          ["결과 수가 빈 주문 필터", ""],
          ["결과 수가 없는 주문 필터", null],
        ] as const
      ).map(([name, count]) => (
        <FilterToolbox.Root key={name} aria-label={name}>
          <FilterToolbox.Chips style={{ flexBasis: "100%" }}>
            {["주문 번호", "받는 사람", "상품"].map((label) => (
              <Field.Root key={label} style={{ flex: "1 1 11rem" }}>
                <Field.Label>{label}</Field.Label>
                <TextField />
              </Field.Root>
            ))}
          </FilterToolbox.Chips>
          {count === null ? null : <FilterToolbox.Count>{count}</FilterToolbox.Count>}
          <FilterToolbox.Actions>
            <Button size="small" intent="neutral" variant="ghost">초기화</Button>
          </FilterToolbox.Actions>
        </FilterToolbox.Root>
      ))}
    </div>
  ),
};

/** VR 기준: 고정 필터(칩 Select 켜짐)·필터 칩·제거 칩·결과 수·초기화, 모두 기본값인 상태, 끝 글자를 맞춘 flush를 두 밀도로. */
export const StateMatrix: StoryObj<typeof meta> = {
  name: "State matrix",
  render: () => (
    <DensityColumns>
      {() => (
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <Toolbox />
          <Toolbox initialStatus="all" initialMine={false} initialTags={[]} />
          <Toolbox flush />
        </div>
      )}
    </DensityColumns>
  ),
};
