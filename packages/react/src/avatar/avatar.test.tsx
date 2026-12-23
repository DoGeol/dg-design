import { act, render, screen, within } from "@testing-library/react";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { Avatar } from "./Avatar";

function TestAvatar(props: Partial<React.ComponentProps<typeof Avatar.Image>> = {}) {
  return (
    <Avatar.Root>
      <Avatar.Image alt="프로필" src="/profile.png" {...props} />
      <Avatar.Fallback>DG</Avatar.Fallback>
    </Avatar.Root>
  );
}

describe("Avatar", () => {
  it("초기에는 loading 상태와 fallback을 표시한다", () => {
    render(<TestAvatar />);
    const image = screen.getByAltText("프로필");
    const fallback = screen.getByText("DG");

    expect(image.getAttribute("data-loading-state")).toBe("loading");
    expect(image.hidden).toBe(true);
    expect(fallback.hidden).toBe(false);
    expect(fallback.parentElement?.getAttribute("data-loading-state")).toBe("loading");
  });

  it("load와 error 이벤트에 맞춰 Image와 Fallback을 전환하고 사용자 이벤트를 보존한다", () => {
    const onLoad = vi.fn();
    const onError = vi.fn();
    render(<TestAvatar onLoad={onLoad} onError={onError} />);
    const image = screen.getByAltText("프로필");

    act(() => image.dispatchEvent(new Event("load", { bubbles: true })));
    expect(onLoad).toHaveBeenCalledTimes(1);
    expect(image.hidden).toBe(false);
    expect(screen.getByText("DG").hidden).toBe(true);

    act(() => image.dispatchEvent(new Event("error", { bubbles: true })));
    expect(onError).toHaveBeenCalledTimes(1);
    expect(image.hidden).toBe(true);
    expect(screen.getByText("DG").hidden).toBe(false);
  });

  it("src 변경 시 loading으로 되돌린 뒤 새 load와 error 상태를 반영한다", () => {
    const { rerender } = render(<TestAvatar src="/first-profile.png" />);
    const image = screen.getByAltText("프로필");

    act(() => image.dispatchEvent(new Event("load", { bubbles: true })));
    expect(image.hidden).toBe(false);

    rerender(<TestAvatar src="/second-profile.png" />);
    expect(image.getAttribute("data-loading-state")).toBe("loading");
    expect(image.hidden).toBe(true);
    expect(screen.getByText("DG").hidden).toBe(false);

    act(() => image.dispatchEvent(new Event("load", { bubbles: true })));
    expect(image.hidden).toBe(false);
    expect(screen.getByText("DG").hidden).toBe(true);

    act(() => image.dispatchEvent(new Event("error", { bubbles: true })));
    expect(image.hidden).toBe(true);
    expect(screen.getByText("DG").hidden).toBe(false);
  });

  it.each([
    ["small", "dds-avatar--size_small"],
    ["medium", "dds-avatar--size_medium"],
    ["large", "dds-avatar--size_large"],
    ["xlarge", "dds-avatar--size_xlarge"],
  ] as const)("size=%s 클래스를 적용하고 Badge를 Root 안에 배치한다", (size, className) => {
    render(
      <Avatar.Root size={size}>
        <Avatar.Fallback>DG</Avatar.Fallback>
        <Avatar.Badge data-testid="badge">online</Avatar.Badge>
      </Avatar.Root>,
    );
    const avatar = screen.getByText("DG").parentElement!;
    expect(avatar.classList.contains(className)).toBe(true);
    expect(screen.getByTestId("badge").classList.contains("dds-avatar__badge")).toBe(true);
  });

  it("hydration 뒤 complete 이미지의 natural size로 캐시 결과를 판정한다", () => {
    render(
      <Avatar.Root>
        <Avatar.Image
          alt="캐시된 프로필"
          src="/cached-profile.png"
          ref={(image) => {
            if (!image) return;
            Object.defineProperties(image, {
              complete: { configurable: true, value: true },
              naturalWidth: { configurable: true, value: 20 },
              naturalHeight: { configurable: true, value: 20 },
            });
          }}
        />
        <Avatar.Fallback>DG</Avatar.Fallback>
      </Avatar.Root>,
    );
    expect(screen.getByAltText("캐시된 프로필").hidden).toBe(false);
  });

  it("hydration 뒤 natural size가 0인 complete 이미지는 캐시 error로 판정한다", () => {
    render(
      <Avatar.Root>
        <Avatar.Image
          alt="실패한 캐시 프로필"
          src="/missing-profile.png"
          ref={(image) => {
            if (!image) return;
            Object.defineProperties(image, {
              complete: { configurable: true, value: true },
              naturalWidth: { configurable: true, value: 0 },
              naturalHeight: { configurable: true, value: 0 },
            });
          }}
        />
        <Avatar.Fallback>DG</Avatar.Fallback>
      </Avatar.Root>,
    );

    const image = screen.getByAltText("실패한 캐시 프로필");
    expect(image.getAttribute("data-loading-state")).toBe("error");
    expect(image.hidden).toBe(true);
    expect(screen.getByText("DG").hidden).toBe(false);
  });

  it("기본 motion은 none이라 네트워크 load도 페이드 없이 즉시 바뀐다", () => {
    render(<TestAvatar />);
    const image = screen.getByAltText("프로필");

    act(() => image.dispatchEvent(new Event("load", { bubbles: true })));
    expect(image.hasAttribute("data-fade")).toBe(false);
    expect(screen.getByText("DG").hidden).toBe(true);
  });

  it("Image ref를 소비자에게 전달한다", () => {
    const ref = React.createRef<HTMLImageElement>();
    render(
      <Avatar.Root>
        <Avatar.Image ref={ref} alt="프로필" src="/profile.png" />
        <Avatar.Fallback>DG</Avatar.Fallback>
      </Avatar.Root>,
    );
    expect(ref.current).toBe(screen.getByAltText("프로필"));
  });
});

/** 프레임·좌표는 jsdom이 판정할 수 없어 브라우저 기능 테스트가 맡는다 — 상태 배선만 본다. */
describe("Avatar motion=auto", () => {
  function AutoAvatar({
    motion = "auto",
    ...props
  }: Partial<React.ComponentProps<typeof Avatar.Image>> & { motion?: "auto" | "none" } = {}) {
    return (
      <Avatar.Root motion={motion}>
        <Avatar.Image alt="프로필" src="/profile.png" {...props} />
        <Avatar.Fallback>DG</Avatar.Fallback>
      </Avatar.Root>
    );
  }
  const fallback = () => screen.getByText("DG");
  /** jsdom의 rAF는 다음 매크로태스크에 돈다. */
  const nextFrame = () => act(async () => void (await new Promise((r) => setTimeout(r, 20))));

  it("네트워크 load는 시작 프레임을 거쳐 전환하고, 그동안 fallback을 장식으로 남긴다", async () => {
    render(<AutoAvatar />);
    const image = screen.getByAltText("프로필");

    act(() => image.dispatchEvent(new Event("load", { bubbles: true })));
    // 의미 상태는 전환을 기다리지 않는다.
    expect(image.getAttribute("data-loading-state")).toBe("loaded");
    expect(image.hidden).toBe(false);
    expect(image.getAttribute("data-fade")).toBe("start");
    // 빈 자리가 보이지 않게 fallback은 남기되 접근성 트리에서는 뺀다.
    expect(fallback().hidden).toBe(false);
    expect(fallback().getAttribute("aria-hidden")).toBe("true");

    await nextFrame();
    expect(image.getAttribute("data-fade")).toBe("run");

    act(() => image.dispatchEvent(new Event("transitionend", { bubbles: true })));
    expect(image.hasAttribute("data-fade")).toBe(false);
    expect(fallback().hidden).toBe(true);
    expect(fallback().hasAttribute("aria-hidden")).toBe(false);
  });

  it("캐시 완료 이미지는 페이드 없이 즉시 표시한다(뒤늦은 load 이벤트도 페이드를 켜지 않는다)", async () => {
    render(
      <Avatar.Root motion="auto">
        <Avatar.Image
          alt="캐시된 프로필"
          src="/cached.png"
          ref={(image) => {
            if (!image) return;
            Object.defineProperties(image, {
              complete: { configurable: true, value: true },
              naturalWidth: { configurable: true, value: 20 },
              naturalHeight: { configurable: true, value: 20 },
            });
          }}
        />
        <Avatar.Fallback>DG</Avatar.Fallback>
      </Avatar.Root>,
    );
    const image = screen.getByAltText("캐시된 프로필");

    expect(image.hidden).toBe(false);
    expect(image.hasAttribute("data-fade")).toBe(false);
    expect(fallback().hidden).toBe(true);

    act(() => image.dispatchEvent(new Event("load", { bubbles: true })));
    await nextFrame();
    expect(image.hasAttribute("data-fade")).toBe(false);
  });

  it("오류는 페이드를 취소하고 fallback을 즉시 되돌린다", async () => {
    render(<AutoAvatar />);
    const image = screen.getByAltText("프로필");

    act(() => image.dispatchEvent(new Event("load", { bubbles: true })));
    expect(image.getAttribute("data-fade")).toBe("start");

    act(() => image.dispatchEvent(new Event("error", { bubbles: true })));
    expect(image.getAttribute("data-loading-state")).toBe("error");
    expect(image.hidden).toBe(true);
    expect(image.hasAttribute("data-fade")).toBe(false);
    expect(fallback().hidden).toBe(false);

    await nextFrame();
    expect(image.hasAttribute("data-fade")).toBe(false);
  });

  it("src를 갈아끼우면 진행 중 페이드를 취소하고 이전 이미지를 남기지 않는다", async () => {
    const { rerender } = render(<AutoAvatar src="/first.png" />);
    const image = screen.getByAltText("프로필");

    act(() => image.dispatchEvent(new Event("load", { bubbles: true })));
    expect(image.getAttribute("data-fade")).toBe("start");

    rerender(<AutoAvatar src="/second.png" />);
    expect(image.getAttribute("data-loading-state")).toBe("loading");
    expect(image.hidden).toBe(true);
    expect(image.hasAttribute("data-fade")).toBe(false);
    await nextFrame();
    expect(image.hasAttribute("data-fade")).toBe(false);
  });

  it("이전 src의 늦은 load 이벤트는 상태를 덮지 않지만 소비자 콜백은 그대로 부른다", () => {
    const onLoad = vi.fn();
    render(<AutoAvatar src="/current.png" onLoad={onLoad} />);
    const image = screen.getByAltText("프로필");

    // 이전 요청이 늦게 도착한 상황 — 이벤트의 src가 지금 걸린 src와 다르다.
    image.setAttribute("src", "/stale.png");
    act(() => image.dispatchEvent(new Event("load", { bubbles: true })));

    expect(onLoad).toHaveBeenCalledTimes(1);
    expect(image.getAttribute("data-loading-state")).toBe("loading");
    expect(image.hasAttribute("data-fade")).toBe(false);
  });

  it("motion을 도중에 꺼도 이미지가 투명하게 남지 않고, DOM에 motion은 새지 않는다", () => {
    const { rerender } = render(<AutoAvatar />);
    const image = screen.getByAltText("프로필");

    act(() => image.dispatchEvent(new Event("load", { bubbles: true })));
    expect(image.getAttribute("data-fade")).toBe("start");

    rerender(<AutoAvatar motion="none" />);
    expect(image.hasAttribute("data-fade")).toBe(false);
    expect(image.hidden).toBe(false);
    expect(fallback().hidden).toBe(true);
    expect(image.parentElement?.hasAttribute("motion")).toBe(false);
  });
});

describe("Avatar 이미지 제거·교체", () => {
  /** jsdom은 이미지를 받지 않는다 — 캐시에서 이미 끝난 이미지를 흉내 낸다. */
  const cached = (image: HTMLImageElement | null) => {
    if (!image) return;
    Object.defineProperties(image, {
      complete: { configurable: true, value: true },
      naturalWidth: { configurable: true, value: 20 },
      naturalHeight: { configurable: true, value: 20 },
    });
  };
  const tree = (image: React.ReactNode, motion: "auto" | "none" = "none") => (
    <Avatar.Root motion={motion} data-testid="root">
      {image}
      <Avatar.Fallback>김</Avatar.Fallback>
    </Avatar.Root>
  );
  const state = () => screen.getByTestId("root").getAttribute("data-loading-state");

  it.each(["none", "auto"] as const)("로드된 Image를 빼면 fallback이 돌아온다(motion=%s)", (motion) => {
    const { rerender } = render(tree(<Avatar.Image alt="사진" src="/a.png" />, motion));
    act(() => screen.getByAltText("사진").dispatchEvent(new Event("load", { bubbles: true })));
    expect(state()).toBe("loaded");

    rerender(tree(null, motion));
    expect(state()).toBe("loading");
    expect(screen.getByText("김").hidden).toBe(false);
    expect(screen.getByText("김").hasAttribute("aria-hidden")).toBe(false);

    rerender(tree(<Avatar.Image alt="사진" src="/a.png" ref={cached} />, motion));
    expect(state()).toBe("loaded");
    expect(screen.getByText("김").hidden).toBe(true);
  });

  it("key로 갈아끼운 캐시 이미지의 판정을 이전 Image의 정리가 지우지 않는다", () => {
    const { rerender } = render(tree(<Avatar.Image key="a" alt="사진" src="/a.png" ref={cached} />));
    rerender(tree(<Avatar.Image key="b" alt="사진" src="/b.png" ref={cached} />));
    expect(state()).toBe("loaded");
    expect(screen.getByAltText("사진").hidden).toBe(false);
  });

  it("StrictMode에서도 캐시 이미지를 표시한다", () => {
    render(<React.StrictMode>{tree(<Avatar.Image alt="사진" src="/a.png" ref={cached} />)}</React.StrictMode>);
    expect(state()).toBe("loaded");
  });

  it("loading=lazy는 로드 전에도 상자를 남기고 실패하면 숨긴다", () => {
    const { rerender } = render(tree(<Avatar.Image alt="사진" src="/a.png" loading="lazy" />));
    const image = screen.getByAltText("사진");
    // display: none이면 브라우저가 lazy 요청을 시작하지 않는다.
    expect(image.hidden).toBe(false);
    expect(image.getAttribute("data-loading-state")).toBe("loading");
    expect(screen.getByText("김").hidden).toBe(false);

    act(() => image.dispatchEvent(new Event("error", { bubbles: true })));
    expect(image.hidden).toBe(true);

    rerender(tree(<Avatar.Image alt="사진" src="/b.png" loading="lazy" />));
    expect(image.hidden).toBe(false);
  });
});

describe("Avatar.Root 역할", () => {
  it("이름이 있을 때만 img 역할을 갖는다", () => {
    render(
      <>
        <span id="name">김지원</span>
        <Avatar.Root aria-label="이서준, 온라인">
          <Avatar.Fallback>이</Avatar.Fallback>
        </Avatar.Root>
        <Avatar.Root aria-labelledby="name">
          <Avatar.Fallback>김</Avatar.Fallback>
        </Avatar.Root>
        <Avatar.Root data-testid="unnamed">
          <Avatar.Fallback>박</Avatar.Fallback>
        </Avatar.Root>
        <Avatar.Root data-testid="empty" aria-label="">
          <Avatar.Fallback>최</Avatar.Fallback>
        </Avatar.Root>
      </>,
    );
    expect(screen.getByRole("img", { name: "이서준, 온라인" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "김지원" })).toBeTruthy();
    expect(screen.getByTestId("unnamed").hasAttribute("role")).toBe(false);
    expect(screen.getByTestId("empty").hasAttribute("role")).toBe(false);
  });

  it("소비자가 준 role이 이긴다", () => {
    render(<Avatar.Root role="group" aria-label="김지원" />);
    expect(screen.getByRole("group", { name: "김지원" })).toBeTruthy();
  });
});

describe("Avatar.Image ref", () => {
  it("고정된 ref 콜백은 다시 렌더해도 떼었다 붙이지 않는다", () => {
    const ref = vi.fn();
    const tree = (title: string) => (
      <Avatar.Root>
        <Avatar.Image ref={ref} alt="프로필" src="/profile.png" title={title} />
      </Avatar.Root>
    );
    const { rerender } = render(tree("a"));
    rerender(tree("b"));
    rerender(tree("c"));
    expect(ref).toHaveBeenCalledTimes(1);
  });
});

describe("Avatar.Group", () => {
  const tree = (
    <Avatar.Group aria-label="참여자 15명" className="mine">
      <Avatar.Root aria-label="김하늘"><Avatar.Fallback>김</Avatar.Fallback></Avatar.Root>
      <Avatar.Root aria-label="이서준"><Avatar.Fallback>이</Avatar.Fallback></Avatar.Root>
      <Avatar.Count size="small" aria-label="외 13명">+13</Avatar.Count>
    </Avatar.Group>
  );

  it("이름 있는 group 안에서 사람과 나머지 수가 순서대로 읽힌다", () => {
    render(tree);
    const group = screen.getByRole("group", { name: "참여자 15명" });
    expect(group.className).toBe("dds-avatar-group mine");
    expect(within(group).getAllByRole("img").map((el) => el.getAttribute("aria-label"))).toEqual([
      "김하늘",
      "이서준",
      "외 13명",
    ]);
  });

  it("Count는 Root와 같은 크기 클래스를 쓰고, 이름이 없으면 글자로 읽힌다", () => {
    render(<Avatar.Count size="large" data-testid="count">+3</Avatar.Count>);
    const count = screen.getByTestId("count");
    expect(count.classList.contains("dds-avatar--size_large")).toBe(true);
    expect(count.hasAttribute("role")).toBe(false);
    expect(count.querySelector("bdi")?.textContent).toBe("+3");
  });

  it("서버와 클라이언트 출력이 같다", () => {
    const html = renderToString(tree);
    const { container } = render(tree);
    expect(html).toBe(container.innerHTML);
  });

  it("이름 없는 묶음은 타입 오류다", () => {
    // @ts-expect-error aria-label 또는 aria-labelledby가 필요하다
    render(<Avatar.Group data-testid="unnamed" />);
    expect(screen.getByTestId("unnamed")).toBeTruthy();
  });
});
