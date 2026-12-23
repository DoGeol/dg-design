import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { Field } from "../field/Field";
import { Select } from "./Select";

type RootProps = React.ComponentProps<typeof Select.Root>;

function People({ emptyText, children, ...props }: RootProps & { emptyText?: React.ReactNode }) {
  return (
    <Select.Root search="content" {...props}>
      <Select.Trigger aria-label="담당자" placeholder="선택하세요" />
      <Select.Content emptyText={emptyText}>
        {children ?? (
          <>
            <Select.Option value="lee">이영희</Select.Option>
            <Select.Option value="kim" textValue="김철수 kim@example.com">
              김철수
            </Select.Option>
            <Select.Option value="park" disabled>
              박철민
            </Select.Option>
            <Select.Option value="choi">최철호</Select.Option>
          </>
        )}
      </Select.Content>
    </Select.Root>
  );
}

const trigger = () => screen.getByRole("combobox");
const searchbox = () => screen.getByRole("searchbox") as HTMLInputElement;
const option = (name: string) => screen.getByRole("option", { name });
const names = () => screen.queryAllByRole("option").map((node) => node.textContent);
const activeName = () =>
  document.getElementById(searchbox().getAttribute("aria-activedescendant") ?? "")?.textContent;

async function open(ui: React.ReactElement) {
  const user = userEvent.setup();
  const view = render(ui);
  await user.click(trigger());
  return { user, ...view };
}

describe("Select 검색: 열림과 활성 옵션", () => {
  it.each([
    ["고른 값", "choi", "최철호"],
    ["값 없음", undefined, "이영희"],
    ["disabled 값", "park", "이영희"],
  ])("%s: 포커스는 searchbox에, 활성은 맞는 옵션에 있다", async (_, defaultValue, expected) => {
    await open(<People defaultValue={defaultValue} />);
    expect(document.activeElement).toBe(searchbox());
    expect(activeName()).toBe(expected);
    expect(option(expected).hasAttribute("data-active")).toBe(true);
    expect(searchbox().getAttribute("aria-controls")).toBe(screen.getByRole("listbox").id);
    expect(screen.getByRole("listbox").contains(searchbox())).toBe(false);
  });

  it("방향키는 disabled·숨은 옵션을 건너뛰어 순환하고 포커스는 입력에 남는다", async () => {
    const { user } = await open(<People />);
    await user.keyboard("철{ArrowDown}");
    expect(names()).toEqual(["김철수", "박철민", "최철호"]);
    expect(activeName()).toBe("최철호");
    await user.keyboard("{ArrowDown}");
    expect(activeName()).toBe("김철수");
    await user.keyboard("{ArrowUp}");
    expect(activeName()).toBe("최철호");
    expect(document.activeElement).toBe(searchbox());
  });

  it("검색어를 지우면 활성이 고른 값으로 돌아온다", async () => {
    const { user } = await open(<People defaultValue="choi" />);
    await user.keyboard("철");
    expect(activeName()).toBe("김철수");
    await user.keyboard("{Backspace}");
    expect(activeName()).toBe("최철호");
  });

  it("옵션을 눌러도 mousedown이 입력의 포커스를 빼앗지 않는다", async () => {
    const { user } = await open(<People />);
    await user.pointer({ keys: "[MouseLeft>]", target: option("이영희") });
    expect(document.activeElement).toBe(searchbox());
  });

  it("소비자가 준 Option의 id·hidden과 Content의 ref·속성을 지킨다", async () => {
    const ref = React.createRef<HTMLDivElement>();
    await open(
      <Select.Root search="content">
        <Select.Trigger aria-label="담당자" />
        <Select.Content ref={ref} className="mine" style={{ maxWidth: 300 }} data-x="1">
          <Select.Option value="a" id="own" hidden>
            A
          </Select.Option>
          <Select.Option value="b" id="own-b">
            B
          </Select.Option>
        </Select.Content>
      </Select.Root>,
    );
    const listbox = screen.getByRole("listbox");
    expect(ref.current).toBe(listbox);
    expect(listbox.dataset.x).toBe("1");
    const panel = listbox.parentElement as HTMLElement;
    expect(panel.classList.contains("mine")).toBe(true);
    expect(panel.style.maxWidth).toBe("300px");
    expect(names()).toEqual(["B"]);
    // 활성 옵션을 가리켜야 해서 id만은 컴포넌트가 정한다.
    expect(activeName()).toBe("B");
  });
});

describe("Select 검색: 고르기", () => {
  it("고른 값이 결과에 남아 있어도 Enter는 첫 결과를 고르고 닫는다", async () => {
    const onValueChange = vi.fn();
    const { user } = await open(<People defaultValue="choi" onValueChange={onValueChange} />);
    await user.keyboard("철{Enter}");
    expect(onValueChange.mock.calls).toEqual([["kim"]]);
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(document.activeElement).toBe(trigger());
    expect(trigger().textContent).toBe("김철수");
  });

  it("Enter도 Option의 onClick을 부르고, 거기서 preventDefault하면 값과 열림이 그대로다", async () => {
    const onClick = vi.fn((event: React.MouseEvent) => event.preventDefault());
    const onValueChange = vi.fn();
    const { user } = await open(
      <People onValueChange={onValueChange}>
        <Select.Option value="a" onClick={onClick}>
          A
        </Select.Option>
      </People>,
    );
    await user.keyboard("{Enter}");
    expect(onClick).toHaveBeenCalledOnce();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByRole("listbox")).toBeTruthy();
  });

  it("결과가 없으면 Enter는 값·열림을 바꾸지 않고 폼도 제출하지 않는다", async () => {
    const onValueChange = vi.fn();
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    const { user } = await open(
      <form onSubmit={onSubmit}>
        <People onValueChange={onValueChange} />
        <button type="submit">저장</button>
      </form>,
    );
    await user.keyboard("없음");
    const enter = fireEvent.keyDown(searchbox(), { key: "Enter" });
    expect(enter).toBe(false);
    await user.keyboard("{Enter}");
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(searchbox().hasAttribute("aria-activedescendant")).toBe(false);
  });

  // user-event는 IME 조합 키를 만들지 못한다. Chromium은 isComposing, Safari는 keyCode 229만 켜진 채로 보낸다.
  it.each([
    ["isComposing", { isComposing: true }],
    ["keyCode 229", { keyCode: 229 }],
  ])("조합 중(%s) Enter·방향키·Escape는 아무것도 바꾸지 않고, 조합 뒤 Enter가 고른다", async (_, init) => {
    const onValueChange = vi.fn();
    const { user } = await open(<People onValueChange={onValueChange} />);
    await user.keyboard("철");
    for (const key of ["Enter", "ArrowDown", "Escape"]) fireEvent.keyDown(searchbox(), { key, ...init });
    expect(activeName()).toBe("김철수");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(searchbox());
    await user.keyboard("{Enter}");
    expect(onValueChange.mock.calls).toEqual([["kim"]]);
  });

  it.each(["ㄱ", "기", "김ㅊ", "김처", "김철ㅅ"])("조합 중간 글자 %s로도 김철수가 보인다", async (query) => {
    const { user } = await open(<People />);
    await user.keyboard(query);
    expect(names()).toContain("김철수");
  });

  it("Escape는 검색어가 있어도 바로 닫고, 닫으면 검색어를 한 번 비운다", async () => {
    const onSearchChange = vi.fn();
    const { user } = await open(<People onSearchChange={onSearchChange} />);
    expect(onSearchChange).not.toHaveBeenCalled();
    await user.keyboard("철{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(document.activeElement).toBe(trigger());
    expect(onSearchChange.mock.calls).toEqual([["철"], [""]]);
    await user.click(trigger());
    expect(searchbox().value).toBe("");
  });

  it("퇴장 중에 다시 열어도 검색어가 비고 목록이 처음으로 돌아온다", async () => {
    const onSearchChange = vi.fn();
    const user = userEvent.setup();
    render(
      <Select.Root search="content" onSearchChange={onSearchChange}>
        <Select.Trigger aria-label="담당자" />
        {/* jsdom은 애니메이션을 돌리지 않는다 — 길이만 주면 퇴장이 끝나지 않은 상태로 남는다. */}
        <Select.Content style={{ animationDuration: "10s" }}>
          <Select.Option value="lee">이영희</Select.Option>
          <Select.Option value="kim">김철수</Select.Option>
        </Select.Content>
      </Select.Root>,
    );
    await user.click(trigger());
    await user.keyboard("김{Enter}");
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
    expect(searchbox().value).toBe("김");
    await user.keyboard("{Enter}");
    expect(trigger().getAttribute("aria-expanded")).toBe("true");
    expect(searchbox().value).toBe("");
    expect(names()).toEqual(["이영희", "김철수"]);
    expect(activeName()).toBe("김철수");
    expect(onSearchChange.mock.calls).toEqual([["김"], [""]]);
  });

  it("Tab은 닫고 트리거의 다음 칸으로 간다", async () => {
    const { user } = await open(
      <>
        <People />
        <input aria-label="다음" />
      </>,
    );
    await user.tab();
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(document.activeElement).toBe(screen.getByLabelText("다음"));
  });

  it("타이핑은 React 조상으로 올라가지 않고, searchProps.onKeyDown이 내부 동작을 막을 수 있다", async () => {
    const outer = vi.fn();
    const onValueChange = vi.fn();
    const { user } = await open(
      <div onKeyDown={(event) => outer(event.key)}>
        <People
          onValueChange={onValueChange}
          searchProps={{ onKeyDown: (event) => event.key === "Enter" && event.preventDefault() }}
        />
      </div>,
    );
    await user.keyboard("a{Backspace}{Enter}");
    expect(outer).not.toHaveBeenCalled();
    expect(onValueChange).not.toHaveBeenCalled();
    await user.keyboard("{Escape}");
    expect(outer).toHaveBeenCalledExactlyOnceWith("Escape");
  });
});

describe("Select 검색: 닫힌 트리거와 폼", () => {
  it("글자 키는 열기만 하고 값과 검색어를 건드리지 않는다. 검색이 없으면 값을 바꾼다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(<People onValueChange={onValueChange} />);
    await user.tab();
    await user.keyboard("이");
    expect(searchbox().value).toBe("");
    expect(onValueChange).not.toHaveBeenCalled();
    await user.keyboard("{Escape}");

    rerender(<People search={undefined} onValueChange={onValueChange} />);
    await user.keyboard("이");
    expect(onValueChange.mock.calls).toEqual([["lee"]]);
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("FormData에는 고른 값 하나만 실린다", async () => {
    const { user, container } = await open(
      <form>
        <People name="assignee" searchProps={{ name: "query" }} />
      </form>,
    );
    const form = container.querySelector("form") as HTMLFormElement;
    await user.keyboard("철");
    expect([...new FormData(form)]).toEqual([["assignee", ""]]);
    await user.keyboard("{Enter}");
    expect([...new FormData(form)]).toEqual([["assignee", "kim"]]);
  });

  it("서버 렌더와 닫힌 첫 렌더는 검색이 없을 때와 같다", () => {
    const html = (search: RootProps["search"]) => renderToString(<People search={search} defaultValue="kim" />);
    expect(html("content")).toBe(html(undefined));
  });
});

describe("Select 검색: 안내와 이름", () => {
  it.each([
    ["기본", undefined, "검색 결과가 없습니다."],
    ["emptyText", "맞는 사람이 없습니다.", "맞는 사람이 없습니다."],
    ["null", null, ""],
  ])("status는 미리 있고 결과가 없을 때 %s 문구를 넣는다", async (_, emptyText, expected) => {
    const { user } = await open(<People emptyText={emptyText} />);
    const status = screen.getByRole("status");
    expect(status.textContent).toBe("");
    await user.keyboard("없음");
    expect(screen.getByRole("status")).toBe(status);
    expect(status.textContent).toBe(expected);
  });

  it("검색 입력의 이름은 Field 라벨, 없으면 트리거이고 searchProps가 이긴다", async () => {
    const field = (searchProps?: RootProps["searchProps"]) => (
      <Field.Root>
        <Field.Label>담당자 지정</Field.Label>
        <Select.Root search="content" defaultOpen searchProps={searchProps}>
          <Select.Trigger />
          <Select.Content />
        </Select.Root>
      </Field.Root>
    );
    const { rerender } = render(field());
    expect(screen.getByRole("searchbox", { name: "담당자 지정" })).toBeTruthy();
    rerender(field({ "aria-label": "사람 찾기" }));
    expect(screen.getByRole("searchbox", { name: "사람 찾기" })).toBeTruthy();
    rerender(<People key="bare" defaultOpen />);
    expect(screen.getByRole("searchbox", { name: "담당자" })).toBeTruthy();
  });
});

describe("Select 서버 검색", () => {
  const PEOPLE: Record<string, string[]> = { "": ["Apple", "Banana"], z: ["Zed", "Zoe"] };

  /** 검색어가 바뀌는 순간 옵션을 비우고, "도착"을 누르면 새 목록을 넣는다. */
  function Server({ keepOld = false, ...props }: RootProps & { keepOld?: boolean }) {
    const [query, setQuery] = React.useState("");
    const [items, setItems] = React.useState<string[] | undefined>(PEOPLE[""]);
    return (
      <>
        <Select.Root
          search="content"
          filter={null}
          onSearchChange={(next) => {
            setQuery(next);
            if (!keepOld) setItems(undefined);
          }}
          {...props}
        >
          <Select.Trigger aria-label="담당자" placeholder="선택하세요" />
          <Select.Content emptyText={items ? undefined : "불러오는 중…"}>
            {items?.map((item) => (
              <Select.Option key={item} value={item}>
                {item}
              </Select.Option>
            ))}
          </Select.Content>
        </Select.Root>
        <button type="button" onClick={() => setItems(PEOPLE[query] ?? [])}>
          도착
        </button>
      </>
    );
  }

  it("불러오는 동안의 Enter는 옛 옵션을 고르지 않고, 도착한 뒤에는 새 목록의 첫 결과를 고른다", async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    render(<Server closeOnOutsideClick={false} onValueChange={onValueChange} />);
    await user.click(trigger());
    await user.keyboard("z{Enter}");
    expect(screen.getByRole("status").textContent).toBe("불러오는 중…");
    expect(onValueChange).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "도착" }));
    expect(activeName()).toBe("Zed");
    await user.click(searchbox());
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onValueChange.mock.calls).toEqual([["Zoe"]]);
  });

  it("옛 옵션을 남겨도 사라진 활성은 새 목록의 첫 결과로 바뀐다", async () => {
    const user = userEvent.setup();
    render(<Server keepOld closeOnOutsideClick={false} defaultValue="Banana" />);
    await user.click(trigger());
    await user.keyboard("z");
    // filter={null}이라 거르지 않는다. 안내도 뜨지 않는다.
    expect(names()).toEqual(["Apple", "Banana"]);
    expect(activeName()).toBe("Apple");
    await user.click(screen.getByRole("button", { name: "도착" }));
    expect(activeName()).toBe("Zed");
  });

  it("이어 불러온 옵션이 뒤에 붙어도 활성 옵션으로 스크롤을 되돌리지 않는다", async () => {
    // jsdom에는 scrollIntoView가 없다.
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    try {
      const ui = (items: string[]) => (
        <Select.Root search="content" filter={null} defaultOpen>
          <Select.Trigger aria-label="담당자" />
          <Select.Content>
            {items.map((item) => (
              <Select.Option key={item} value={item}>
                {item}
              </Select.Option>
            ))}
          </Select.Content>
        </Select.Root>
      );
      const { rerender } = render(ui(["A", "B"]));
      await vi.waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
      // 위치 계산이 끝난 뒤의 첫 스크롤까지 지나가게 한다.
      await React.act(async () => {});
      scrollIntoView.mockClear();
      rerender(ui(["A", "B", "C", "D"]));
      expect(names()).toEqual(["A", "B", "C", "D"]);
      expect(activeName()).toBe("A");
      expect(scrollIntoView).not.toHaveBeenCalled();
    } finally {
      Reflect.deleteProperty(Element.prototype, "scrollIntoView");
    }
  });

  it("고른 옵션이 결과에서 빠져도 트리거 이름과 폼 값이 남는다", async () => {
    const user = userEvent.setup();
    const { container } = render(<Server name="person" />);
    await user.click(trigger());
    await user.keyboard("{Enter}");
    await user.click(trigger());
    await user.keyboard("z");
    expect(names()).toEqual([]);
    expect(trigger().textContent).toBe("Apple");
    expect(trigger().querySelector("[data-placeholder]")).toBeNull();
    expect(container.querySelector<HTMLInputElement>("[name=person]")?.value).toBe("Apple");
  });

  it("본 적 없는 초깃값은 children 이름을 쓰고, 빈 값만 placeholder다", () => {
    const view = (value: string | undefined, children?: React.ReactNode) => (
      <Select.Root search="content" filter={null} value={value}>
        <Select.Trigger aria-label="담당자" placeholder="선택하세요">
          {children}
        </Select.Trigger>
        <Select.Content />
      </Select.Root>
    );
    const placeholder = () => trigger().querySelector("[data-placeholder]")?.textContent;
    const { rerender } = render(view("u1", "김철수"));
    expect(trigger().textContent).toBe("김철수");
    expect(placeholder()).toBeUndefined();
    rerender(view("u1"));
    expect(trigger().textContent).toBe("u1");
    rerender(view(""));
    expect(placeholder()).toBe("선택하세요");
    rerender(view(undefined));
    expect(placeholder()).toBe("선택하세요");
  });

  it("검색 없는 Select는 목록에서 빠진 값이 지금처럼 placeholder로 돌아간다", () => {
    const { rerender } = render(<People search={undefined} value="lee" />);
    expect(trigger().textContent).toBe("이영희");
    rerender(
      <People search={undefined} value="lee">
        <Select.Option value="kim">김철수</Select.Option>
      </People>,
    );
    expect(trigger().textContent).toBe("선택하세요");
  });
});

describe('Select 검색 presentation="sheet"', () => {
  it("dialog 안 searchbox에 포커스가 가고, 고르면 닫힌다", async () => {
    const { user } = await open(<People presentation="sheet" />);
    const dialog = screen.getByRole("dialog", { name: "담당자" });
    expect(dialog.contains(searchbox())).toBe(true);
    expect(dialog.className).toContain("dds-sheet--size_tall");
    expect(document.activeElement).toBe(searchbox());
    await user.keyboard("철{Enter}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(trigger().textContent).toBe("김철수");
    expect(document.activeElement).toBe(trigger());
  });

  it('결과가 없어도 Tab으로 "닫기"에 가서 값을 바꾸지 않고 닫는다', async () => {
    const onValueChange = vi.fn();
    const { user } = await open(<People presentation="sheet" onValueChange={onValueChange} />);
    await user.keyboard("없음");
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "닫기" }));
    await user.keyboard("{Enter}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(trigger());
  });

  it("검색이 없으면 입력·닫기 버튼 없이 높이도 지금처럼 내용에 맞는다", async () => {
    await open(<People search={undefined} presentation="sheet" />);
    const dialog = screen.getByRole("dialog");
    expect(dialog.className).toContain("dds-sheet--size_fit");
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(screen.queryByRole("button", { name: "닫기" })).toBeNull();
  });
});
