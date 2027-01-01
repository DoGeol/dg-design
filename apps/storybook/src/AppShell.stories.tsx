import type { Meta, StoryObj } from "@storybook/react-vite";
import { AppShell } from "@dg-design/react/app-shell";
import { Avatar } from "@dg-design/react/avatar";
import { Badge } from "@dg-design/react/badge";
import { Card } from "@dg-design/react/card";
import { BellIcon, InfoIcon, SearchIcon, SettingsIcon } from "@dg-design/react/icon";
import * as React from "react";

const meta = { title: "AppShell", parameters: { layout: "fullscreen" } } satisfies Meta;
export default meta;

const GROUPS = [
  ["운영", ["홈", "승인 요청", "문의"]],
  ["고객", ["고객사", "요금과 한도"]],
  ["설정", ["구성원과 권한", "알림"]],
] as const;
const TABS = [["홈", InfoIcon], ["찾기", SearchIcon], ["알림", BellIcon], ["설정", SettingsIcon]] as const;

const Header = () => (
  <AppShell.Header>
    <strong style={{ flex: 1 }}>샘플 관리</strong>
    <Avatar.Root size="small"><Avatar.Fallback>김</Avatar.Fallback></Avatar.Root>
  </AppShell.Header>
);

const Page = ({ title, rows }: { title: string; rows: number }) => (
  <AppShell.Main>
    <h1 style={{ margin: "0 0 16px", fontSize: 22 }}>{title}</h1>
    <Card>오늘 요청 1,284건</Card>
    {Array.from({ length: rows }, (_, index) => (
      <p key={index} style={{ margin: 0, padding: "11px 0", borderBottom: "1px solid var(--dds-color-stroke-neutral-weak)" }}>
        <a id={`row-${index + 1}`} href={`#row-${index + 1}`} style={{ color: "inherit" }}>기록 {index + 1}</a>
      </p>
    ))}
  </AppShell.Main>
);

/** 주소 대신 상태로 화면을 바꾼다. */
function ListShell({ rows = 40, ...props }: { rows?: number } & React.ComponentProps<typeof AppShell.Root>) {
  const [page, setPage] = React.useState("홈");
  return (
    <AppShell.Root {...props}>
      <Header />
      <AppShell.Nav aria-label="관리 메뉴" style={rows < 10 ? { height: "auto" } : undefined}>
        {GROUPS.map(([label, items]) => (
          <AppShell.NavGroup key={label} label={label}>
            {items.map((item) => (
              <AppShell.NavItem key={item} href={`#${item}`} current={item === page} onClick={(event) => { event.preventDefault(); setPage(item); }}>
                {item}
                {item === "문의" && <Badge size="small" style={{ marginInlineStart: "auto" }}>12</Badge>}
              </AppShell.NavItem>
            ))}
          </AppShell.NavGroup>
        ))}
      </AppShell.Nav>
      <Page title={page} rows={rows} />
    </AppShell.Root>
  );
}

function IconShell({ rows = 40, ...props }: { rows?: number } & React.ComponentProps<typeof AppShell.Root>) {
  const [page, setPage] = React.useState("홈");
  return (
    <AppShell.Root menu="icon" {...props}>
      <Header />
      <AppShell.Nav style={rows < 10 ? { height: "auto" } : undefined}>
        <AppShell.NavGroup>
          {TABS.map(([item, Icon]) => (
            <AppShell.NavItem key={item} href={`#${item}`} current={item === page} onClick={(event) => { event.preventDefault(); setPage(item); }}>
              <Icon />
              {item}
            </AppShell.NavItem>
          ))}
        </AppShell.NavGroup>
      </AppShell.Nav>
      <Page title={page} rows={rows} />
    </AppShell.Root>
  );
}

export const List: StoryObj<typeof meta> = { render: () => <ListShell /> };
export const Icons: StoryObj<typeof meta> = { render: () => <IconShell /> };

/** 상단바가 없는 화면. 메뉴가 위 끝부터 시작한다. */
export const NoHeader: StoryObj<typeof meta> = {
  name: "No header",
  render: () => (
    <AppShell.Root menu="icon">
      <AppShell.Nav>
        <AppShell.NavGroup>
          {TABS.map(([item, Icon], index) => <AppShell.NavItem key={item} href="#a" current={index === 0}><Icon />{item}</AppShell.NavItem>)}
        </AppShell.NavGroup>
      </AppShell.Nav>
      <Page title="홈" rows={2} />
    </AppShell.Root>
  ),
};

/** 누른 메뉴의 화면이 뜨기를 기다리는 모습. 건수가 있는 줄과 없는 줄, 아이콘 메뉴. */
export const PendingStateMatrix: StoryObj<typeof meta> = {
  name: "Pending state matrix",
  render: () => (
    <div style={{ display: "grid", gap: 24, padding: 24 }}>
      <AppShell.Root mainId="pending-list" style={{ minHeight: 0 }}>
        <AppShell.Nav aria-label="목록 메뉴" style={{ height: "auto" }}>
          <AppShell.NavGroup label="운영">
            <AppShell.NavItem href="#a" current>홈</AppShell.NavItem>
            <AppShell.NavItem href="#b">승인 요청<AppShell.NavPending pending /></AppShell.NavItem>
            <AppShell.NavItem href="#c">문의<Badge size="small" style={{ marginInlineStart: "auto" }}>12</Badge><AppShell.NavPending pending /></AppShell.NavItem>
            <AppShell.NavItem href="#d">알림<Badge size="small" style={{ marginInlineStart: "auto" }}>12</Badge><AppShell.NavPending pending={false} /></AppShell.NavItem>
          </AppShell.NavGroup>
        </AppShell.Nav>
        <Page title="홈" rows={2} />
      </AppShell.Root>
      <AppShell.Root menu="icon" mainId="pending-icon" style={{ minHeight: 0 }}>
        <AppShell.Nav aria-label="아이콘 메뉴" style={{ height: "auto" }}>
          <AppShell.NavGroup>
            {TABS.map(([item, Icon], index) => (
              <AppShell.NavItem key={item} href="#a" current={index === 0}><Icon />{item}<AppShell.NavPending pending={index === 2} /></AppShell.NavItem>
            ))}
          </AppShell.NavGroup>
        </AppShell.Nav>
        <Page title="홈" rows={2} />
      </AppShell.Root>
    </div>
  ),
};

export const StateMatrix: StoryObj<typeof meta> = {
  name: "State matrix",
  render: () => (
    <div style={{ display: "grid", gap: 24, padding: 24 }}>
      <ListShell rows={3} mainId="list-main" style={{ minHeight: 0 }} />
      <IconShell rows={3} mainId="icon-main" style={{ minHeight: 0 }} />
    </div>
  ),
};
