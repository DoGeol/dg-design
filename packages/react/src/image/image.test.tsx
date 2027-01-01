import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Image, type ImageProps } from "./Image";

// jsdom은 그림을 받지 않는다. 받은 정도를 정해 주고, load·error는 사용자가 일으키는 일이 아니라 fireEvent로 보낸다.
const given = (complete: boolean, naturalWidth = 0, decode = () => Promise.resolve()) => {
  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(complete);
  vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(naturalWidth);
  HTMLImageElement.prototype.decode = decode;
};
const Photo = (props: Partial<ImageProps>) => <Image alt="의자" src="/chair.png" ratio={4 / 3} data-testid="img" className="box" {...props} />;
const box = () => document.querySelector<HTMLElement>(".box")!;
const state = () => box().dataset.state;

afterEach(() => vi.restoreAllMocks());

describe("Image", () => {
  it("받는 동안은 스켈레톤을, 다 받으면 그림만 둔다", () => {
    given(false);
    const onLoad = vi.fn();
    render(<Photo onLoad={onLoad} />);
    expect(state()).toBe("loading");
    expect(box().querySelector(".dds-skeleton")).toBeTruthy();
    fireEvent.load(screen.getByTestId("img"));
    expect(state()).toBe("loaded");
    expect(box().querySelector(".dds-skeleton")).toBeNull();
    expect(onLoad).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole("img", { name: "의자" })).toHaveLength(1);
  });

  it("받지 못하면 이름을 한 번만 읽히게 대신할 것을 보인다", () => {
    given(false);
    const onError = vi.fn();
    render(<Photo onError={onError} fallback={<b>사진 없음</b>} />);
    fireEvent.error(screen.getByTestId("img"));
    expect(state()).toBe("error");
    expect(onError).toHaveBeenCalledTimes(1);
    expect(screen.getByText("사진 없음").parentElement!.getAttribute("aria-label")).toBe("의자");
  });

  it("주소가 없으면 곧바로 대신할 것을 보인다. 꾸밈이면 읽히지 않는다", () => {
    given(true);
    const { rerender } = render(<Photo src={undefined} />);
    expect(state()).toBe("error");
    expect(box().querySelector(".dds-image__alt")!.textContent).toBe("의자");
    rerender(<Photo src="" alt="" />);
    expect(box().querySelector(".dds-image__fallback")!.getAttribute("aria-hidden")).toBe("true");
    expect(box().querySelector(".dds-image__alt")).toBeNull();
  });

  it("이미 받아 둔 그림은 기다리지 않는다", () => {
    given(true, 400);
    render(<Photo />);
    expect(state()).toBe("loaded");
  });

  it("끝났는데 폭이 0이면 풀어 보고 정한다", async () => {
    given(true, 0, () => Promise.reject(new Error("broken")));
    const { unmount } = render(<Photo />);
    await waitFor(() => expect(state()).toBe("error"));
    unmount();
    given(true, 0);
    render(<Photo />);
    await waitFor(() => expect(state()).toBe("loaded"));
  });

  it("주소가 바뀌면 처음부터 다시 한다", () => {
    given(false);
    const { rerender } = render(<Photo />);
    fireEvent.error(screen.getByTestId("img"));
    rerender(<Photo src="/desk.png" alt="책상" />);
    expect(state()).toBe("loading");
    fireEvent.load(screen.getByTestId("img"));
    expect(state()).toBe("loaded");
  });

  it("서버가 그린 그림은 감추지 않는다", () => {
    const html = renderToString(<Photo />);
    expect(html).toContain('data-state="idle"');
    expect(html).toContain('src="/chair.png"');
  });

  it("비율은 ratio, 없으면 width와 height로 잡는다", () => {
    given(false);
    const { rerender } = render(<Photo ratio={undefined} width={160} height={90} />);
    expect(box().style.width).toBe("160px");
    expect(Number.parseFloat(box().style.aspectRatio)).toBeCloseTo(16 / 9);
    rerender(<Photo ratio={1} width={160} height={90} style={{ width: "50%" }} />);
    expect(Number.parseFloat(box().style.aspectRatio)).toBe(1);
    expect(box().style.width).toBe("50%");
  });
});
