import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@dg-design/react/button";
import { Dialog } from "@dg-design/react/dialog";
import { DropdownMenu } from "@dg-design/react/dropdown-menu";
import { MoreIcon } from "@dg-design/react/icon";
import { moveBetween, moveItem, Sortable, useSortableMoves } from "@dg-design/react/sortable";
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

type Board = Record<"todo" | "doing" | "done" | "hold", string[]>;
const COLUMNS = { todo: "할 일", doing: "진행 중", done: "끝남", hold: "보류" } as const;
const BOARD: Board = { todo: ["로그인 화면 문구", "약관 바뀐 곳 표시", "비밀번호 규칙"], doing: ["결제 오류 안내", "영수증 메일"], done: ["첫 화면 속도"], hold: [] };

const card: React.CSSProperties = {
  border: "1px solid var(--dds-color-stroke-neutral-weak)",
  boxShadow: "var(--dds-shadow-card)",
  background: "var(--dds-color-bg-layer-default)",
  padding: "8px 6px",
};

/** 카드의 메뉴로도 옮긴다. 스크린리더는 화살표 키를 넘겨주지 않을 때가 있다. */
function MoveMenu({ name }: { name: string }) {
  const moves = useSortableMoves();
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button size="xsmall" intent="neutral" variant="ghost" iconOnly aria-label={`${name} 메뉴`}><MoreIcon size={16} /></Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content>
        {moves.map(({ key, label, disabled, move }) => <DropdownMenu.Item key={key} disabled={disabled} onSelect={move}>{label}</DropdownMenu.Item>)}
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
}

/** Playwright가 `sortable--board`를 쓴다. 보류 칸은 막혀 있고, 결제 카드만 두 줄이다. */
function BoardDemo() {
  const [board, setBoard] = React.useState(BOARD);
  const [log, setLog] = React.useState<string[]>([]);
  const [opened, setOpened] = React.useState(0);
  return (
    <>
      <div data-testid="board" style={{ display: "flex", gap: 12, alignItems: "flex-start", overflowX: "auto", scrollSnapType: "x mandatory" }}>
        <Sortable.Group
          onMove={(from, to) => {
            setBoard(moveBetween(board, from, to));
            setLog([...log, `${from.list}${from.index}→${to.list}${to.index}`]);
          }}
        >
          {(Object.keys(COLUMNS) as (keyof Board)[]).map((id) => (
            <section key={id} style={{ flex: "0 0 240px", scrollSnapAlign: "start", padding: 12, borderRadius: 12, background: "var(--dds-color-bg-layer-base)", boxShadow: "var(--dds-shadow-inset)" }}>
              <h3 id={`col-${id}`} style={{ margin: "0 0 8px", fontSize: 15 }}>{COLUMNS[id]}</h3>
              <Sortable.Root list={id} aria-labelledby={`col-${id}`} disabled={id === "hold"} style={{ minHeight: 120 }}>
                {board[id].map((name) => (
                  <Sortable.Item key={name} label={name} style={card}>
                    <Sortable.Handle />
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <a href="#opened" onClick={() => setOpened((count) => count + 1)} style={{ color: "inherit" }}>{name}</a>
                      {name === "결제 오류 안내" ? <><br />내일까지</> : null}
                    </span>
                    <MoveMenu name={name} />
                  </Sortable.Item>
                ))}
              </Sortable.Root>
            </section>
          ))}
        </Sortable.Group>
      </div>
      <p data-testid="log">{log.join(" ")}</p>
      <p data-testid="opened">{opened}</p>
    </>
  );
}

export const Board: StoryObj<typeof meta> = {
  render: () => <div style={{ padding: 24 }}><BoardDemo /></div>,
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
            {/* 끌 때 부품이 읽어 두는 값. 자기 테두리가 있으면 경계선을 겹쳐 그리지 않는다. */}
            <Row name="소개" data-dragging="" style={{ ...row, "--_edge": "transparent" } as React.CSSProperties} />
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
