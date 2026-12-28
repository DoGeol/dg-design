import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { Dialog } from "../dialog/Dialog";
import { DropdownMenu } from "../dropdown-menu/DropdownMenu";
import { Kbd } from "../kbd/Kbd";
import { Select } from "../select/Select";
import { Command } from "./Command";

type RootProps = React.ComponentProps<typeof Command.Root>;
type Extra = { emptyText?: React.ReactNode; statusText?: React.ReactNode };

function Palette({ emptyText, statusText, children, ...props }: RootProps & Extra) {
  return (
    <Command.Root {...props}>
      <Command.Trigger>찾기</Command.Trigger>
      <Command.Content aria-label="명령 찾기" emptyText={emptyText} statusText={statusText}>
        {children ?? (
          <Command.Group>
            <Command.Label>회원</Command.Label>
            <Command.Item value="off" disabled>
              박철민
            </Command.Item>
            <Command.Item value="lee">이영희</Command.Item>
            <Command.Item value="kim">김철수</Command.Item>
          </Command.Group>
        )}
      </Command.Content>
    </Command.Root>
  );
}

const box = () => screen.getByRole("searchbox") as HTMLInputElement;
const names = () => screen.queryAllByRole("option").map((node) => node.textContent);
const active = () => document.getElementById(box().getAttribute("aria-activedescendant") ?? "")?.textContent;
const closed = () => waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

async function open(ui: React.ReactElement) {
  const user = userEvent.setup();
  const view = render(ui);
  await user.click(screen.getByRole("button", { name: "찾기" }));
  return { user, ...view };
}

describe("Command: 열림과 이름", () => {
  it("포커스는 입력에, 활성은 첫 활성 가능 항목에 있고 창·입력·목록이 같은 이름을 갖는다", async () => {
    await open(<Palette />);
    expect(document.activeElement).toBe(box());
    expect(active()).toBe("이영희");
    for (const role of ["dialog", "searchbox", "listbox"]) screen.getByRole(role, { name: "명령 찾기" });
    expect(screen.getByRole("option", { name: "이영희" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("option", { name: "김철수" }).getAttribute("aria-selected")).toBe("false");
  });

  it("이름이 없으면 타입 오류다", () => {
    // @ts-expect-error aria-label이나 aria-labelledby가 필요하다
    void (<Command.Content />);
  });

  it("서버에서는 트리거만 그린다", () => {
    const html = renderToString(<Palette defaultOpen />);
    expect(html).toContain("찾기");
    expect(html).not.toContain("listbox");
  });
});

describe("Command: 키보드", () => {
  it("방향키는 비활성 항목을 건너뛰어 돌고 포커스는 입력에 남는다", async () => {
    const { user } = await open(<Palette />);
    await user.keyboard("{ArrowDown}");
    expect(active()).toBe("김철수");
    await user.keyboard("{ArrowDown}");
    expect(active()).toBe("이영희");
    await user.keyboard("{ArrowUp}");
    expect(active()).toBe("김철수");
    expect(document.activeElement).toBe(box());
  });

  it("Enter는 onSelect를 한 번 부르고 닫은 뒤 연 곳으로 돌아간다", async () => {
    const onSelect = vi.fn();
    const { user } = await open(
      <Palette>
        <Command.Item value="new" onSelect={onSelect}>
          새 글
        </Command.Item>
      </Palette>,
    );
    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledTimes(1);
    await closed();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "찾기" }));
  });

  it("onClick에서 막으면 onSelect를 부르지 않고 열려 있다", async () => {
    const onSelect = vi.fn();
    const { user } = await open(
      <Palette>
        <Command.Item value="retry" onClick={(event) => event.preventDefault()} onSelect={onSelect}>
          다시 시도
        </Command.Item>
      </Palette>,
    );
    await user.keyboard("{Enter}");
    expect(onSelect).not.toHaveBeenCalled();
    screen.getByRole("dialog");
  });

  it("누른 채 되풀이되는 Enter는 실행하지 않는다", async () => {
    const onSelect = vi.fn();
    await open(
      <Palette>
        <Command.Item value="new" onSelect={onSelect}>
          새 글
        </Command.Item>
      </Palette>,
    );
    fireEvent.keyDown(box(), { key: "Enter", repeat: true });
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("한글 조합 중의 Enter·방향키·Escape는 아무것도 바꾸지 않는다", async () => {
    await open(<Palette />);
    for (const key of ["ArrowDown", "Enter", "Escape"]) fireEvent.keyDown(box(), { key, keyCode: 229 });
    expect(active()).toBe("이영희");
    screen.getByRole("dialog");
  });
});

describe("Command: 검색", () => {
  it("조합 중인 글자로도 찾고, 검색어가 바뀌면 첫 결과로 간다", async () => {
    const { user } = await open(<Palette />);
    await user.keyboard("{ArrowDown}");
    fireEvent.change(box(), { target: { value: "김ㅊ" } });
    expect(names()).toEqual(["김철수"]);
    expect(active()).toBe("김철수");
    fireEvent.change(box(), { target: { value: "" } });
    expect(active()).toBe("이영희");
  });

  it("결과가 없으면 Enter는 아무 일도 하지 않고 안내를 읽는다. statusText는 결과가 있어도 보인다", async () => {
    const onOpenChange = vi.fn();
    const { user, rerender } = await open(<Palette onOpenChange={onOpenChange} />);
    const status = () => screen.getByRole("status").textContent;
    expect(status()).toBe("");
    await user.type(box(), "없음{Enter}");
    expect(status()).toBe("검색 결과가 없습니다.");
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    rerender(<Palette emptyText="맞는 명령이 없습니다" />);
    expect(status()).toBe("맞는 명령이 없습니다");
    rerender(<Palette emptyText={null} />);
    expect(status()).toBe("");
    await user.clear(box());
    rerender(<Palette statusText="찾는 중…" />);
    expect(status()).toBe("찾는 중…");
    expect(names()).toHaveLength(3);
  });

  it("filter=null이면 거르지 않는다. 답한 검색어를 준 서버 항목은 그 검색어에서만 남는다", async () => {
    const { user, unmount } = await open(<Palette filter={null} />);
    await user.type(box(), "없음");
    expect(names()).toHaveLength(3);
    unmount();

    const next = await open(
      <Palette>
        <Command.Item value="m1" textValue="010">
          김철수
        </Command.Item>
      </Palette>,
    );
    await next.user.type(box(), "010");
    expect(names()).toEqual(["김철수"]);
    await next.user.type(box(), "1");
    expect(names()).toEqual([]);
  });

  it("닫으면 검색어를 비우고 onSearchChange를 한 번 부른다", async () => {
    const onSearchChange = vi.fn();
    const { user } = await open(<Palette onSearchChange={onSearchChange} />);
    await user.type(box(), "김");
    onSearchChange.mockClear();
    await user.keyboard("{Escape}");
    await closed();
    expect(onSearchChange.mock.calls).toEqual([[""]]);
  });

  it("앱 컴포넌트로 감싼 항목도 거른다", async () => {
    const Wrapped = () => <Command.Item value="w">감싼 항목</Command.Item>;
    const { user } = await open(
      <Palette>
        <Wrapped />
      </Palette>,
    );
    await user.type(box(), "없음");
    expect(names()).toEqual([]);
    await user.clear(box());
    expect(active()).toBe("감싼 항목");
  });
});

describe("Command: 링크와 보조 글", () => {
  it("Enter는 링크를 누르고 닫는다. 비활성 링크는 자식의 onClick도 부르지 않는다", async () => {
    const go = vi.fn((event: React.MouseEvent) => event.preventDefault());
    const blocked = vi.fn();
    const { user } = await open(
      <Palette>
        <Command.Item value="off" disabled asChild>
          <a href="/off" onClick={blocked}>
            막힌 화면
          </a>
        </Command.Item>
        <Command.Item value="orders" asChild>
          <a href="/orders" onClickCapture={go}>
            주문
          </a>
        </Command.Item>
      </Palette>,
    );
    expect(active()).toBe("주문");
    await user.click(screen.getByRole("option", { name: "막힌 화면" }));
    expect(blocked).not.toHaveBeenCalled();
    screen.getByRole("dialog");
    await user.click(box());
    await user.keyboard("{Enter}");
    expect(go).toHaveBeenCalledTimes(1);
  });

  it("textValue를 주면 Meta의 단축키로는 찾지 않는다", async () => {
    const { user } = await open(
      <Palette>
        <Command.Item value="new" textValue="새 글">
          새 글
          <Command.Meta>
            <Kbd aria-hidden>N</Kbd>
          </Command.Meta>
        </Command.Item>
      </Palette>,
    );
    screen.getByRole("option", { name: "새 글" });
    await user.type(box(), "n");
    expect(names()).toEqual([]);
  });
});

describe("Command: 다른 창과 단축키", () => {
  it("명령이 연 Dialog로 포커스가 가고, 닫으면 처음 트리거로 돌아온다", async () => {
    function Demo() {
      const [asking, setAsking] = React.useState(false);
      return (
        <>
          <Palette>
            <Command.Item value="delete" onSelect={() => setAsking(true)}>
              삭제
            </Command.Item>
          </Palette>
          <Dialog.Root open={asking} onOpenChange={setAsking}>
            <Dialog.Content aria-label="확인">
              <Dialog.Close autoFocus>취소</Dialog.Close>
            </Dialog.Content>
          </Dialog.Root>
        </>
      );
    }
    const { user } = await open(<Demo />);
    await user.keyboard("{Enter}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "취소" }));
    await user.click(screen.getByRole("button", { name: "취소" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "찾기" }));
  });

  it("입력에서 누른 ⌘K가 창까지 올라간다. 검색 Select도 같고, 글자와 방향키는 감싼 메뉴에 닿지 않는다", async () => {
    const seen: string[] = [];
    const listen = (event: KeyboardEvent) => seen.push(event.key);
    window.addEventListener("keydown", listen);
    const user = userEvent.setup();
    const onMenuKey = vi.fn();
    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>메뉴</DropdownMenu.Trigger>
        <DropdownMenu.Content onKeyDown={onMenuKey}>
          <Palette defaultOpen />
          <Select.Root search="content">
            <Select.Trigger aria-label="담당자" />
            <Select.Content>
              <Select.Option value="a">가</Select.Option>
            </Select.Content>
          </Select.Root>
        </DropdownMenu.Content>
      </DropdownMenu.Root>,
    );
    box().focus();
    seen.length = 0;
    await user.keyboard("a{ArrowDown}");
    expect(seen).toEqual([]);
    expect(onMenuKey).not.toHaveBeenCalled();
    await user.keyboard("{Meta>}k{/Meta}");
    expect(seen).toContain("k");
    window.removeEventListener("keydown", listen);
  });
});
