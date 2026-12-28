import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, Card, DatePicker, MultiSelect, RadioGroup, Select, TextArea, TextField, ToggleGroup } from "@dg-design/react";
import { SettingsIcon } from "@dg-design/react/icon";

import { Caption } from "./new-kinds-frame";

// 여러 컴포넌트를 한 줄에 둔 조합 스토리라 component를 지정하지 않는다.
const meta = {
  title: "Control sizes",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;

const SIZES = ["xsmall", "small", "medium", "large"] as const;
const row = { display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: 10 } as const;

/** 같은 이름의 크기는 부품이 달라도 높이가 같다. 기능 테스트가 `data-size` 줄마다 높이를 잰다. */
function Rows() {
  return SIZES.map((size) => (
    <div key={size} data-size={size}>
      <Caption>{size}</Caption>
      <div style={row}>
        <Button size={size}>추가</Button>
        <Button size={size} variant="weak" intent="neutral">
          임시 저장
        </Button>
        <Button size={size} variant="outline" intent="neutral">
          취소
        </Button>
        <Button size={size} variant="outline" intent="neutral" iconOnly aria-label="설정">
          <SettingsIcon size={16} />
        </Button>
        <TextField size={size} aria-label="상품 이름" placeholder="상품 이름" style={{ width: 150 }} />
        <Select.Root defaultValue="new">
          <Select.Trigger size={size} aria-label="정렬" style={{ width: 110 }} />
          <Select.Content>
            <Select.Option value="new">최신순</Select.Option>
            <Select.Option value="old">오래된순</Select.Option>
          </Select.Content>
        </Select.Root>
        <MultiSelect.Root search="trigger" defaultValue={["a"]} searchProps={{ "aria-label": "태그 검색" }}>
          <MultiSelect.Trigger size={size} placeholder="태그" style={{ width: 170 }} />
          <MultiSelect.Content>
            <MultiSelect.Option value="a">원두</MultiSelect.Option>
            <MultiSelect.Option value="b">도구</MultiSelect.Option>
          </MultiSelect.Content>
        </MultiSelect.Root>
        <div style={{ width: 160 }}>
          <DatePicker kind="date" size={size} label="받을 날" locale="ko-KR" defaultValue={null} />
        </div>
        <RadioGroup.Root variant="segmented" size={size} orientation="horizontal" defaultValue="list" aria-label="보기">
          <RadioGroup.Item value="list">목록</RadioGroup.Item>
          <RadioGroup.Item value="grid">격자</RadioGroup.Item>
        </RadioGroup.Root>
        <ToggleGroup.Root type="single" size={size} defaultValue="7" aria-label="기간">
          <ToggleGroup.Item value="7">7일</ToggleGroup.Item>
          <ToggleGroup.Item value="30">30일</ToggleGroup.Item>
        </ToggleGroup.Root>
        <TextArea size={size} rows={1} aria-label="메모" placeholder="메모" style={{ width: 120 }} />
      </div>
    </div>
  ));
}

/** VR 기준 + 기능 테스트(`control-sizes--state-matrix`). */
export const StateMatrix: StoryObj<typeof meta> = {
  name: "State matrix",
  render: () => (
    <div style={{ display: "grid", gap: 24, padding: 24 }}>
      <Card>
        <Rows />
      </Card>
      <Card data-dds-density="mobile">
        <Rows />
      </Card>
    </div>
  ),
};
