import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";

import { Pagination } from "./Pagination";

describe("Pagination.Link", () => {
  it("isActive면 aria-current=page와 활성(중성 weak) 클래스를 갖는다", () => {
    render(
      <Pagination.Link href="?page=2" isActive>
        2
      </Pagination.Link>,
    );
    const link = screen.getByRole("link", { name: "2" });
    expect(link.getAttribute("aria-current")).toBe("page");
    expect(link.classList.contains("dds-button--intent_neutral")).toBe(true);
    expect(link.classList.contains("dds-button--variant_weak")).toBe(true);
    expect(link.classList.contains("dds-button--variant_ghost")).toBe(false);
  });

  it("isActive가 아니면 aria-current가 없고 ghost 클래스를 갖는다", () => {
    render(<Pagination.Link href="?page=3">3</Pagination.Link>);
    const link = screen.getByRole("link", { name: "3" });
    expect(link.getAttribute("aria-current")).toBeNull();
    expect(link.classList.contains("dds-button--variant_ghost")).toBe(true);
  });

  it("기본 요소는 a다", () => {
    render(<Pagination.Link href="?page=1">1</Pagination.Link>);
    expect(screen.getByRole("link", { name: "1" }).tagName).toBe("A");
  });

  it("asChild면 지정한 요소로 교체되면서 클래스·aria-current는 유지된다", () => {
    render(
      <Pagination.Link asChild isActive>
        <button type="button" data-testid="router-link">
          4
        </button>
      </Pagination.Link>,
    );
    const el = screen.getByTestId("router-link");
    expect(el.tagName).toBe("BUTTON");
    expect(el.getAttribute("aria-current")).toBe("page");
    expect(el.classList.contains("dds-pagination__link")).toBe(true);
  });

  it("className은 기존 클래스 뒤에 병합된다", () => {
    render(
      <Pagination.Link href="?page=1" className="custom">
        1
      </Pagination.Link>,
    );
    expect(screen.getByRole("link", { name: "1" }).classList.contains("custom")).toBe(true);
  });
});

describe("Pagination.Previous / Pagination.Next", () => {
  it("기본 요소는 a이고 접근 이름은 각각 이전 페이지 · 다음 페이지다", () => {
    render(
      <>
        <Pagination.Previous href="?page=1" />
        <Pagination.Next href="?page=3" />
      </>,
    );
    const previous = screen.getByRole("link", { name: "이전 페이지" });
    const next = screen.getByRole("link", { name: "다음 페이지" });
    expect(previous.tagName).toBe("A");
    expect(next.tagName).toBe("A");
  });

  it("label prop으로 접근 이름을 교체할 수 있다", () => {
    render(<Pagination.Previous href="?page=1" label="Previous" />);
    expect(screen.getByRole("link", { name: "Previous" })).toBeTruthy();
  });

  it("방향 아이콘은 aria-hidden이라 접근성 트리에 노출되지 않는다", () => {
    render(<Pagination.Previous href="?page=1" />);
    const icon = screen.getByRole("link", { name: "이전 페이지" }).querySelector("svg");
    expect(icon?.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("Pagination.Previous / Next disabled", () => {
  it.each([
    ["Previous", Pagination.Previous, "이전 페이지"],
    ["Next", Pagination.Next, "다음 페이지"],
  ] as const)("%s: disabled면 href가 없고 aria-disabled·data-disabled·tabIndex -1이다", (_n, Comp, name) => {
    render(<Comp href="?page=1" disabled />);
    const el = screen.getByRole("link", { name });
    expect(el.hasAttribute("href")).toBe(false);
    expect(el.getAttribute("aria-disabled")).toBe("true");
    expect(el.hasAttribute("data-disabled")).toBe(true);
    expect(el.getAttribute("tabindex")).toBe("-1");
  });

  it("disabled면 클릭해도 onClick이 호출되지 않는다", async () => {
    const onClick = vi.fn();
    render(<Pagination.Next href="?page=3" disabled onClick={onClick} />);
    await userEvent.click(screen.getByLabelText("다음 페이지"));
    expect(onClick).not.toHaveBeenCalled();
  });

  it("disabled가 아니면 href와 onClick이 그대로 동작한다", async () => {
    const onClick = vi.fn((e: React.MouseEvent) => e.preventDefault());
    render(<Pagination.Next href="?page=3" onClick={onClick} />);
    const el = screen.getByRole("link", { name: "다음 페이지" });
    expect(el.getAttribute("href")).toBe("?page=3");
    expect(el.hasAttribute("aria-disabled")).toBe(false);
    await userEvent.click(el);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe("Pagination.Ellipsis", () => {
  it("시각 기호는 aria-hidden이고 sr 전용 텍스트로 '더 많은 페이지'를 제공한다", () => {
    const { container } = render(<Pagination.Ellipsis />);
    const symbol = container.querySelector("svg")?.parentElement;
    expect(symbol?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByText("더 많은 페이지").classList.contains("dds-pagination__sr-only")).toBe(
      true,
    );
  });

  it("label prop으로 sr 텍스트를 교체할 수 있다", () => {
    render(<Pagination.Ellipsis label="More pages" />);
    expect(screen.getByText("More pages")).toBeTruthy();
  });
});

describe("Pagination.Root", () => {
  it("기본 aria-label은 '페이지네이션'이고 nav로 렌더된다", () => {
    render(
      <Pagination.Root>
        <Pagination.List />
      </Pagination.Root>,
    );
    const nav = screen.getByRole("navigation", { name: "페이지네이션" });
    expect(nav.tagName).toBe("NAV");
  });

  it("aria-label을 직접 넘기면 기본값 대신 그 값을 쓴다", () => {
    render(
      <Pagination.Root aria-label="목록 페이지 이동">
        <Pagination.List />
      </Pagination.Root>,
    );
    expect(screen.getByRole("navigation", { name: "목록 페이지 이동" })).toBeTruthy();
  });
});

describe("Pagination 구조", () => {
  it("List는 ul, Item은 li로 렌더된다", () => {
    render(
      <Pagination.Root>
        <Pagination.List>
          <Pagination.Item>
            <Pagination.Link href="?page=1">1</Pagination.Link>
          </Pagination.Item>
        </Pagination.List>
      </Pagination.Root>,
    );
    expect(screen.getByRole("list").tagName).toBe("UL");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });
});

describe("Pagination size", () => {
  it("Root size가 링크·이전·다음의 Button size 클래스와 Root 클래스로 나간다", () => {
    const List = ({ size }: { size?: "xsmall" | "small" | "medium" }) => (
      <Pagination.Root size={size}>
        <Pagination.List>
          <Pagination.Item>
            <Pagination.Previous href="?page=1" />
          </Pagination.Item>
          <Pagination.Item>
            <Pagination.Link href="?page=2" isActive>
              2
            </Pagination.Link>
          </Pagination.Item>
          <Pagination.Item>
            <Pagination.Next href="?page=3" />
          </Pagination.Item>
        </Pagination.List>
      </Pagination.Root>
    );
    const { rerender } = render(<List />);
    const links = () => screen.getAllByRole("link");
    expect(links().every((link) => link.className.includes("dds-button--size_medium"))).toBe(true);

    rerender(<List size="xsmall" />);
    expect(links().every((link) => link.className.includes("dds-button--size_xsmall"))).toBe(true);
    expect(screen.getByRole("navigation").className).toContain("dds-pagination--size_xsmall");
  });
});

describe("Pagination.Previous / Next asChild", () => {
  it("button을 끼우면 Tab·Enter로 눌리고 이름·모양·기본 화살표를 받는다", async () => {
    const errors = vi.spyOn(console, "error");
    const user = userEvent.setup();
    const onClick = vi.fn();
    const onChildClick = vi.fn();
    const ref = React.createRef<HTMLAnchorElement>();
    render(
      <Pagination.Next asChild ref={ref} onClick={onClick} className="mine">
        <button type="button" className="child" onClick={onChildClick} />
      </Pagination.Next>,
    );
    const next = screen.getByRole("button", { name: "다음 페이지" });
    expect(ref.current).toBe(next);
    expect(next.className).toContain("dds-pagination__link");
    expect(next.className).toContain("mine");
    expect(next.className).toContain("child");
    expect(next.querySelector("svg")).toBeTruthy();
    await user.tab();
    expect(document.activeElement).toBe(next);
    await user.keyboard("{Enter}");
    expect(onChildClick).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it("자식이 내용을 주면 기본 화살표 대신 그것을 쓴다", () => {
    render(
      <Pagination.Previous asChild label="Prev">
        <a href="?page=1">이전</a>
      </Pagination.Previous>,
    );
    const previous = screen.getByRole("link", { name: "Prev" });
    expect(previous.textContent).toBe("이전");
    expect(previous.querySelector("svg")).toBeNull();
  });

  it("disabled면 자식의 핸들러도 이동도 막고 탭 순서에서 빠진다", async () => {
    const onClick = vi.fn();
    const onChildClick = vi.fn();
    const onNavigate = vi.fn();
    // 라우터 Link는 onClick을 부른 뒤 defaultPrevented가 아니면 이동한다.
    function RouterLink({ onClick, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) {
      return (
        <a
          {...props}
          onClick={(event) => {
            onClick?.(event);
            if (!event.defaultPrevented) onNavigate();
            event.preventDefault();
          }}
        />
      );
    }
    render(
      <Pagination.Next asChild disabled onClick={onClick}>
        <RouterLink href="/?page=2" onClick={onChildClick} />
      </Pagination.Next>,
    );
    const next = screen.getByRole("link", { name: "다음 페이지" });
    expect(next.getAttribute("aria-disabled")).toBe("true");
    expect(next.hasAttribute("data-disabled")).toBe(true);
    expect(next.getAttribute("tabindex")).toBe("-1");
    await userEvent.click(next);
    expect(onClick).not.toHaveBeenCalled();
    expect(onChildClick).not.toHaveBeenCalled();
    expect(onNavigate).not.toHaveBeenCalled();
  });
});
