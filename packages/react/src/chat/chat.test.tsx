import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { Chat } from "./Chat";
import { appended } from "./use-chat-scroll";

// 스크롤과 높이는 jsdom에 없다. 따라가기·자리 지키기는 브라우저 시험(chat.spec.ts)이 본다.
describe("Chat", () => {
  it("대화는 이름이 있는 log이고 키보드로 스크롤된다. ref는 스크롤되는 요소다", () => {
    const ref = React.createRef<HTMLDivElement>();
    render(<Chat.Log ref={ref} aria-label="박서연 님과의 대화" className="mine"><Chat.Marker>오늘</Chat.Marker></Chat.Log>);
    const log = screen.getByRole("log", { name: "박서연 님과의 대화" });
    expect(ref.current).toBe(log);
    expect(log.tabIndex).toBe(0);
    expect(log.classList.contains("mine")).toBe(false);
    expect(document.querySelector(".mine")!.contains(log)).toBe(true);
  });

  it("내 글에는 읽어 주는 이름이 있고, 상대 글에는 보이는 이름이 있다", () => {
    render(
      <Chat.Log aria-label="대화">
        <Chat.Message name="박서연"><Chat.Bubble time="오후 5:12">안녕하세요</Chat.Bubble></Chat.Message>
        <Chat.Message side="end"><Chat.Bubble>네</Chat.Bubble></Chat.Message>
      </Chat.Log>,
    );
    const [theirs, mine] = document.querySelectorAll<HTMLElement>(".dds-chat__message");
    expect(theirs!.textContent).toBe("박서연안녕하세요오후 5:12");
    expect(mine!.textContent).toBe("나네");
  });

  it("쓰는 중에는 aria-busy이고, 글이 오기 전에만 안내를 보인다", () => {
    const { rerender } = render(<Chat.Bubble status="writing" data-testid="bubble" />);
    const bubble = screen.getByTestId("bubble");
    expect(bubble.getAttribute("aria-busy")).toBe("true");
    expect(bubble.textContent).toBe("답장 쓰는 중");
    rerender(<Chat.Bubble status="writing" data-testid="bubble">알겠</Chat.Bubble>);
    expect(bubble.textContent).toBe("알겠");
    rerender(<Chat.Bubble data-testid="bubble" time="오전 9:30">알겠습니다</Chat.Bubble>);
    expect(screen.getByTestId("bubble")).toBe(bubble);
    expect(bubble.hasAttribute("aria-busy")).toBe(false);
  });

  it("보내는 중에는 시각 대신 도는 표시를, 실패하면 재전송과 삭제를 둔다", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const onDelete = vi.fn();
    const { rerender } = render(<Chat.Bubble status="sending" time="오전 9:31">네</Chat.Bubble>);
    expect(screen.getByText("보내는 중")).toBeTruthy();
    expect(screen.queryByText("오전 9:31")).toBeNull();
    rerender(<Chat.Bubble status="failed" time="오전 9:31" onRetry={onRetry} onDelete={onDelete}>네</Chat.Bubble>);
    expect(screen.queryByText("오전 9:31")).toBeNull();
    expect(screen.getByText("보내지 못했습니다").className).toBe("dds-sr-only");
    await user.click(screen.getByRole("button", { name: "재전송" }));
    await user.click(screen.getByRole("button", { name: "삭제" }));
    expect([onRetry, onDelete].map((fn) => fn.mock.calls.length)).toEqual([1, 1]);
    // 누를 것이 없으면 말로 보인다.
    rerender(<Chat.Bubble status="failed">네</Chat.Bubble>);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("보내지 못했습니다").className).toBe("");
  });

  it("재전송 버튼이 사라져도 포커스가 대화에 남는다", async () => {
    const user = userEvent.setup();
    function Resend() {
      const [status, setStatus] = React.useState<"failed" | "sending">("failed");
      return (
        <Chat.Log aria-label="대화">
          <Chat.Bubble status={status} onRetry={() => setStatus("sending")}>네</Chat.Bubble>
        </Chat.Log>
      );
    }
    render(<Resend />);
    screen.getByRole("button", { name: "재전송" }).focus();
    await user.keyboard("{Enter}");
    expect(screen.queryByRole("button", { name: "재전송" })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("log"));
  });

  it("준 문구만 바뀐다", () => {
    render(
      <Chat.Log aria-label="Chat" messages={{ failed: "Not sent", retry: undefined }}>
        <Chat.Message side="end"><Chat.Bubble status="failed" onRetry={() => {}}>Hi</Chat.Bubble></Chat.Message>
      </Chat.Log>,
    );
    const log = within(screen.getByRole("log"));
    expect(log.getByText("Not sent")).toBeTruthy();
    expect(log.getByRole("button", { name: "재전송" })).toBeTruthy();
  });

  it("대화가 다시 그려져도 앱이 memo로 감싼 말풍선은 그대로다", () => {
    const drawn = vi.fn();
    const Row = React.memo(() => (
      <React.Profiler id="row" onRender={drawn}>
        <Chat.Message side="end">안녕하세요</Chat.Message>
      </React.Profiler>
    ));
    const { rerender } = render(<Chat.Log aria-label="대화"><Row /></Chat.Log>);
    drawn.mockClear();
    rerender(<Chat.Log aria-label="대화"><Row /><p>이어지는 글</p></Chat.Log>);
    expect(drawn).not.toHaveBeenCalled();
  });

  it("내용이 짧으면 지난 글을 한 번 부르고, 받아 올 때까지 다시 부르지 않는다", () => {
    const onReachStart = vi.fn();
    const View = ({ from }: { from: number }) => (
      <Chat.Log aria-label="대화" onReachStart={onReachStart}>
        <Chat.Message>{[1, 2, 3].filter((id) => id >= from).map((id) => <Chat.Bubble key={id}>{id}</Chat.Bubble>)}</Chat.Message>
      </Chat.Log>
    );
    const { rerender } = render(<View from={3} />);
    expect(onReachStart).toHaveBeenCalledTimes(1);
    rerender(<View from={3} />);
    expect(onReachStart).toHaveBeenCalledTimes(1);
    rerender(<View from={2} />);
    expect(onReachStart).toHaveBeenCalledTimes(2);
  });

  it("서버에서 그린다", () => {
    expect(renderToString(<Chat.Log aria-label="대화"><Chat.Marker>오늘</Chat.Marker></Chat.Log>)).toContain('role="log"');
  });
});

describe("appended", () => {
  const node = () => document.body.appendChild(document.createElement("i"));

  it("끝에 더해진 것만 준다. 앞에 더해진 지난 글과 바뀌어 선 글은 아니다", () => {
    const [old, a, b, typing, answer, next] = [node(), node(), node(), node(), node(), node()];
    expect(appended([a, b], [a, b, next])).toEqual([next]);
    expect(appended([a, b], [old, a, b])).toEqual([]);
    typing.remove();
    expect(appended([a, b, typing], [a, b])).toEqual([]);
    expect(appended([a, b, typing], [a, b, answer])).toEqual([]);
    expect(appended([a, b, typing], [a, b, answer, next])).toEqual([next]);
  });

  it("남은 것이 없으면 다른 대화다", () => {
    const [gone, other] = [node(), node()];
    gone.remove();
    expect(appended([gone], [other])).toBeNull();
    expect(appended([], [other])).toBeNull();
  });
});
