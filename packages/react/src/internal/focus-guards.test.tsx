import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Dialog } from "../dialog/Dialog";
import { Popover } from "../popover/Popover";
import { Toast, useToast } from "../toast/Toast";

/** jsdom은 inert를 모르고 user-event의 Tab도 그것을 건너뛰지 않는다. 실제 Tab은 Playwright가 본다. 여기는 칸이 하는 일만 본다. */
const guards = () => Array.from(document.querySelectorAll<HTMLElement>("[data-dds-focus-guard]"));
const focusFrom = (from: HTMLElement | null, guard: HTMLElement) =>
  act(() => {
    if (from) from.focus();
    else (document.activeElement as HTMLElement | null)?.blur();
    guard.focus();
  });

function Panel({ children }: { children?: React.ReactNode }) {
  return (
    <Dialog.Root defaultOpen>
      <Dialog.Content aria-label="창">{children}</Dialog.Content>
    </Dialog.Root>
  );
}

describe("모달의 초점 칸", () => {
  it("모달이 있을 때만 body 양 끝에 있고, 끝에 닿은 초점을 반대쪽으로 돌린다", async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">뒤 화면</button>
        <Panel>
          <button type="button">첫째</button>
          <button type="button">막힌 것</button>
          <Dialog.Close>닫기</Dialog.Close>
        </Panel>
      </>,
    );
    const [start, end] = guards();
    expect(document.body.firstChild).toBe(start);
    expect(document.body.lastChild).toBe(end);
    expect(start!.hasAttribute("inert")).toBe(false);

    const first = screen.getByRole("button", { name: "첫째" });
    const last = screen.getByRole("button", { name: "닫기" });
    focusFrom(last, end!);
    expect(document.activeElement).toBe(first);
    focusFrom(first, start!);
    expect(document.activeElement).toBe(last);
    focusFrom(null, start!);
    expect(document.activeElement).toBe(first);

    await user.click(last);
    await waitFor(() => expect(guards()).toHaveLength(0));
  });

  it("라디오 묶음은 고른 것으로 간다. 갈 곳이 없으면 있던 자리에 남는다", () => {
    const { unmount } = render(
      <Panel>
        <input type="radio" name="size" aria-label="작게" />
        <input type="radio" name="size" aria-label="크게" defaultChecked />
      </Panel>,
    );
    focusFrom(screen.getByRole("dialog"), guards()[1]!);
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "크게" }));
    unmount();

    render(<Panel>글만 있는 창</Panel>);
    const dialog = screen.getByRole("dialog");
    focusFrom(dialog, guards()[1]!);
    expect(document.activeElement).toBe(dialog);
  });

  it("비모달 Popover의 칸은 안에서 돌리지 않는다. 닫고 트리거로 내보낸다", async () => {
    const onOpenChange = vi.fn();
    render(
      <Popover.Root defaultOpen onOpenChange={onOpenChange}>
        <Popover.Trigger>열기</Popover.Trigger>
        <Popover.Content aria-label="메모">
          <input aria-label="이름" />
          <button type="button">저장</button>
        </Popover.Content>
      </Popover.Root>,
    );
    const input = screen.getByRole("textbox", { name: "이름" });
    // 밖에서 들어온 초점은 가까운 끝으로 보낸다.
    focusFrom(null, guards()[0]!);
    expect(document.activeElement).toBe(input);
    focusFrom(null, guards()[1]!);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "저장" }));
    expect(onOpenChange).not.toHaveBeenCalled();
    // Safari의 기본 설정은 Tab에서 "저장"을 건너뛰어 입력 칸에서 바로 끝 칸에 닿는다.
    focusFrom(input, guards()[1]!);
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "열기" }));
    expect(guards()).toHaveLength(0);
  });

  it("모달 위의 알림에 닿는다", async () => {
    const user = userEvent.setup();
    function Notify() {
      const toast = useToast();
      return (
        <button type="button" onClick={() => toast({ title: "지웠습니다" })}>
          지우기
        </button>
      );
    }
    render(
      <Toast.Provider closeLabel="알림 닫기">
        <Panel>
          <Notify />
        </Panel>
      </Toast.Provider>,
    );
    await user.click(screen.getByRole("button", { name: "지우기" }));
    const [start, end] = guards();
    const all = [screen.getByRole("button", { name: "지우기" }), screen.getByRole("button", { name: "알림 닫기" })];
    all.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    focusFrom(all[1]!, end!);
    expect(document.activeElement).toBe(all[0]);
    focusFrom(all[0]!, start!);
    expect(document.activeElement).toBe(all[1]);
  });
});
