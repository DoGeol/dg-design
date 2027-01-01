import type { Meta, StoryObj } from "@storybook/react-vite";
import { Image } from "@dg-design/react";
import * as React from "react";

import { Caption, DensityColumns } from "./new-kinds-frame";

const svg = (body: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">${body}</svg>`)}`;
const PHOTO = svg('<path fill="#9cc7d1" d="M0 0h400v300H0z"/><circle cx="290" cy="90" r="34" fill="#fff3d6"/><path d="M0 230 110 130l70 60 60-46 160 120v36H0z" fill="#4d7f86"/><path d="M0 262 90 210l120 50 90-34 100 40v34H0z" fill="#2f5a61"/>');
const LOGO = svg('<circle cx="200" cy="150" r="90" fill="#1f8a80"/>');
const BROKEN = "data:image/png;base64,broken";

const meta = {
  title: "Image",
  component: Image,
  args: { alt: "산과 호수", src: PHOTO, ratio: 4 / 3, style: { maxWidth: 320, borderRadius: 12 } },
} satisfies Meta<typeof Image>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

const grid = { display: "grid", gap: 12, gridTemplateColumns: "1fr 1fr", alignItems: "start" } as const;
const round = { borderRadius: 10 } as const;

/** 맞추는 법, 비치는 그림, 받지 못한 자리(기본·작은 자리·꾸밈·직접 그린 것·주소 없음). */
export const StateMatrix: Story = {
  name: "State matrix",
  render: () => (
    <DensityColumns>
      {() => (
        <>
          <Caption>cover · contain</Caption>
          <div style={grid}>
            <Image alt="산과 호수" src={PHOTO} ratio={16 / 9} style={round} />
            <Image alt="산과 호수" src={PHOTO} ratio={16 / 9} fit="contain" style={round} />
          </div>
          <Caption>비치는 그림 · width와 height</Caption>
          <div style={grid}>
            <Image alt="로고" src={LOGO} ratio={16 / 9} style={round} />
            <Image alt="산과 호수" src={PHOTO} width={120} height={90} style={round} />
          </div>
          <Caption>받지 못함</Caption>
          <div style={grid}>
            <Image alt="원목 의자, 등받이가 둥근 것" src={BROKEN} ratio={16 / 9} style={round} />
            <Image alt="" src={BROKEN} ratio={16 / 9} style={round} />
            <Image alt="원목 의자" src={BROKEN} ratio={16 / 9} style={round} fallback="사진 준비 중" />
            <div style={{ display: "flex", gap: 8 }}>
              <Image alt="원목 의자" src={BROKEN} width={48} height={48} style={round} />
              <Image alt="원목 의자" width={48} height={48} style={{ ...round, borderRadius: "50%" }} />
              <Image alt="원목 의자" src={PHOTO} width={48} height={48} style={round} />
            </div>
          </div>
        </>
      )}
    </DensityColumns>
  ),
};

/** 주소를 바꿔 가며 받는 중, 다 받음, 받지 못함을 본다. 시험이 `slow.svg`를 붙잡아 둔다. */
export const Loading: Story = {
  render: () => <LoadingView />,
};
function LoadingView() {
  const [src, setSrc] = React.useState<string>();
  return (
    <div style={{ padding: 24, display: "grid", gap: 12, width: 320 }}>
      <div data-testid="frame">{src === undefined ? null : <Image alt="산과 호수" src={src} ratio={4 / 3} />}</div>
      <div data-testid="natural">{src === undefined ? null : <Image alt="비율 없음" src={src} />}</div>
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" onClick={() => setSrc("/slow.svg")}>느린 그림</button>
        <button type="button" onClick={() => setSrc(PHOTO)}>바로 오는 그림</button>
        <button type="button" onClick={() => setSrc(BROKEN)}>깨진 그림</button>
      </div>
    </div>
  );
}
