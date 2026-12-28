import { render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { NotificationBadge } from "./NotificationBadge";

describe("NotificationBadge", () => {
  it("count 생략 시 라벨 없는 dot을 렌더한다", () => {
    render(<NotificationBadge data-testid="badge" />);
    const el = screen.getByTestId("badge");
    expect(el.classList.contains("dds-notification-badge--dot")).toBe(true);
    expect(el.textContent).toBe("");
  });

  it("count=5는 '5'를 렌더한다", () => {
    render(<NotificationBadge count={5} />);
    expect(screen.getByText("5")).toBeTruthy();
  });

  it("count=150, max=99는 '99+'를 렌더한다", () => {
    render(<NotificationBadge count={150} max={99} />);
    expect(screen.getByText("99+")).toBeTruthy();
  });

  it("count=0은 기본적으로 아무것도 렌더하지 않는다", () => {
    const { container } = render(<NotificationBadge count={0} data-testid="badge" />);
    expect(container.innerHTML).toBe("");
    expect(screen.queryByTestId("badge")).toBeNull();
  });

  it("count=0 + isShowEmpty는 '0'을 렌더한다", () => {
    render(<NotificationBadge count={0} isShowEmpty />);
    expect(screen.getByText("0")).toBeTruthy();
  });

  it.each([-3, NaN])("count=%s는 0으로 본다", (count) => {
    const { container, rerender } = render(<NotificationBadge count={count} />);
    expect(container.innerHTML).toBe("");

    rerender(<NotificationBadge count={count} isShowEmpty />);
    expect(container.textContent).toBe("0");
  });

  it("intent 기본값은 critical이다", () => {
    render(<NotificationBadge count={1} />);
    expect(screen.getByText("1").classList.contains("dds-notification-badge--intent_critical")).toBe(
      true,
    );
  });

  it("intent='brand'는 brand 클래스로 전환된다", () => {
    render(<NotificationBadge count={1} intent="brand" />);
    const el = screen.getByText("1");
    expect(el.classList.contains("dds-notification-badge--intent_brand")).toBe(true);
    expect(el.classList.contains("dds-notification-badge--intent_critical")).toBe(false);
  });
});

describe("NotificationBadge 움직임", () => {
  // jsdom에는 animate가 없다.
  const animate = vi.fn();
  afterEach(() => {
    animate.mockClear();
    delete (Element.prototype as { animate?: unknown }).animate;
  });
  const moved = () => animate.mock.calls.splice(0).map(([frames]) => frames);

  it("새로 생기거나 늘 때만 튀어나온다", () => {
    Element.prototype.animate = animate;
    const { rerender } = render(<NotificationBadge count={0} />);
    rerender(<NotificationBadge count={2} />);
    expect(moved()).toEqual([{ opacity: [0, 1] }, { scale: [0.5, 1] }]);
    rerender(<NotificationBadge count={3} />);
    expect(moved()).toEqual([{ scale: [0.75, 1] }]);
    rerender(<NotificationBadge count={1} />);
    rerender(<NotificationBadge count={1} intent="brand" />);
    expect(moved()).toEqual([]);
  });

  it("처음 그릴 때와 보이는 글이 그대로일 때는 움직이지 않는다", () => {
    Element.prototype.animate = animate;
    const { rerender } = render(<NotificationBadge count={100} />);
    rerender(<NotificationBadge count={150} />);
    expect(moved()).toEqual([]);
  });
});
