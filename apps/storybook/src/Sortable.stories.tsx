import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@dg-design/react/button";
import { Dialog } from "@dg-design/react/dialog";
import { moveItem, Sortable } from "@dg-design/react/sortable";
import * as React from "react";

import { Caption, DensityColumns } from "./new-kinds-frame";

const meta = { title: "Sortable" } satisfies Meta;
export default meta;

const WIDGETS = ["기본 정보", "소개", "경력", "프로젝트", "학력"];
const row: React.CSSProperties = { border: "1px solid var(--dds-color-stroke-neutral-weak)", padding: "8px 12px" };

/** 소개만 두 줄이라 높이가 다르다. */
const Row = ({ name, ...props }: { name: string } & Omit<React.ComponentProps<typeof Sortable.Item>, "label">) => (
  <Sortable.Item label={name} style={row} {...props}>
    <Sortable.Handle />
    <span style={{ flex: 1, minWidth: 0 }}>
      {name}
      {name === "소개" ? <><br />여러 줄로 적는 항목</> : null}
    </span>
    <Sortable.MoveButtons />
  </Sortable.Item>
);

/** Playwright가 `sortable--functional-demo`를 쓴다. `log`는 onMove가 불린 순서다. */
function Demo({ initial, style }: { initial: string[]; style?: React.CSSProperties }) {
  const [items, setItems] = React.useState(initial);
  const [log, setLog] = React.useState<string[]>([]);
  return (
    <>
      <Sortable.Root
        aria-label="위젯 순서"
        style={style}
        onMove={(from, to) => {
          setItems(moveItem(items, from, to));
          setLog([...log, `${from}→${to}`]);
        }}
      >
        {items.map((name) => <Row key={name} name={name} />)}
      </Sortable.Root>
      <p data-testid="log">{log.join(" ")}</p>
      <Button size="small" intent="neutral" variant="weak" onClick={() => setTimeout(() => setItems((now) => now.slice(0, -1)), 600)}>
        잠시 뒤 마지막 항목 지우기
      </Button>
    </>
  );
}

export const FunctionalDemo: StoryObj<typeof meta> = {
  name: "Functional demo",
  render: () => (
    <div style={{ padding: 24, maxWidth: 420 }}>
      <Demo initial={WIDGETS} />
    </div>
  ),
};

/** 높이가 정해진 상자 안의 긴 목록. 끝으로 끌면 저절로 스크롤한다. */
export const LongList: StoryObj<typeof meta> = {
  name: "Long list",
  render: () => (
    <div style={{ padding: 24, maxWidth: 420 }}>
      <div data-testid="scroller" style={{ height: 260, overflow: "auto" }}>
        <Demo initial={Array.from({ length: 20 }, (_, index) => `항목 ${index + 1}`)} />
      </div>
    </div>
  ),
};

export const InDialog: StoryObj<typeof meta> = {
  name: "In dialog",
  render: () => (
    <Dialog.Root>
      <Dialog.Trigger asChild><Button>순서 바꾸기</Button></Dialog.Trigger>
      <Dialog.Overlay />
      <Dialog.Content>
        <Dialog.Title>위젯 순서</Dialog.Title>
        <Demo initial={WIDGETS} />
      </Dialog.Content>
    </Dialog.Root>
  ),
};

export const StateMatrix: StoryObj<typeof meta> = {
  name: "State matrix",
  render: () => (
    <DensityColumns>
      {() => (
        <>
          <Caption>기본, 가운데 항목을 끄는 중</Caption>
          <Sortable.Root aria-label="기본" onMove={() => {}}>
            <Row name="기본 정보" />
            <Row name="소개" data-dragging="" />
            <Row name="경력" />
          </Sortable.Root>
          <Caption>disabled</Caption>
          <Sortable.Root aria-label="비활성" disabled onMove={() => {}}>
            <Row name="기본 정보" />
            <Row name="경력" />
          </Sortable.Root>
        </>
      )}
    </DensityColumns>
  ),
};
