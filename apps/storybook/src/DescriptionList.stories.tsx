import type { Meta, StoryObj } from "@storybook/react-vite";
import { Badge } from "@dg-design/react/badge";
import { DescriptionList } from "@dg-design/react/description-list";

import { Caption, DensityColumns } from "./new-kinds-frame";

const meta = { title: "DescriptionList" } satisfies Meta;
export default meta;

const Order = ({ layout }: { layout?: "inline" | "stacked" }) => (
  <DescriptionList.Root layout={layout}>
    <DescriptionList.Item label="결제 수단">카드</DescriptionList.Item>
    <DescriptionList.Item label="결제 금액">1,204,000원</DescriptionList.Item>
    <DescriptionList.Item label="상태">
      <Badge intent="positive">배송 완료</Badge>
    </DescriptionList.Item>
    <DescriptionList.Item label="회원 이메일">dokyung.kim.with.a.very.long.address@subdomain.example.com</DescriptionList.Item>
    <DescriptionList.Item label="환불을 신청할 수 있는 마지막 날과 시각">2026년 11월 14일 오후 6시</DescriptionList.Item>
  </DescriptionList.Root>
);

export const StateMatrix: StoryObj<typeof meta> = {
  name: "State matrix",
  render: () => (
    <DensityColumns>
      {() => (
        <>
          <Caption>inline</Caption>
          <Order />
          <Caption>stacked</Caption>
          <Order layout="stacked" />
        </>
      )}
    </DensityColumns>
  ),
};
