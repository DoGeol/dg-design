/// <reference types="vite/client" />

import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

// 예제는 rootDir 밖이라 정적 import하면 typecheck가 막는다(skill-examples.test.tsx와 같은 방식).
type Guide = React.ComponentType<Record<string, unknown>>;
const { SaveForm, AutoSave } = Object.assign(
  {},
  ...Object.values(
    import.meta.glob<Record<string, Guide>>("../../skill-src/guides/{save-form,auto-save}.tsx", { eager: true }),
  ),
) as { SaveForm: Guide; AutoSave: Guide };

const scroll = vi.fn<(this: Element) => void>();
const calls: { value: unknown; resolve: () => void; reject: () => void }[] = [];
const save = (value: unknown) =>
  new Promise<void>((resolve, reject) => calls.push({ value, resolve, reject: () => reject(new Error()) }));
const settle = (index: number, how: "resolve" | "reject") => act(async () => calls[index]![how]());
const wait = () => act(async () => void vi.advanceTimersByTime(800));
const asksBeforeUnload = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
const field = (name: RegExp | string) => screen.getByRole("textbox", { name });
const button = (name: string) => screen.getByRole("button", { name });

beforeEach(() => {
  calls.length = 0;
  vi.useFakeTimers({ shouldAdvanceTime: true });
  // jsdom에 없다.
  Element.prototype.scrollIntoView = scroll;
  scroll.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(Element.prototype, "scrollIntoView");
});
const setup = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

it("폼 저장하기: 틀린 첫 칸으로 가고, 실패하면 남고, 저장 중 고치면 닫지 않는다", async () => {
  const user = setup();
  const onLeave = vi.fn();
  render(<SaveForm saveMeetup={save} onLeave={onLeave} />);

  await user.clear(field(/모임 이름/));
  await user.clear(field(/최대 인원/));
  await user.type(field(/최대 인원/), "많이");
  await user.click(button("저장"));
  expect(document.activeElement).toBe(field(/모임 이름/));
  await user.type(field(/모임 이름/), "모임");
  await user.click(button("저장"));
  expect(document.activeElement).toBe(field(/최대 인원/));
  expect(calls).toHaveLength(0);

  await user.clear(field(/최대 인원/));
  await user.type(field(/최대 인원/), "30{Enter}{Enter}");
  expect(calls.map((call) => call.value)).toEqual([{ name: "모임", capacity: 30 }]);
  await settle(0, "reject");
  expect(screen.getByRole("alert").textContent).toContain("저장하지 못했습니다");
  expect(asksBeforeUnload()).toBe(true);

  await user.click(button("저장"));
  // 치는 중인 숫자는 onValueChange가 아직 오지 않은 변경이다.
  await user.type(field(/최대 인원/), "5");
  await settle(1, "resolve");
  expect(onLeave).not.toHaveBeenCalled();
  // Toast는 다시 눌러야 할 저장 버튼을 덮는다.
  expect(screen.getByText(/아직 저장하지 않았습니다/).closest("form")).toBeTruthy();
  expect(document.querySelector(".dds-toast")).toBeNull();
  await user.click(button("취소"));
  expect(screen.getByRole("alertdialog")).toBeTruthy();
  await user.click(button("계속 작성"));

  await user.click(button("저장"));
  expect(calls[2]!.value).toEqual({ name: "모임", capacity: 305 });
  await settle(2, "resolve");
  expect(onLeave).toHaveBeenCalledTimes(1);
  expect(asksBeforeUnload()).toBe(false);
});

it("자동 저장하기: 하나씩 순서대로 보내고, 다시 시도 뒤 포커스는 상태 문구에 있다", async () => {
  const user = setup();
  render(<AutoSave saveTeam={save} />);
  const status = () => document.querySelector(".team-status")!;
  const rename = async (name: string) => {
    await user.clear(field(/팀 이름/));
    await user.type(field(/팀 이름/), name);
  };

  await rename("하나");
  expect(calls).toHaveLength(0);
  await wait();
  await rename("둘");
  await wait();
  await rename("셋");
  await wait();
  expect(calls.map((call) => call.value)).toEqual([{ name: "하나", accent: null }]);
  await settle(0, "resolve");
  expect(calls[1]!.value).toEqual({ name: "셋", accent: null });

  await settle(1, "reject");
  expect(status().textContent).toBe("저장 실패");
  await user.click(button("다시 시도"));
  expect(document.activeElement).toBe(status());
  expect(calls[2]!.value).toEqual({ name: "셋", accent: null });
  await settle(2, "resolve");
  expect(status().textContent).toBe("저장됨");

  await user.type(field("팀 색"), "#12");
  expect(status().textContent).toBe("변경됨");
  expect(asksBeforeUnload()).toBe(true);
  await user.type(field("팀 색"), "3{Enter}");
  await wait();
  expect(calls[3]!.value).toEqual({ name: "셋", accent: "#112233" });
});

it("폼 저장하기: 저장 중 ↑로 바꾼 숫자도 고친 것으로 센다", async () => {
  const user = setup();
  const onLeave = vi.fn();
  render(<SaveForm saveMeetup={save} onLeave={onLeave} />);
  await user.click(button("저장"));
  await user.type(field(/최대 인원/), "{ArrowUp}");
  await settle(0, "resolve");
  expect(onLeave).not.toHaveBeenCalled();
  await user.click(button("저장"));
  expect(calls[1]!.value).toEqual({ name: "디자인 시스템 모임", capacity: 21 });
});

it("자동 저장하기: 이름을 지우다 만 글자는 보내지 않고, 다시 쓰면 그동안 고친 색도 보낸다", async () => {
  const user = setup();
  render(<AutoSave saveTeam={save} />);
  await user.type(field(/팀 이름/), "{Backspace}{Backspace}{Backspace}{Backspace}");
  await wait();
  await user.type(field("팀 색"), "#123{Enter}");
  await wait();
  expect(calls).toHaveLength(0);
  expect(asksBeforeUnload()).toBe(true);
  await user.type(field(/팀 이름/), "새 팀");
  await wait();
  expect(calls.map((call) => call.value)).toEqual([{ name: "새 팀", accent: "#112233" }]);
});

it("자동 저장하기: 화면을 떠나면 바로 보내고, 그 저장이 끝내 실패할 때만 한 번 알린다", async () => {
  const user = setup();
  const onSaveLost = vi.fn();
  const { unmount } = render(<AutoSave saveTeam={save} onSaveLost={onSaveLost} />);
  await user.type(field(/팀 이름/), "1");
  await wait();
  await user.type(field(/팀 이름/), "2");
  await act(async () => unmount());
  expect(calls).toHaveLength(1);
  await settle(0, "reject");
  expect(calls[1]!.value).toEqual({ name: "디자인팀12", accent: null });
  expect(onSaveLost).not.toHaveBeenCalled();
  await settle(1, "reject");
  expect(onSaveLost).toHaveBeenCalledTimes(1);
});

it("자동 저장하기: 저장 중에 이름을 비우면 그 저장이 실패해도 앞의 값을 되살리지 않는다", async () => {
  const user = setup();
  const onSaveLost = vi.fn();
  const { unmount } = render(<AutoSave saveTeam={save} onSaveLost={onSaveLost} />);
  await user.type(field(/팀 이름/), "1");
  await wait();
  await user.clear(field(/팀 이름/));
  await settle(0, "reject");
  expect(document.querySelector(".team-status")!.textContent).toBe("변경됨");
  expect(screen.queryByRole("button", { name: "다시 시도" })).toBeNull();
  await user.type(field(/팀 이름/), " 새 팀 ");
  await wait();
  expect(calls[1]!.value).toEqual({ name: "새 팀", accent: null });
  expect(field(/팀 이름/)).toHaveProperty("value", " 새 팀 ");

  await user.clear(field(/팀 이름/));
  await act(async () => unmount());
  await settle(1, "reject");
  expect(calls).toHaveLength(2);
  expect(onSaveLost).not.toHaveBeenCalled();
});

it("자동 저장하기: 색 칸에서 Esc로 되돌리거나 친 글자를 지우거나 같은 색을 확정하면 저장됨으로 돌아간다", async () => {
  const user = setup();
  render(<AutoSave saveTeam={save} initialTeam={{ name: "팀", accent: "#112233" }} />);
  const status = () => document.querySelector(".team-status")!.textContent;
  await user.type(field("팀 색"), "4");
  expect(status()).toBe("변경됨");
  await user.keyboard("{Escape}");
  expect(status()).toBe("저장됨");
  await user.keyboard("4");
  expect(status()).toBe("변경됨");
  await user.keyboard("{Backspace}");
  expect(status()).toBe("저장됨");

  await user.clear(field("팀 색"));
  await user.keyboard("#123");
  expect(status()).toBe("변경됨");
  await user.keyboard("{Enter}");
  expect(field("팀 색")).toHaveProperty("value", "#112233");
  expect(status()).toBe("저장됨");
  // 읽지 못한 글자는 Enter를 눌러도, 칸을 떠나도 남는다.
  await user.keyboard("4{Enter}");
  expect(status()).toBe("변경됨");
  await user.tab();
  expect(status()).toBe("변경됨");
});

it("폼 저장하기: 실패하면 안내와 저장 버튼을 함께 보이고, 그 사이 다른 칸으로 갔으면 움직이지 않는다", async () => {
  const user = setup();
  render(<SaveForm saveMeetup={save} />);
  await user.type(field(/모임 이름/), "{Enter}");
  await settle(0, "reject");
  const shown = scroll.mock.contexts[0]!;
  expect(shown.contains(screen.getByRole("alert")) && shown.contains(button("저장"))).toBe(true);

  await user.click(button("저장"));
  await user.click(field(/최대 인원/));
  await settle(1, "reject");
  await user.type(field(/모임 이름/), "{Enter}가");
  await settle(2, "reject");
  expect(scroll).toHaveBeenCalledTimes(1);

  await user.click(button("저장"));
  await user.click(document.body);
  await settle(3, "reject");
  expect(scroll).toHaveBeenCalledTimes(2);
});

it("자동 저장하기: 다른 창으로 갔다 오면 치던 색만 변경됨으로 남는다", async () => {
  const user = setup();
  render(<AutoSave saveTeam={save} />);
  const status = () => document.querySelector(".team-status")!.textContent;
  // 창 전환은 activeElement를 둔 채 focusout만 온다.
  const switchWindow = () =>
    act(async () => void field("팀 색").dispatchEvent(new FocusEvent("focusout", { bubbles: true })));
  await user.click(field("팀 색"));
  await switchWindow();
  expect(status()).toBe("저장됨");
  await user.keyboard("#12");
  await switchWindow();
  expect(status()).toBe("변경됨");
});

it("자동 저장하기: 실패한 뒤 색을 치다 '다시 시도'를 눌러도 바로 보내고 포커스를 잃지 않는다", async () => {
  const user = setup();
  render(<AutoSave saveTeam={save} />);
  await user.type(field(/팀 이름/), "1");
  await wait();
  await settle(0, "reject");
  await user.type(field("팀 색"), "#123");
  await user.click(button("다시 시도"));
  expect(calls[1]!.value).toEqual({ name: "디자인팀1", accent: "#112233" });
  expect(document.activeElement).toBe(document.querySelector(".team-status"));
  await settle(1, "reject");
  // 보낼 수 없는 값이면 다시 시도할 것도 없다.
  await user.clear(field(/팀 이름/));
  expect(screen.queryByRole("button", { name: "다시 시도" })).toBeNull();
});
