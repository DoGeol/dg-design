import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Tabs } from "../tabs/Tabs";
import { Toast, useToast, type ToastOptions } from "./Toast";

function Trigger({ options, label = "띄우기" }: { options: ToastOptions; label?: string }) {
  const toast = useToast();
  return (
    <button type="button" onClick={() => toast(options)}>
      {label}
    </button>
  );
}

/** 클릭할 때마다 서로 다른 제목의 토스트를 쌓는다. */
function Spammer() {
  const toast = useToast();
  const count = React.useRef(0);
  return (
    <button
      type="button"
      onClick={() => {
        count.current += 1;
        toast({ title: `알림 ${count.current}` });
      }}
    >
      띄우기
    </button>
  );
}

function renderWithProvider(children: React.ReactNode) {
  return render(<Toast.Provider>{children}</Toast.Provider>);
}

describe("Toast 기본", () => {
  it("훅 호출로 토스트가 뜬다", async () => {
    const user = userEvent.setup();
    renderWithProvider(<Trigger options={{ title: "저장했다", description: "변경분 3건" }} />);

    expect(screen.queryByText("저장했다")).toBeNull();
    await user.click(screen.getByRole("button", { name: "띄우기" }));

    expect(screen.getByText("저장했다")).toBeTruthy();
    expect(screen.getByText("변경분 3건")).toBeTruthy();
  });

  it("닫기 버튼으로 사라진다", async () => {
    const user = userEvent.setup();
    renderWithProvider(<Trigger options={{ title: "저장했다" }} />);

    await user.click(screen.getByRole("button", { name: "띄우기" }));
    await user.click(screen.getByRole("button", { name: "닫기" }));

    expect(screen.queryByText("저장했다")).toBeNull();
  });

  it("최대 개수를 넘기면 오래된 것부터 밀려난다", async () => {
    const user = userEvent.setup();
    renderWithProvider(<Spammer />);

    const trigger = screen.getByRole("button", { name: "띄우기" });
    for (let i = 0; i < 4; i += 1) await user.click(trigger);

    expect(screen.queryByText("알림 1")).toBeNull();
    expect(screen.getByText("알림 2")).toBeTruthy();
    expect(screen.getByText("알림 3")).toBeTruthy();
    expect(screen.getByText("알림 4")).toBeTruthy();
  });

  it("max로 최대 개수를 바꾼다", async () => {
    const user = userEvent.setup();
    render(
      <Toast.Provider max={1}>
        <Spammer />
      </Toast.Provider>,
    );

    const trigger = screen.getByRole("button", { name: "띄우기" });
    await user.click(trigger);
    await user.click(trigger);

    expect(screen.queryByText("알림 1")).toBeNull();
    expect(screen.getByText("알림 2")).toBeTruthy();
  });

  it("Provider 밖에서 useToast를 부르면 에러", () => {
    // React가 렌더 예외를 콘솔에도 뱉는다 — 테스트 출력만 조용히 시킨다.
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Trigger options={{ title: "무" }} />)).toThrow(/Toast\.Provider/);
    spy.mockRestore();
  });
});

describe("Toast live region", () => {
  it("critical은 alert, 나머지 intent는 status", async () => {
    const user = userEvent.setup();
    renderWithProvider(
      <>
        <Trigger options={{ intent: "critical", title: "실패" }} label="위험" />
        <Trigger options={{ intent: "positive", title: "성공" }} label="긍정" />
      </>,
    );

    await user.click(screen.getByRole("button", { name: "위험" }));
    await user.click(screen.getByRole("button", { name: "긍정" }));

    expect(screen.getByRole("alert").textContent).toContain("실패");
    expect(screen.getByRole("status").textContent).toContain("성공");
    // aria-live는 얹지 않는다 — role이 politeness를 이미 갖는다.
    expect(screen.getByRole("alert").getAttribute("aria-live")).toBeNull();
  });
});

describe("Toast 자동 닫힘", () => {
  beforeEach(() => {
    // shouldAdvanceTime이 없으면 user-event가 기다리는 프라미스가 가짜 시계에 갇혀 안 풀린다.
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  // delay: null이 없으면 user-event의 이벤트 간 대기가 가짜 타이머에 걸려 영원히 안 풀린다.
  function setupUser() {
    return userEvent.setup({ delay: null, advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
  }

  it("지정 시간이 지나면 스스로 사라진다", async () => {
    const user = setupUser();
    renderWithProvider(<Trigger options={{ title: "저장했다" }} />);

    await user.click(screen.getByRole("button", { name: "띄우기" }));
    expect(screen.getByText("저장했다")).toBeTruthy();

    // shouldAdvanceTime 때문에 실제 경과 시간도 시계에 더해진다 — 경계 1ms를 재지 않는다.
    act(() => void vi.advanceTimersByTime(4000));
    expect(screen.getByText("저장했다")).toBeTruthy();

    act(() => void vi.advanceTimersByTime(1500));
    expect(screen.queryByText("저장했다")).toBeNull();
  });

  it("hover 중에는 타이머가 멈추고, 벗어나면 다시 흐른다", async () => {
    const user = setupUser();
    renderWithProvider(<Trigger options={{ title: "저장했다" }} />);

    await user.click(screen.getByRole("button", { name: "띄우기" }));
    const toast = screen.getByRole("status");

    await user.hover(toast);
    act(() => void vi.advanceTimersByTime(20000));
    expect(screen.getByText("저장했다")).toBeTruthy();

    await user.unhover(toast);
    act(() => void vi.advanceTimersByTime(5000));
    expect(screen.queryByText("저장했다")).toBeNull();
  });

  it("포커스 중에는 타이머가 멈춘다", async () => {
    const user = setupUser();
    renderWithProvider(<Trigger options={{ title: "저장했다" }} />);

    await user.click(screen.getByRole("button", { name: "띄우기" }));
    act(() => void screen.getByRole("button", { name: "닫기" }).focus());

    act(() => void vi.advanceTimersByTime(20000));
    expect(screen.getByText("저장했다")).toBeTruthy();
  });

  it("터치로 한 번 두드려도 자동으로 닫힌다", async () => {
    const user = setupUser();
    renderWithProvider(<Trigger options={{ title: "저장했다" }} />);

    await user.click(screen.getByRole("button", { name: "띄우기" }));
    await user.pointer({ keys: "[TouchA]", target: screen.getByText("저장했다") });

    act(() => void vi.advanceTimersByTime(5500));
    expect(screen.queryByText("저장했다")).toBeNull();
  });

  it("다른 탭을 보는 동안에는 멈추고, 돌아오면 처음부터 다시 센다", async () => {
    const user = setupUser();
    renderWithProvider(<Spammer />);
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    const setHidden = (value: boolean) => {
      hidden.mockReturnValue(value);
      act(() => void document.dispatchEvent(new Event("visibilitychange")));
    };

    const trigger = screen.getByRole("button", { name: "띄우기" });
    await user.click(trigger);
    setHidden(true);
    act(() => void vi.advanceTimersByTime(20000));
    expect(screen.getByText("알림 1")).toBeTruthy();

    // 멈춰 있을 뿐 붙잡힌 것은 아니다 — 그 사이 쌓이면 오래된 것부터 밀려난다.
    for (let i = 0; i < 3; i += 1) await user.click(trigger);
    expect(screen.queryByText("알림 1")).toBeNull();

    setHidden(false);
    act(() => void vi.advanceTimersByTime(4000));
    expect(screen.getByText("알림 4")).toBeTruthy();
    act(() => void vi.advanceTimersByTime(1500));
    expect(screen.queryByText("알림 4")).toBeNull();
    hidden.mockRestore();
  });
});

describe("Toast 붙잡힌 항목", () => {
  const closeOf = (title: string) =>
    within(screen.getByText(title).closest<HTMLElement>(".dds-toast")!).getByRole("button", { name: "닫기" });

  it("포커스가 든 토스트는 건너뛰고 그다음 오래된 것이 밀려난다", async () => {
    const user = userEvent.setup();
    renderWithProvider(<Spammer />);
    const trigger = screen.getByRole("button", { name: "띄우기" });
    for (let i = 0; i < 3; i += 1) await user.click(trigger);

    act(() => closeOf("알림 1").focus());
    // 버튼을 누르면 포커스가 옮겨 간다 — 비동기 결과가 도착한 것처럼 포커스 없이 부른다.
    act(() => trigger.click());

    expect(document.activeElement).toBe(closeOf("알림 1"));
    expect(screen.queryByText("알림 2")).toBeNull();
    expect(screen.getByText("알림 4")).toBeTruthy();
  });

  it("포인터가 올라간 토스트도 건너뛰고, max=1이어도 새 토스트는 보인다", async () => {
    const user = userEvent.setup();
    render(
      <Toast.Provider max={1}>
        <Spammer />
      </Toast.Provider>,
    );
    const trigger = screen.getByRole("button", { name: "띄우기" });
    await user.click(trigger);
    await user.hover(screen.getByText("알림 1"));
    act(() => trigger.click());
    expect(screen.getByText("알림 1")).toBeTruthy();
    expect(screen.getByText("알림 2")).toBeTruthy();

    await user.unhover(screen.getByText("알림 1"));
    act(() => trigger.click());
    expect(screen.queryByText("알림 1")).toBeNull();
    expect(screen.queryByText("알림 2")).toBeNull();
    expect(screen.getByText("알림 3")).toBeTruthy();
  });

  /** jsdom의 :focus-visible은 버튼에서 언제나 false다 — 키보드로 쓰는 중인 것처럼 답하게 한다. */
  const pretendKeyboard = () => {
    const matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, "matches").mockImplementation(function (this: Element, selector: string) {
      return selector === ":focus-visible" ? this === document.activeElement : matches.call(this, selector);
    });
  };
  afterEach(() => vi.restoreAllMocks());

  it("키보드로 닫으면 들어오기 전 요소로 포커스가 돌아가고, 창을 바꿨다 와도 같다", async () => {
    const user = userEvent.setup();
    pretendKeyboard();
    renderWithProvider(<Spammer />);
    const trigger = screen.getByRole("button", { name: "띄우기" });
    await user.click(trigger);
    await user.tab();
    expect(document.activeElement).toBe(closeOf("알림 1"));
    // user-event에는 창 전환이 없다. 브라우저는 activeElement를 그대로 둔 채 focusout만 보낸다.
    act(() => void closeOf("알림 1").dispatchEvent(new FocusEvent("focusout", { bubbles: true })));

    await user.keyboard("{Enter}");
    expect(screen.queryByText("알림 1")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("포커스가 토스트를 떠난 뒤에는 예전 요소로 되돌리지 않는다", async () => {
    const user = userEvent.setup();
    pretendKeyboard();
    renderWithProvider(<Spammer />);
    await user.click(screen.getByRole("button", { name: "띄우기" }));
    await user.tab();
    await user.click(document.body);
    act(() => closeOf("알림 1").focus());
    await user.keyboard("{Enter}");
    expect(screen.queryByText("알림 1")).toBeNull();
    expect(document.activeElement).toBe(document.body);
  });

  it.each([
    ["마우스", false],
    ["키보드", true],
  ])("action이 바꾼 탭을 닫힘 포커스가 되돌리지 않는다 — %s", async (_, keyboard) => {
    const user = userEvent.setup();
    if (keyboard) pretendKeyboard();
    function Mailbox() {
      const toast = useToast();
      const [tab, setTab] = React.useState("inbox");
      return (
        <Tabs.Root value={tab} onValueChange={setTab}>
          <Tabs.List aria-label="편지함">
            <Tabs.Trigger
              value="inbox"
              onClick={() => toast({ title: "옮겼다", action: { label: "보기", onClick: () => setTab("archive") } })}
            >
              받은함
            </Tabs.Trigger>
            <Tabs.Trigger value="archive">보관함</Tabs.Trigger>
          </Tabs.List>
        </Tabs.Root>
      );
    }
    renderWithProvider(<Mailbox />);
    await user.click(screen.getByRole("tab", { name: "받은함" }));
    if (keyboard) {
      await user.tab();
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "보기" }));
      await user.keyboard("{Enter}");
    } else {
      await user.click(screen.getByRole("button", { name: "보기" }));
    }
    const archive = screen.getByRole("tab", { name: "보관함" });
    expect(archive.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(keyboard ? archive : document.body);
  });
});

describe("Toast 아이콘", () => {
  const iconOf = (toast: Element) => toast.querySelector(".dds-toast__icon");

  it("상태 intent에만 기본으로 보이고 낭독 문구에 들어가지 않는다", () => {
    for (const intent of ["critical", "positive", "warning", "informative", "brand", "neutral"] as const) {
      const { container, unmount } = render(<Toast.View intent={intent} title="제목" />);
      const icon = iconOf(container);
      const isStatus = intent !== "brand" && intent !== "neutral";
      expect(icon?.querySelector("svg") != null, intent).toBe(isStatus);
      if (isStatus) expect(icon!.getAttribute("aria-hidden")).toBe("true");
      expect(container.textContent).toBe("제목");
      unmount();
    }
  });

  it("null이면 없고 다른 노드를 주면 그것을 보인다 — View와 옵션 양쪽", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <>
        <Toast.View live={false} intent="critical" icon={null} title="a" />
        <Toast.View live={false} icon={<i data-testid="mine" />} title="b" />
      </>,
    );
    const [none, custom] = Array.from(container.querySelectorAll(".dds-toast"));
    expect(iconOf(none!)).toBeNull();
    expect(iconOf(custom!)?.contains(screen.getByTestId("mine"))).toBe(true);

    renderWithProvider(
      <>
        <Trigger options={{ intent: "positive", title: "기본" }} label="기본 띄우기" />
        <Trigger options={{ intent: "positive", icon: null, title: "없음" }} label="없음 띄우기" />
        <Trigger options={{ icon: <i data-testid="option" />, title: "직접" }} label="직접 띄우기" />
      </>,
    );
    for (const name of ["기본", "없음", "직접"]) await user.click(screen.getByRole("button", { name: `${name} 띄우기` }));
    const byTitle = (title: string) => screen.getByText(title).closest(".dds-toast")!;
    expect(iconOf(byTitle("기본"))?.querySelector("svg")).toBeTruthy();
    expect(iconOf(byTitle("없음"))).toBeNull();
    expect(iconOf(byTitle("직접"))?.contains(screen.getByTestId("option"))).toBe(true);
  });
});

describe("Toast.View", () => {
  it("Provider 없이 그려지고 intent별 role을 단다", () => {
    render(
      <>
        <Toast.View title="저장했다" description="변경분" />
        <Toast.View intent="critical" title="실패" />
      </>,
    );

    expect(screen.getByRole("status").textContent).toContain("저장했다");
    expect(screen.getByRole("alert").textContent).toContain("실패");
    expect(screen.getByRole("status").closest(".dds-toast")!.classList.contains("dds-toast--intent_neutral")).toBe(true);
  });

  it("소비자가 준 role은 바깥 요소에 남고 live region을 대신한다", () => {
    render(<Toast.View role="group" aria-label="예시" intent="critical" title="실패" />);
    expect(screen.getByRole("group", { name: "예시" }).classList.contains("dds-toast")).toBe(true);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("onClose가 있을 때만 닫기 버튼을 그리고 클릭하면 호출한다", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const { rerender } = render(<Toast.View title="a" />);
    expect(screen.queryByRole("button")).toBeNull();

    rerender(<Toast.View title="a" onClose={onClose} closeLabel="close" />);
    await user.click(screen.getByRole("button", { name: "close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("live={false}면 role이 없고 action 슬롯을 그린다", () => {
    render(<Toast.View live={false} title="a" action={<a href="/undo">되돌리기</a>} />);

    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("link", { name: "되돌리기" }).parentElement?.className).toBe(
      "dds-toast__action",
    );
  });
});

describe("Toast action", () => {
  it("action 버튼을 누르면 onClick이 한 번 불리고 그 토스트가 닫힌다", async () => {
    const user = userEvent.setup();
    const undo = vi.fn();
    renderWithProvider(
      <Trigger options={{ title: "보관함으로 옮겼습니다", action: { label: "되돌리기", onClick: undo } }} />,
    );
    await user.click(screen.getByRole("button", { name: "띄우기" }));
    await user.click(screen.getByRole("button", { name: "되돌리기" }));

    expect(undo).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("보관함으로 옮겼습니다")).toBeNull();
  });

  it("퇴장하는 동안 다시 눌러도 onClick은 한 번만 불린다", async () => {
    const user = userEvent.setup();
    const undo = vi.fn();
    renderWithProvider(<Trigger options={{ title: "옮겼다", action: { label: "되돌리기", onClick: undo } }} />);
    await user.click(screen.getByRole("button", { name: "띄우기" }));
    // jsdom에는 토스트 CSS가 없어 퇴장이 0ms다 — 실제처럼 잠시 남게 한다.
    screen.getByRole("status").closest<HTMLElement>(".dds-toast")!.style.animationDuration = "150ms";
    await user.dblClick(screen.getByRole("button", { name: "되돌리기" }));

    expect(undo).toHaveBeenCalledTimes(1);
  });

  it("onClick이 예외를 던져 토스트가 남으면 다시 누를 수 있다", async () => {
    const user = userEvent.setup();
    const swallow = (event: ErrorEvent) => event.preventDefault();
    window.addEventListener("error", swallow);
    const undo = vi.fn().mockImplementationOnce(() => {
      throw new Error("끊김");
    });
    renderWithProvider(<Trigger options={{ title: "옮겼다", action: { label: "되돌리기", onClick: undo } }} />);
    await user.click(screen.getByRole("button", { name: "띄우기" }));
    await user.click(screen.getByRole("button", { name: "되돌리기" }));
    expect(screen.getByText("옮겼다")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "되돌리기" }));
    window.removeEventListener("error", swallow);
    expect(undo).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("옮겼다")).toBeNull();
  });

  it("펼쳐 둔 채 Provider가 사라지면 접는 타이머를 남기지 않는다", async () => {
    const user = userEvent.setup();
    const { unmount } = renderWithProvider(<Trigger options={{ title: "저장했다" }} />);
    await user.click(screen.getByRole("button", { name: "띄우기" }));
    await user.hover(screen.getByText("저장했다"));
    const timers = vi.spyOn(globalThis, "setTimeout");
    unmount();
    expect(timers.mock.calls.filter(([, delay]) => delay === 100)).toEqual([]);
    timers.mockRestore();
  });

  it("action이 없으면 행동 버튼을 그리지 않는다", async () => {
    const user = userEvent.setup();
    renderWithProvider(<Trigger options={{ title: "저장했다" }} />);
    await user.click(screen.getByRole("button", { name: "띄우기" }));
    expect(screen.getAllByRole("button").map((b) => b.textContent)).not.toContain("되돌리기");
    expect(document.querySelector(".dds-toast__action")).toBeNull();
  });
});

describe("Toast placement", () => {
  const root = document.documentElement;
  const viewport = () => document.querySelector(".dds-toast__viewport")!;
  afterEach(() => root.removeAttribute("data-dds-density"));

  it("auto는 모바일 밀도에서만 위에 뜨고, 밀도를 따라 바뀐다", async () => {
    render(<Toast.Provider placement="auto">{null}</Toast.Provider>);
    expect(viewport().hasAttribute("data-top")).toBe(false);
    await act(async () => {
      root.dataset.ddsDensity = "mobile";
    });
    expect(viewport().hasAttribute("data-top")).toBe(true);
  });

  it("기본은 모바일 밀도에서도 아래고, top은 늘 위다", () => {
    root.dataset.ddsDensity = "mobile";
    const { unmount } = render(<Toast.Provider>{null}</Toast.Provider>);
    expect(viewport().hasAttribute("data-top")).toBe(false);
    unmount();
    root.removeAttribute("data-dds-density");
    render(<Toast.Provider placement="top">{null}</Toast.Provider>);
    expect(viewport().hasAttribute("data-top")).toBe(true);
  });
});
