import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, Card, DescriptionList, Heading, TextLink } from "@dg-design/react";

import { DensityColumns } from "./new-kinds-frame";

const meta = {
  title: "Heading",
  component: Heading,
  args: { title: "상품", count: "12개", description: "이번 주에 들어온 것", size: "section" },
} satisfies Meta<typeof Heading>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

/** 세 단계와 좁은 폭. 행동은 자리가 있으면 오른쪽에, 없으면 아래에 선다. */
export const StateMatrix: Story = {
  name: "State matrix",
  render: () => (
    <DensityColumns>
      {() => (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 24 }}>
          <Heading
            size="page"
            title="A-1041"
            description="12월 28일 오후 2:10, 이둘"
            action={
              <>
                <Button intent="neutral" variant="outline">
                  환불
                </Button>
                <Button>배송 시작</Button>
              </>
            }
          />
          <Heading size="page" title="주문" count="1,916건" action={<Button>주문 등록</Button>} />
          <Heading title="상품" count="2개" action={<TextLink arrow="forward" href="#products">모두 보기</TextLink>} />
          <Heading title="묶음 제목만" />
          <Heading
            title="설명이 길어도 행동은 같은 줄에 남는다"
            description="이번 주에 들어온 상품 가운데 아직 사진을 올리지 않은 것을 모았습니다. 사진이 없으면 목록에 보이지 않습니다."
            action={
              <Button size="small" intent="neutral" variant="weak">
                사진 올리기
              </Button>
            }
          />
          <Card style={{ display: "grid", gap: 12 }}>
            <Heading
              size="card"
              title="받는 사람"
              action={
                <Button size="small" intent="neutral" variant="ghost">
                  바꾸기
                </Button>
              }
            />
            <DescriptionList.Root>
              <DescriptionList.Item label="이름">이둘</DescriptionList.Item>
              <DescriptionList.Item label="연락처">010-0000-0000</DescriptionList.Item>
            </DescriptionList.Root>
          </Card>
          <div style={{ width: 200 }}>
            <Heading title="자리가 모자라면 행동이 아래로" action={<Button size="small">내보내기</Button>} />
          </div>
        </div>
      )}
    </DensityColumns>
  ),
};
