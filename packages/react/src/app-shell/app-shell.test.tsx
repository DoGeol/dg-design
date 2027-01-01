import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AppShell, type AppShellRootProps } from "./AppShell";

const Shell = ({ names = ["홈", "문의"], label, ...props }: AppShellRootProps & { names?: string[]; label?: string }) => (
  <AppShell.Root {...props}>
    <AppShell.Header>샘플 관리</AppShell.Header>
    <AppShell.Nav aria-label={label}>
      <AppShell.NavGroup label="운영">
        {names.map((name, index) => (
          <AppShell.NavItem key={name} href={`#${name}`} current={index === 0}>{name}</AppShell.NavItem>
        ))}
      </AppShell.NavGroup>
    </AppShell.Nav>
    <AppShell.Main>본문</AppShell.Main>
  </AppShell.Root>
);

afterEach(() => vi.restoreAllMocks());

describe("AppShell", () => {
  it("상단바·메뉴·본문의 구조와 바로 가기를 만든다", () => {
    render(<Shell />);
    expect(screen.getByRole("banner").textContent).toContain("샘플 관리");
    const nav = screen.getByRole("navigation", { name: "메뉴" });
    expect(within(nav).getByRole("group", { name: "운영" })).toBeTruthy();
    expect(within(nav).getAllByRole("listitem")).toHaveLength(2);
    expect(within(nav).getByRole("link", { name: "홈" }).getAttribute("aria-current")).toBe("page");
    expect(within(nav).getByRole("link", { name: "문의" }).hasAttribute("aria-current")).toBe(false);
    const main = screen.getByRole("main");
    expect(screen.getByRole("link", { name: "본문으로 바로 가기" }).getAttribute("href")).toBe(`#${main.id}`);
    expect(main.id).toBe("main");
  });

  it("mainId와 문구를 바꾸고, 준 문구만 바뀐다", () => {
    render(<Shell mainId="content" messages={{ skip: "Skip to content", openMenu: undefined }} />);
    expect(screen.getByRole("link", { name: "Skip to content" }).getAttribute("href")).toBe("#content");
    expect(screen.getByRole("main").id).toBe("content");
    expect(screen.getByRole("button", { name: "메뉴 열기" })).toBeTruthy();
  });

  it("메뉴 버튼은 서랍에 같은 메뉴를 열고, 고르면 닫는다", async () => {
    const user = userEvent.setup();
    render(<Shell label="관리 메뉴" />);
    await user.click(screen.getByRole("button", { name: "메뉴 열기" }));
    const drawer = screen.getByRole("dialog", { name: "관리 메뉴" });
    await user.click(within(drawer).getByRole("link", { name: "문의" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "메뉴 열기" }));
  });

  it("라우터 Link가 기본 동작을 막아도 닫히고, 새 탭으로 여는 누르기는 남긴다", async () => {
    const user = userEvent.setup();
    render(
      <AppShell.Root>
        <AppShell.Header />
        <AppShell.Nav>
          <AppShell.NavGroup>
            <AppShell.NavItem asChild current>
              <a href="/a" data-router="" onClick={(event) => event.preventDefault()}>홈</a>
            </AppShell.NavItem>
          </AppShell.NavGroup>
        </AppShell.Nav>
      </AppShell.Root>,
    );
    await user.click(screen.getByRole("button", { name: "메뉴 열기" }));
    const link = within(screen.getByRole("dialog")).getByRole("link", { name: "홈" });
    expect(link.hasAttribute("data-router")).toBe(true);
    expect(link.getAttribute("aria-current")).toBe("page");
    await user.keyboard("{Meta>}");
    await user.click(link);
    await user.keyboard("{/Meta}");
    expect(screen.getByRole("dialog")).toBeTruthy();
    await user.click(link);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("아이콘 메뉴에는 메뉴 버튼이 없고, 다섯을 넘으면 알린다", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { rerender } = render(<Shell menu="icon" names={["1", "2", "3", "4", "5"]} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(warn).not.toHaveBeenCalled();
    rerender(<Shell menu="icon" names={["1", "2", "3", "4", "5", "6"]} />);
    expect(warn).toHaveBeenCalledOnce();
  });

  it("서버에서 그린다", () => {
    const html = renderToString(<Shell />);
    expect(html).toContain('href="#main"');
    expect(html).not.toContain('role="dialog"');
  });

  it("Root 밖에서 쓰면 던진다", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<AppShell.Main />)).toThrow("AppShell.Main must be used within AppShell.Root");
  });
});

describe("AppShell.NavPending", () => {
  it("옮겨 가는 중에만 그리고, 메뉴의 이름은 그대로다", () => {
    const Menu = ({ pending }: { pending: boolean }) => (
      <AppShell.Root>
        <AppShell.Nav>
          <AppShell.NavGroup>
            <AppShell.NavItem href="#orders">주문<AppShell.NavPending pending={pending} data-testid="pending" /></AppShell.NavItem>
          </AppShell.NavGroup>
        </AppShell.Nav>
        <AppShell.Main>본문</AppShell.Main>
      </AppShell.Root>
    );
    const { rerender } = render(<Menu pending={false} />);
    expect(screen.queryByTestId("pending")).toBeNull();
    rerender(<Menu pending />);
    expect(screen.getByTestId("pending")).toBeTruthy();
    expect(screen.getByRole("link", { name: "주문" })).toBeTruthy();
  });
});
