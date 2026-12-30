import type { Meta, StoryObj } from "@storybook/react-vite";
import { TextLink } from "@dg-design/react";

import { DensityColumns } from "./new-kinds-frame";

const meta = {
  title: "TextLink",
  component: TextLink,
  args: { children: "배송 안내", href: "#guide" },
} satisfies Meta<typeof TextLink>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

/** 글 속 링크와 홀로 선 링크, asChild로 입힌 버튼, 오른쪽에서 왼쪽으로 읽는 화면. */
export const StateMatrix: Story = {
  name: "State matrix",
  render: () => (
    <DensityColumns>
      {() => (
        <div style={{ display: "grid", gap: 24, justifyItems: "start", fontSize: 14, lineHeight: 1.6 }}>
          <TextLink arrow="back" intent="neutral" href="#orders">
            주문
          </TextLink>
          <p style={{ margin: 0 }}>
            오후 3시 전에 보내면 오늘 출발합니다. 늦어지면 <TextLink href="#late">배송 지연 안내</TextLink>를 보내 주십시오.{" "}
            <TextLink intent="neutral" href="#rule">
              정해 둔 기준
            </TextLink>
            도 볼 수 있습니다.
          </p>
          <TextLink arrow="forward" href="#all">
            모두 보기
          </TextLink>
          <TextLink variant="standalone" asChild>
            <button type="button">주소 없이 창을 여는 버튼</button>
          </TextLink>
          <div dir="rtl">
            <TextLink arrow="forward" href="#rtl">
              عرض الكل
            </TextLink>
          </div>
        </div>
      )}
    </DensityColumns>
  ),
};
