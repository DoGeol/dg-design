import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DropdownMenu } from "../dropdown-menu/DropdownMenu";
import { Field } from "../field/Field";
import { TextField } from "../text-field/TextField";
import { Tooltip } from "./Tooltip";
import { Dialog } from "../dialog/Dialog";

function Basic(props: Partial<React.ComponentProps<typeof Tooltip.Root>> = {}) {
  return (
    <Tooltip.Root {...props}>
      <Tooltip.Trigger>버튼</Tooltip.Trigger>
      <Tooltip.Content>도움말</Tooltip.Content>
    </Tooltip.Root>
  );
}

const trigger = (name = "버튼") => screen.getByRole("button", { name });
const tooltip = () => screen.queryByRole("tooltip");

/** vi.advanceTimersByTime은 act로 감싸지 않으면 상태 갱신이 경고 없이 유실된다. */
const advance = (ms: number) => {
  React.act(() => {
    vi.advanceTimersByTime(ms);
  });
};

afterEach(() => {
  vi.useRealTimers();
});

describe("Tooltip 지연", () => {
  it("hover 진입 후 openDelay 경과 전에는 열리지 않고, 경과하면 열린다", () => {
    vi.useFakeTimers();
    render(<Basic openDelay={700} />);

    fireEvent.mouseEnter(trigger());
    advance(699);
    expect(tooltip()).toBeNull();

    advance(1);
    expect(tooltip()).toBeTruthy();
  });

  it("hover 이탈 후 closeDelay가 경과해야 닫힌다", () => {
    vi.useFakeTimers();
    render(<Basic openDelay={0} closeDelay={150} />);

    fireEvent.mouseEnter(trigger());
    expect(tooltip()).toBeTruthy();

    fireEvent.mouseLeave(trigger());
    advance(149);
    expect(tooltip()).toBeTruthy();

    advance(1);
    expect(tooltip()).toBeNull();
  });

  it("Provider 그룹: 하나가 열려 있으면 인접 트리거는 지연 없이 연다", () => {
    vi.useFakeTimers();
    render(
      <Tooltip.Provider>
        <Tooltip.Root openDelay={700}>
          <Tooltip.Trigger>하나</Tooltip.Trigger>
          <Tooltip.Content>첫 도움말</Tooltip.Content>
        </Tooltip.Root>
        <Tooltip.Root openDelay={700}>
          <Tooltip.Trigger>둘</Tooltip.Trigger>
          <Tooltip.Content>둘째 도움말</Tooltip.Content>
        </Tooltip.Root>
      </Tooltip.Provider>,
    );

    fireEvent.mouseEnter(trigger("하나"));
    advance(700);
    expect(screen.getByText("첫 도움말")).toBeTruthy();

    fireEvent.mouseLeave(trigger("하나"));
    fireEvent.mouseEnter(trigger("둘"));
    // openDelay·closeDelay 어느 쪽도 advance하지 않았는데 즉시 열려야 그룹 스킵이 맞다.
    expect(screen.getByText("둘째 도움말")).toBeTruthy();
  });

  it("떠난 툴팁의 closeDelay가 끝나도, 다른 툴팁이 열려 있으면 스킵이 유지된다", () => {
    // 떠나는 쪽의 onClose가 그룹 상태를 안 보고 유예를 시작하면 열린 채로 스킵이 풀려
    // 다음 트리거가 openDelay를 전부 다시 기다리게 된다.
    vi.useFakeTimers();
    render(
      <Tooltip.Provider skipDelayDuration={300}>
        {["하나", "둘", "셋"].map((name) => (
          <Tooltip.Root key={name} openDelay={700} closeDelay={150}>
            <Tooltip.Trigger>{name}</Tooltip.Trigger>
            <Tooltip.Content>{`${name} 도움말`}</Tooltip.Content>
          </Tooltip.Root>
        ))}
      </Tooltip.Provider>,
    );

    fireEvent.mouseEnter(trigger("하나"));
    advance(700);
    fireEvent.mouseLeave(trigger("하나"));
    fireEvent.mouseEnter(trigger("둘"));
    expect(screen.getByText("둘 도움말")).toBeTruthy();

    // "하나"의 closeDelay(150)와 유예(300)가 전부 지나도 "둘"은 아직 열려 있다.
    advance(500);
    expect(screen.getByText("둘 도움말")).toBeTruthy();

    fireEvent.mouseLeave(trigger("둘"));
    fireEvent.mouseEnter(trigger("셋"));
    expect(screen.getByText("셋 도움말")).toBeTruthy();
  });

  it("그룹 안에서 옮기면 앞의 툴팁이 바로 비켜 주고 새 툴팁은 움직이지 않는다", () => {
    vi.useFakeTimers();
    render(
      <Tooltip.Provider>
        {["하나", "둘"].map((name) => (
          <Tooltip.Root key={name}>
            <Tooltip.Trigger>{name}</Tooltip.Trigger>
            <Tooltip.Content>{`${name} 도움말`}</Tooltip.Content>
          </Tooltip.Root>
        ))}
      </Tooltip.Provider>,
    );
    const content = (name: string) => screen.queryByText(`${name} 도움말`);

    fireEvent.mouseEnter(trigger("하나"));
    advance(700);
    expect(content("하나")!.hasAttribute("data-instant")).toBe(false);

    fireEvent.mouseLeave(trigger("하나"));
    fireEvent.mouseEnter(trigger("둘"));
    // closeDelay를 기다리지 않는다.
    expect(content("하나")).toBeNull();
    expect(content("둘")!.hasAttribute("data-instant")).toBe(true);

    // 그룹을 떠날 때는 여느 툴팁처럼 옅어진다.
    fireEvent.mouseLeave(trigger("둘"));
    advance(149);
    expect(content("둘")).toBeTruthy();
    // 유예는 닫힘이 커밋된 뒤부터 센다.
    advance(1);
    advance(300);
    fireEvent.mouseEnter(trigger("하나"));
    advance(700);
    expect(content("하나")!.hasAttribute("data-instant")).toBe(false);
  });

  it("포커스로 읽고 있는 툴팁은 이웃이 열려도 남는다", () => {
    vi.useFakeTimers();
    render(
      <Tooltip.Provider>
        {["하나", "둘"].map((name) => (
          <Tooltip.Root key={name}>
            <Tooltip.Trigger>{name}</Tooltip.Trigger>
            <Tooltip.Content>{`${name} 도움말`}</Tooltip.Content>
          </Tooltip.Root>
        ))}
      </Tooltip.Provider>,
    );
    act(() => trigger("하나").focus());
    advance(700);
    fireEvent.mouseEnter(trigger("둘"));
    expect(screen.queryByText("하나 도움말")).toBeTruthy();
    expect(screen.queryByText("둘 도움말")).toBeTruthy();
  });

  it("열리기 전에 이탈하면 그룹 스킵이 깨지지 않는다", () => {
    // openDelay 중 이탈은 열린 적이 없으므로 그룹의 열림 수를 깎으면 안 된다.
    vi.useFakeTimers();
    render(
      <Tooltip.Provider skipDelayDuration={300}>
        {["하나", "둘", "셋"].map((name) => (
          <Tooltip.Root key={name} openDelay={700} closeDelay={150}>
            <Tooltip.Trigger>{name}</Tooltip.Trigger>
            <Tooltip.Content>{`${name} 도움말`}</Tooltip.Content>
          </Tooltip.Root>
        ))}
      </Tooltip.Provider>,
    );

    fireEvent.mouseEnter(trigger("하나"));
    advance(700);
    expect(screen.getByText("하나 도움말")).toBeTruthy();

    // "둘"에 잠깐 들렀다 openDelay 전에 나온다 — 열린 적 없다.
    fireEvent.mouseEnter(trigger("둘"));
    fireEvent.mouseLeave(trigger("둘"));
    advance(500);

    fireEvent.mouseEnter(trigger("셋"));
    expect(screen.getByText("셋 도움말")).toBeTruthy();
  });

  it("열린 채 unmount돼도 그룹 스킵이 풀린다", async () => {
    // 닫힘 알림을 타이머 경로에서만 보내면 열림 수가 남아 이후 모든 툴팁이 지연 없이 열린다.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    function App({ showA }: { showA: boolean }) {
      return (
        <Tooltip.Provider skipDelayDuration={300}>
          {showA && (
            <Tooltip.Root openDelay={700}>
              <Tooltip.Trigger>하나</Tooltip.Trigger>
              <Tooltip.Content>하나 도움말</Tooltip.Content>
            </Tooltip.Root>
          )}
          <Tooltip.Root openDelay={700}>
            <Tooltip.Trigger>둘</Tooltip.Trigger>
            <Tooltip.Content>둘 도움말</Tooltip.Content>
          </Tooltip.Root>
        </Tooltip.Provider>
      );
    }
    const { rerender } = render(<App showA />);

    await user.hover(trigger("하나"));
    advance(700);
    expect(screen.getByText("하나 도움말")).toBeTruthy();

    rerender(<App showA={false} />);
    advance(300);
    await user.hover(trigger("둘"));
    expect(screen.queryByText("둘 도움말")).toBeNull();
  });

  it("controlled 부모가 직접 닫아도 그룹 스킵이 풀린다", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    function Controlled({ forceClose }: { forceClose: boolean }) {
      const [open, setOpen] = React.useState(false);
      React.useEffect(() => {
        if (forceClose) setOpen(false);
      }, [forceClose]);
      return (
        <Tooltip.Root open={open} onOpenChange={setOpen} openDelay={700} closeDelay={150}>
          <Tooltip.Trigger>하나</Tooltip.Trigger>
          <Tooltip.Content>하나 도움말</Tooltip.Content>
        </Tooltip.Root>
      );
    }
    function App({ forceClose }: { forceClose: boolean }) {
      return (
        <Tooltip.Provider skipDelayDuration={300}>
          <Controlled forceClose={forceClose} />
          <Tooltip.Root openDelay={700}>
            <Tooltip.Trigger>둘</Tooltip.Trigger>
            <Tooltip.Content>둘 도움말</Tooltip.Content>
          </Tooltip.Root>
        </Tooltip.Provider>
      );
    }
    const { rerender } = render(<App forceClose={false} />);

    await user.hover(trigger("하나"));
    advance(700);
    expect(screen.getByText("하나 도움말")).toBeTruthy();

    // 포인터는 아직 "하나" 위 — 이탈 타이머 없이 부모가 닫는다.
    rerender(<App forceClose />);
    advance(300);
    await user.hover(trigger("둘"));
    expect(screen.queryByText("둘 도움말")).toBeNull();
  });

  it("Provider 없이는 그룹 스킵이 없다 — 인접 트리거도 openDelay를 전부 기다린다", () => {
    vi.useFakeTimers();
    render(
      <>
        <Tooltip.Root openDelay={700}>
          <Tooltip.Trigger>하나</Tooltip.Trigger>
          <Tooltip.Content>첫 도움말</Tooltip.Content>
        </Tooltip.Root>
        <Tooltip.Root openDelay={700}>
          <Tooltip.Trigger>둘</Tooltip.Trigger>
          <Tooltip.Content>둘째 도움말</Tooltip.Content>
        </Tooltip.Root>
      </>,
    );

    fireEvent.mouseEnter(trigger("하나"));
    advance(700);
    expect(screen.getByText("첫 도움말")).toBeTruthy();

    fireEvent.mouseLeave(trigger("하나"));
    fireEvent.mouseEnter(trigger("둘"));
    expect(screen.queryByText("둘째 도움말")).toBeNull();

    advance(700);
    expect(screen.getByText("둘째 도움말")).toBeTruthy();
  });

  it("unmount 시 대기 중인 타이머를 정리한다(act 경고 없음)", () => {
    vi.useFakeTimers();
    const onError = vi.spyOn(console, "error").mockImplementation(() => {});
    const { unmount } = render(<Basic openDelay={700} />);

    fireEvent.mouseEnter(trigger());
    unmount();
    advance(700);

    expect(onError).not.toHaveBeenCalled();
    onError.mockRestore();
  });
});

describe("Tooltip 트리거", () => {
  it("focus로 열리고(탭 포커스 포함) blur로 즉시 닫힌다", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Basic openDelay={700} />);

    await user.tab();
    expect(document.activeElement).toBe(trigger());
    advance(700);
    expect(tooltip()).toBeTruthy();

    await user.tab();
    expect(tooltip()).toBeNull();
  });

  it("aria-describedby는 열려 있을 때만 연결된다", () => {
    vi.useFakeTimers();
    render(<Basic openDelay={0} />);
    expect(trigger().getAttribute("aria-describedby")).toBeNull();

    fireEvent.mouseEnter(trigger());
    const describedBy = trigger().getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(describedBy as string)).toBe(tooltip());
  });

  it("ESC로 즉시 닫힌다", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Basic openDelay={0} />);

    fireEvent.mouseEnter(trigger());
    expect(tooltip()).toBeTruthy();

    await user.keyboard("{Escape}");
    expect(tooltip()).toBeNull();
  });
});

describe("Tooltip 콘텐츠 hover", () => {
  it("포인터가 툴팁 위에 있는 동안 유지되고, 벗어나면 closeDelay 뒤 닫힌다", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Basic openDelay={0} closeDelay={150} />);

    await user.hover(trigger());
    await user.hover(tooltip()!);
    advance(1000);
    expect(tooltip()).toBeTruthy();

    await user.unhover(tooltip()!);
    advance(150);
    expect(tooltip()).toBeNull();
  });
});

describe("Tooltip 트리거 비활성", () => {
  function Save({ openDelay = 0 }: { openDelay?: number }) {
    const [pending, setPending] = React.useState(false);
    return (
      <Tooltip.Root openDelay={openDelay}>
        <Tooltip.Trigger asChild>
          <button disabled={pending} onClick={() => setPending(true)}>
            저장
          </button>
        </Tooltip.Trigger>
        <Tooltip.Content>도움말</Tooltip.Content>
      </Tooltip.Root>
    );
  }

  it("열린 동안 트리거가 disabled가 되면 닫힌다", async () => {
    const user = userEvent.setup();
    render(<Save />);
    await user.tab();
    expect(tooltip()).toBeTruthy();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(tooltip()).toBeNull());
  });

  it("열리기 전에 disabled가 되면 뒤늦게 열리지 않는다", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Save openDelay={700} />);
    await user.tab();
    await user.keyboard("{Enter}");
    advance(1500);
    expect(tooltip()).toBeNull();
  });
});

describe("Tooltip 빈 내용", () => {
  it.each([["빈 문자열", ""], ["null", null], ["false", false]])("%s이면 상자도 aria-describedby도 없다", async (_, value) => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <Tooltip.Root openDelay={0} onOpenChange={onOpenChange}>
        <Tooltip.Trigger>버튼</Tooltip.Trigger>
        <Tooltip.Content>{value}</Tooltip.Content>
      </Tooltip.Root>,
    );
    await user.hover(trigger());
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(tooltip()).toBeNull();
    expect(trigger().hasAttribute("aria-describedby")).toBe(false);
  });
});

describe("Tooltip 연결", () => {
  it("Content에 id를 직접 줘도 aria-describedby가 그 요소를 가리킨다", async () => {
    const user = userEvent.setup();
    render(
      <Tooltip.Root openDelay={0}>
        <Tooltip.Trigger>버튼</Tooltip.Trigger>
        <Tooltip.Content id="help">도움말</Tooltip.Content>
      </Tooltip.Root>,
    );
    await user.hover(trigger());
    expect(trigger().getAttribute("aria-describedby")).toBe("help");
  });

  it("감싼 DropdownMenu의 메뉴 이름이 끊기지 않는다", async () => {
    const user = userEvent.setup();
    render(
      <DropdownMenu.Root>
        <Tooltip.Root>
          <Tooltip.Trigger asChild>
            <DropdownMenu.Trigger aria-label="더 보기" />
          </Tooltip.Trigger>
          <Tooltip.Content>더 보기</Tooltip.Content>
        </Tooltip.Root>
        <DropdownMenu.Content>
          <DropdownMenu.Item>복사</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>,
    );
    await user.click(trigger("더 보기"));
    const menu = screen.getByRole("menu");
    expect(menu.getAttribute("aria-labelledby")).toBe(trigger("더 보기").id);
  });

  it("감싼 입력의 Field 라벨과 오류 설명이 남는다", () => {
    render(
      <Field.Root>
        <Field.Label>이름</Field.Label>
        <Tooltip.Root>
          <Tooltip.Trigger asChild>
            <TextField />
          </Tooltip.Trigger>
          <Tooltip.Content>실명</Tooltip.Content>
        </Tooltip.Root>
        <Field.ErrorMessage id="error">필수입니다.</Field.ErrorMessage>
      </Field.Root>,
    );
    expect(screen.getByLabelText("이름").getAttribute("aria-describedby")).toBe("error");
  });
});

describe("Tooltip onOpenChange", () => {
  it("열린 적이 없으면 닫힘을 알리지 않는다", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onOpenChange = vi.fn();
    render(<Basic openDelay={700} onOpenChange={onOpenChange} />);
    await user.hover(trigger());
    await user.unhover(trigger());
    advance(2000);
    await user.tab();
    await user.tab();
    advance(2000);
    expect(onOpenChange).not.toHaveBeenCalled();

    await user.hover(trigger());
    advance(700);
    await user.unhover(trigger());
    advance(150);
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  it("부모가 닫힘을 거절한 뒤에도 다음 닫기를 다시 알린다", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<Basic open onOpenChange={onOpenChange} />);
    await user.keyboard("{Escape}{Escape}");
    expect(onOpenChange.mock.calls).toEqual([[false], [false]]);
  });

  it("열기가 화면에 반영되기 전의 닫기도 버리지 않는다", () => {
    vi.useFakeTimers();
    render(<Basic openDelay={700} />);
    act(() => trigger().focus());
    // 한 act 안에서 타이머의 열기 요청과 blur가 이어져 그 사이에 커밋이 없다.
    act(() => {
      vi.advanceTimersByTime(700);
      trigger().blur();
    });
    expect(tooltip()).toBeNull();
  });
});

describe("Tooltip과 Escape", () => {
  const view = (tooltip: React.ReactNode) => (
    <Dialog.Root defaultOpen>
      <Dialog.Overlay data-testid="overlay" />
      <Dialog.Content>
        <Dialog.Title>주문</Dialog.Title>
        {tooltip}
      </Dialog.Content>
    </Dialog.Root>
  );

  it("창 안의 툴팁은 Escape로 자기만 닫고, 한 번 더 눌러야 창이 닫힌다", async () => {
    const user = userEvent.setup();
    render(
      view(
        <Tooltip.Root openDelay={0}>
          <Tooltip.Trigger>도움</Tooltip.Trigger>
          <Tooltip.Content>설명</Tooltip.Content>
        </Tooltip.Root>,
      ),
    );
    await user.hover(screen.getByText("도움"));
    expect(await screen.findByRole("tooltip")).toBeTruthy();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("tooltip")).toBeNull();
    expect(screen.getByRole("dialog")).toBeTruthy();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("툴팁이 떠 있어도 창 바깥을 한 번 누르면 창이 닫힌다", async () => {
    const user = userEvent.setup();
    render(
      view(
        <Tooltip.Root defaultOpen>
          <Tooltip.Trigger>도움</Tooltip.Trigger>
          <Tooltip.Content>설명</Tooltip.Content>
        </Tooltip.Root>,
      ),
    );
    expect(screen.getByRole("tooltip")).toBeTruthy();
    await user.click(screen.getByTestId("overlay"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("앱이 연 채로 고정한 툴팁은 Escape를 가로채지 않는다", async () => {
    const user = userEvent.setup();
    render(
      view(
        <Tooltip.Root open>
          <Tooltip.Trigger>도움</Tooltip.Trigger>
          <Tooltip.Content>설명</Tooltip.Content>
        </Tooltip.Root>,
      ),
    );
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
