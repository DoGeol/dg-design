import { act, render, screen } from "@testing-library/react";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Skeleton, SkeletonGroup, SkeletonText, type SkeletonGroupProps } from "./Skeleton";

describe("Skeleton", () => {
  it("기본 radius는 medium이다", () => {
    render(<Skeleton data-testid="skeleton" />);

    expect(screen.getByTestId("skeleton").classList.contains("dds-skeleton--radius_medium")).toBe(
      true,
    );
  });

  it.each(["none", "small", "medium", "full"] as const)(
    "radius=%s는 대응하는 radius 클래스를 붙인다",
    (radius) => {
      render(<Skeleton radius={radius} data-testid={`skeleton-${radius}`} />);

      const skeleton = screen.getByTestId(`skeleton-${radius}`);
      expect(skeleton.classList.contains(`dds-skeleton--radius_${radius}`)).toBe(true);
    },
  );

  it("임의의 크기·네이티브 div 속성·className·style을 보존한다", () => {
    render(
      <Skeleton
        data-testid="skeleton"
        id="loading-card"
        title="로딩 중"
        className="custom-skeleton"
        style={{ width: "13rem", height: "2.5rem" }}
      />,
    );

    const skeleton = screen.getByTestId("skeleton") as HTMLDivElement;
    expect(skeleton.id).toBe("loading-card");
    expect(skeleton.title).toBe("로딩 중");
    expect(skeleton.classList.contains("dds-skeleton")).toBe(true);
    expect(skeleton.classList.contains("custom-skeleton")).toBe(true);
    expect(skeleton.style.width).toBe("13rem");
    expect(skeleton.style.height).toBe("2.5rem");
  });

  it("기본적으로 aria-hidden=true이고 명시한 값은 보존한다", () => {
    const { rerender } = render(<Skeleton data-testid="skeleton" />);
    expect(screen.getByTestId("skeleton").getAttribute("aria-hidden")).toBe("true");

    rerender(<Skeleton aria-hidden={false} data-testid="skeleton" />);
    expect(screen.getByTestId("skeleton").getAttribute("aria-hidden")).toBe("false");
  });

  it("사용자가 전달한 role은 추가하지 않거나 덮어쓰지 않는다", () => {
    const { rerender } = render(<Skeleton data-testid="skeleton" />);
    expect(screen.getByTestId("skeleton").getAttribute("role")).toBeNull();

    rerender(<Skeleton role="status" data-testid="skeleton" />);
    expect(screen.getByTestId("skeleton").getAttribute("role")).toBe("status");
  });

  it("ref가 루트 div를 가리킨다", () => {
    const ref = React.createRef<HTMLDivElement>();
    render(<Skeleton ref={ref} />);

    expect(ref.current).toBeInstanceOf(HTMLDivElement);
    expect(ref.current?.classList.contains("dds-skeleton")).toBe(true);
  });
});

it("SkeletonText는 줄 수만큼 자리를 만들고 문단 안에 둘 수 있다", () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const { container } = render(<p><SkeletonText lines={3} style={{ width: "50%" }} /></p>);
  const text = container.querySelector<HTMLElement>(".dds-skeleton-text")!;
  expect(text.getAttribute("aria-hidden")).toBe("true");
  expect(text.style.width).toBe("50%");
  expect(text.querySelectorAll(".dds-skeleton")).toHaveLength(3);
  expect(error).not.toHaveBeenCalled();
  error.mockRestore();
});

describe("SkeletonGroup", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  const group = (loading: boolean, props: Partial<SkeletonGroupProps> = {}) => (
    <SkeletonGroup loading={loading} label="주문을 불러오는 중입니다" fallback={<Skeleton data-testid="place" />} {...props}>
      {props.children ?? <input aria-label="주문 번호" />}
    </SkeletonGroup>
  );
  const pass = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
  const place = () => screen.queryByTestId("place");
  const content = () => screen.queryByRole("textbox");
  const said = () => screen.getByRole("status").textContent;

  it("0.2초 안에 끝나면 알리지 않고 바로 내용을 보인다", () => {
    const { rerender } = render(group(true));
    expect(content()).toBeNull();
    expect(place()?.closest("[data-late]")?.getAttribute("aria-hidden")).toBe("true");
    pass(150);
    expect(said()).toBe("");
    rerender(group(false));
    expect(place()).toBeNull();
    expect(content()).not.toBeNull();
    pass(1000);
    expect(said()).toBe("");
  });

  it("한 번 보인 자리는 적어도 0.4초 있고, 내용이 온 뒤 겹쳐서 사라진다", () => {
    const { rerender } = render(group(true));
    pass(250);
    expect(said()).toBe("주문을 불러오는 중입니다");
    rerender(group(false));
    expect(content()).toBeNull();
    pass(390);
    expect(content()).toBeNull();
    pass(20);
    expect(content()).not.toBeNull();
    expect(place()).not.toBeNull();
    expect(said()).toBe("");
    pass(250);
    expect(place()).toBeNull();
  });

  it("오래 보였으면 끝나자마자 바꾼다", () => {
    const { rerender } = render(group(true));
    pass(250);
    pass(3000);
    rerender(group(false));
    pass(1);
    expect(content()).not.toBeNull();
  });

  it("다시 불러올 때는 0.2초 동안 앞의 내용을 두고, 금방 끝나면 그 내용이 그대로 이어진다", () => {
    const { rerender } = render(group(false));
    const input = content();
    // 앱이 값을 비운 채 그려도 앞의 것을 보인다.
    rerender(group(true, { children: <b>빈 값</b> }));
    pass(150);
    expect(content()).toBe(input);
    expect(place()).toBeNull();
    rerender(group(false));
    expect(content()).toBe(input);

    rerender(group(true));
    pass(250);
    expect(content()).toBeNull();
    expect(place()?.closest("[data-late]")).toBeNull();
  });

  it("자리가 옅어지는 동안 다시 불러와도 방금 온 내용을 둔다", () => {
    const { rerender } = render(group(true));
    pass(250);
    rerender(group(false));
    pass(400);
    expect(place()).not.toBeNull();
    const input = content();
    rerender(group(true));
    expect(content()).toBe(input);
    expect(place()).toBeNull();
  });

  it("보이는 동안 끝났다가 곧바로 다시 불러오면 자리가 그대로 있다", () => {
    const { rerender } = render(group(true));
    pass(250);
    rerender(group(false));
    pass(100);
    rerender(group(true));
    pass(2000);
    expect(place()).not.toBeNull();
    expect(said()).toBe("주문을 불러오는 중입니다");
  });

  it("빛의 종류를 속성으로 넘기고, 주지 않으면 바깥 것을 따르게 비워 둔다", () => {
    const { container, rerender } = render(group(true, { animation: "pulse" }));
    const root = container.firstElementChild!;
    expect(root.getAttribute("data-dds-skeleton")).toBe("pulse");
    rerender(group(true));
    expect(root.hasAttribute("data-dds-skeleton")).toBe(false);
  });

  it("서버에서 그린 화면에도 자리가 있다", () => {
    const html = renderToString(group(true));
    expect(html).toContain("dds-skeleton-group__fallback");
    expect(html).not.toContain("주문 번호");
  });
});
