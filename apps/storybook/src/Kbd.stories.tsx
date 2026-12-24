import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, Kbd, Table, Tooltip } from "@dg-design/react";

const meta = {
  title: "Kbd",
  component: Kbd,
  args: { children: "⌘/Ctrl+K" },
} satisfies Meta<typeof Kbd>;

export default meta;

type Story = StoryObj<typeof meta>;

/** 표시할 글자를 컨트롤 패널에서 바꿔 보는 스토리 */
export const Playground: Story = {};

const row = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 16 } as const;

/** 놓이는 자리마다 배경과 글자가 읽히는지, 이웃 간격과 RTL 순서가 맞는지 본다. */
export const StateMatrix: Story = {
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 24, padding: 16 }}>
      <div style={row}>
        {/* 이웃 간격(4px)이 gap에 더해지지 않게 하나씩 감싼다. */}
        {["K", "⌘K", "Esc", "⌘/Ctrl+K", "Ctrl+Shift+Page Down"].map((keys) => (
          <span key={keys}>
            <Kbd>{keys}</Kbd>
          </span>
        ))}
      </div>
      <p style={{ margin: 0 }}>
        문장 안에서 <Kbd>Shift</Kbd>
        <Kbd>Enter</Kbd> 키를 누르면 줄을 바꿉니다.
      </p>
      <p dir="rtl" style={{ margin: 0 }}>
        اضغط <Kbd>Ctrl+K</Kbd>
        <Kbd>⌘1</Kbd> للبحث
      </p>
      <div style={row}>
        <Button aria-keyshortcuts="Control+Enter">
          보내기 <Kbd aria-hidden>Ctrl+Enter</Kbd>
        </Button>
        <Button intent="neutral" variant="solid" aria-keyshortcuts="Control+S">
          저장 <Kbd aria-hidden>Ctrl+S</Kbd>
        </Button>
        <Button intent="neutral" variant="weak" aria-keyshortcuts="Meta+K Control+K">
          찾기 <Kbd aria-hidden>⌘/Ctrl+K</Kbd>
        </Button>
        <Button intent="neutral" variant="outline" size="xsmall" aria-keyshortcuts="Control+K">
          찾기 <Kbd aria-hidden>Ctrl+K</Kbd>
        </Button>
        <Button disabled aria-keyshortcuts="Control+Enter">
          보내기 <Kbd aria-hidden>Ctrl+Enter</Kbd>
        </Button>
      </div>
      <Tooltip.Root open placement="right">
        <Tooltip.Trigger asChild>
          <Button intent="neutral" variant="ghost">
            삭제
          </Button>
        </Tooltip.Trigger>
        <Tooltip.Content>
          선택한 항목 삭제 <Kbd>Delete</Kbd>
        </Tooltip.Content>
      </Tooltip.Root>
    </div>
  ),
};

const SHORTCUTS = [
  ["찾기", "⌘/Ctrl+K"],
  ["다시 실행", "⌘/Ctrl+Shift+Z"],
  ["창 닫기", "Esc"],
] as const;

/** 키가 곧 내용인 단축키 표 — 숨기지 않는다 */
export const ShortcutTable: Story = {
  render: () => (
    <Table.Root style={{ maxWidth: 480 }}>
      <Table.Caption>편집기 단축키</Table.Caption>
      <Table.Header>
        <Table.Row>
          <Table.Head>동작</Table.Head>
          <Table.Head>키</Table.Head>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {SHORTCUTS.map(([label, keys]) => (
          <Table.Row key={label}>
            <Table.Cell>{label}</Table.Cell>
            <Table.Cell>
              <Kbd>{keys}</Kbd>
            </Table.Cell>
          </Table.Row>
        ))}
      </Table.Body>
    </Table.Root>
  ),
};
