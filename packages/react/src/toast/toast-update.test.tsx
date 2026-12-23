import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Toast, useToast, type ToastHandle, type ToastOptions } from "./Toast";

let toast: (options: ToastOptions) => ToastHandle;
function Capture() {
  toast = useToast();
  return null;
}

/** StrictMode라 updater가 두 번 불려도 한 장인지를 모든 시험이 함께 본다. */
function setup(max?: number) {
  return render(
    <React.StrictMode>
      <Toast.Provider max={max}>
        <Capture />
        <button type="button">바깥</button>
      </Toast.Provider>
    </React.StrictMode>,
  );
}

function show(options: ToastOptions): ToastHandle {
  let handle!: ToastHandle;
  act(() => {
    handle = toast(options);
  });
  return handle;
}
const update = (handle: ToastHandle, options: ToastOptions) => act(() => handle.update(options));
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const toasts = () => Array.from(document.querySelectorAll<HTMLElement>(".dds-toast"));
const texts = () => toasts().map((node) => node.textContent);

const LOADING: ToastOptions = {
  loading: true,
  title: "올리는 중",
  description: "3개",
  action: { label: "취소", onClick: () => {} },
};

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  vi.useRealTimers();
});

function setupUser() {
  return userEvent.setup({ delay: null, advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
}

describe("Toast 갱신", () => {
  it("같은 토스트의 내용을 통째로 바꾸고 앞 옵션을 남기지 않는다", () => {
    setup();
    const handle = show({ ...LOADING, icon: <i data-testid="mine" /> });
    const [node] = toasts();
    expect(node!.querySelector(".dds-spinner")?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.queryByTestId("mine")).toBeNull();

    update(handle, { intent: "positive", title: "올렸다" });
    expect(toasts()).toEqual([node]);
    expect(texts()).toEqual(["올렸다"]);
    expect(node!.classList.contains("dds-toast--intent_positive")).toBe(true);
    expect(node!.querySelector(".dds-spinner")).toBeNull();
    expect(node!.querySelector(".dds-toast__icon svg")).toBeTruthy();
  });

  it("loading은 스스로 닫히지 않고, 갱신하면 그때부터 5초를 센다", () => {
    setup();
    const handle = show(LOADING);
    advance(20000);
    expect(toasts()).toHaveLength(1);

    update(handle, { title: "올렸다" });
    advance(4000);
    expect(texts()).toEqual(["올렸다"]);
    advance(1500);
    expect(toasts()).toHaveLength(0);
  });

  it("4초 지난 토스트도 갱신하면 처음부터 다시 세고, 다른 토스트의 변화에는 다시 세지 않는다", () => {
    setup();
    const a = show({ title: "가" });
    show({ title: "나" });
    advance(4000);
    update(a, { title: "가 갱신" });
    show({ title: "다" });
    advance(1500);
    expect(texts()).toEqual(["가 갱신", "다"]);
    advance(4000);
    expect(toasts()).toHaveLength(0);
  });

  it("포인터를 올린 채 갱신하면 벗어난 뒤부터 센다", async () => {
    const user = setupUser();
    setup();
    const handle = show(LOADING);
    await user.hover(screen.getByText("올리는 중"));
    update(handle, { title: "올렸다" });
    advance(20000);
    expect(texts()).toEqual(["올렸다"]);
    await user.unhover(screen.getByText("올렸다"));
    advance(5500);
    expect(toasts()).toHaveLength(0);
  });

  it("close는 토스트를 닫고, 두 번 불러도 Provider가 사라진 뒤 불러도 오류가 없다", () => {
    const { unmount } = setup();
    const handle = show(LOADING);
    act(() => handle.close());
    expect(toasts()).toHaveLength(0);
    act(() => handle.close());

    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const other = show(LOADING);
    unmount();
    act(() => {
      other.update({ title: "늦은 결과" });
      other.close();
    });
    expect(toasts()).toHaveLength(0);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});

describe("Toast 닫힌 뒤의 갱신", () => {
  /** 닫는 길과 그때 남아 있는 요소 수. jsdom에는 토스트 CSS가 없어 퇴장 길이를 직접 준다. */
  it.each<[string, (user: ReturnType<typeof setupUser>, handle: ToastHandle) => Promise<unknown>]>([
    ["X로 닫아 사라진 뒤", (user) => user.click(screen.getByRole("button", { name: "닫기" }))],
    [
      "X로 닫아 퇴장하는 동안",
      (user) => {
        toasts()[0]!.style.animationDuration = "150ms";
        return user.click(screen.getByRole("button", { name: "닫기" }));
      },
    ],
    ["action으로 닫은 뒤", (user) => user.click(screen.getByRole("button", { name: "취소" }))],
    ["close()로 닫은 뒤", async (_, handle) => act(() => handle.close())],
    [
      "max로 밀려난 뒤",
      async () => {
        const other = show({ title: "밀어낸 것" });
        act(() => other.close());
      },
    ],
  ])("%s: 중간 경과는 무시하고 결과는 새 토스트로 한 장 띄운다", async (_, dismiss) => {
    const user = setupUser();
    setup(1);
    const handle = show(LOADING);
    await dismiss(user, handle);
    const open = () => document.querySelectorAll('.dds-toast[data-state="open"]');
    expect(open()).toHaveLength(0);

    update(handle, { loading: true, title: "절반" });
    expect(open()).toHaveLength(0);
    expect(screen.queryByText("절반")).toBeNull();

    update(handle, { intent: "critical", title: "실패" });
    expect(open()).toHaveLength(1);
    const revived = open()[0]!;
    expect(revived.textContent).toBe("실패");

    // 이제 손잡이는 새 토스트를 가리킨다.
    update(handle, { title: "다시" });
    expect(Array.from(open())).toEqual([revived]);
    expect(revived.textContent).toBe("다시");
    advance(5500);
    expect(toasts()).toHaveLength(0);

    update(handle, { title: "또" });
    act(() => handle.close());
    expect(toasts()).toHaveLength(0);
  });
});

describe("Toast 갱신 낭독과 포커스", () => {
  it("완료는 같은 status를 쓰고, critical은 바깥 요소를 둔 채 새 alert를 만든다", () => {
    setup();
    const handle = show(LOADING);
    const [node] = toasts();
    const status = screen.getByRole("status");
    expect(status.querySelector(".dds-toast__close")).toBeNull();

    update(handle, { intent: "positive", title: "올렸다" });
    expect(screen.getByRole("status")).toBe(status);

    update(handle, { intent: "critical", title: "실패" });
    expect(screen.getByRole("alert")).not.toBe(status);
    expect(screen.getByRole("alert").textContent).toBe("실패");
    expect(screen.queryByRole("status")).toBeNull();
    expect(toasts()).toEqual([node]);
    expect(document.querySelector("[aria-live], [aria-busy]")).toBeNull();
  });

  it.each<[string, ToastOptions]>([
    ["action이 사라질 때", { title: "끝" }],
    ["critical로 글 영역이 새로 만들어질 때", { intent: "critical", title: "끝", action: { label: "취소", onClick: () => {} } }],
  ])("%s 포커스를 닫기 버튼으로 옮기고, 포커스가 빠지면 닫힌다", async (_, next) => {
    const user = setupUser();
    setup();
    const handle = show(LOADING);
    act(() => screen.getByRole("button", { name: "취소" }).focus());
    update(handle, next);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "닫기" }));
    advance(20000);
    expect(toasts()).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "바깥" }));
    advance(5500);
    expect(toasts()).toHaveLength(0);
  });

  it("창을 바꾼 사이 action이 사라져도 돌아올 때까지 남고, 포커스는 닫기 버튼에 있다", async () => {
    const user = setupUser();
    setup();
    const handle = show(LOADING);
    const cancel = screen.getByRole("button", { name: "취소" });
    act(() => cancel.focus());
    // user-event에는 창 전환이 없다. 브라우저는 activeElement를 그대로 둔 채 focusout만 보낸다.
    act(() => void cancel.dispatchEvent(new FocusEvent("focusout", { bubbles: true })));
    update(handle, { title: "끝" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "닫기" }));
    advance(20000);
    expect(texts()).toEqual(["끝"]);
    await user.click(screen.getByRole("button", { name: "바깥" }));
    advance(5500);
    expect(toasts()).toHaveLength(0);
  });

  it.each(["autoFocus", "effect"])("갱신과 함께 앱이 %s로 옮긴 포커스는 빼앗지 않고, 토스트는 닫힌다", (how) => {
    let next!: () => void;
    function Step() {
      const [step, setStep] = React.useState(1);
      const ref = React.useRef<HTMLInputElement>(null);
      next = () => setStep(2);
      React.useEffect(() => {
        if (step === 2 && how === "effect") ref.current?.focus();
      }, [step]);
      return step === 2 ? <input ref={ref} autoFocus={how === "autoFocus"} /> : null;
    }
    render(
      <Toast.Provider>
        <Capture />
        <Step />
      </Toast.Provider>,
    );
    const handle = show(LOADING);
    act(() => screen.getByRole("button", { name: "취소" }).focus());
    act(() => {
      handle.update({ title: "끝" });
      next();
    });
    expect(document.activeElement).toBe(screen.getByRole("textbox"));
    advance(5500);
    expect(toasts()).toHaveLength(0);
  });

  it("닫기 버튼·남는 action·토스트 밖에 있던 포커스는 그대로 둔다", () => {
    setup();
    const handle = show(LOADING);
    for (const name of ["닫기", "취소", "바깥"]) {
      const target = screen.getByRole("button", { name });
      act(() => target.focus());
      update(handle, { ...LOADING, title: `${name} 갱신` });
      expect(document.activeElement).toBe(target);
    }
    update(handle, { intent: "critical", title: "끝" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "바깥" }));
  });
});
