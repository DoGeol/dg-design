import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@dg-design/react/button";
import { Toast, useToast } from "@dg-design/react/toast";
import * as React from "react";

const meta = { title: "Toast Stack" } satisfies Meta;
export default meta;

function Demo() {
  const toast = useToast();
  const count = React.useRef(0);
  const next = () => ++count.current;
  return (
    <div style={{ display: "flex", gap: "var(--dds-dimension-x2)" }}>
      <Button onClick={() => toast({ title: `알림 ${next()}` })}>알림</Button>
      <Button onClick={() => toast({ title: `긴 알림 ${next()}`, description: "두 줄로 이어지는 설명이라 앞의 알림보다 높습니다. 겹쳐 있을 때는 앞의 알림 높이에 맞춰 잘립니다." })}>긴 알림</Button>
      <Button onClick={() => toast({ title: `보관 ${next()}`, action: { label: "되돌리기", onClick: () => {} } })}>버튼 있는 알림</Button>
      <Button onClick={() => toast({ intent: "critical", title: `실패 ${next()}` })}>실패</Button>
    </div>
  );
}

export const FunctionalDemo: StoryObj<typeof meta> = {
  render: () => (
    <Toast.Provider>
      <Demo />
    </Toast.Provider>
  ),
};

function Loaded() {
  const toast = useToast();
  // 캡처하는 동안 닫히지 않게 loading으로 띄운다.
  React.useEffect(() => {
    const handles = ["사진 1장 올리는 중", "사진 2장 올리는 중", "사진 3장 올리는 중"].map((title) => toast({ loading: true, title }));
    return () => handles.forEach((handle) => handle.close());
  }, [toast]);
  return <p>오른쪽 아래에 셋이 겹쳐 있다.</p>;
}

/** 겹친 세 개. */
export const StateMatrix: StoryObj<typeof meta> = {
  render: () => (
    <Toast.Provider>
      <Loaded />
    </Toast.Provider>
  ),
};
