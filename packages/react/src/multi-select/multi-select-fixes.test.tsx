import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { Field } from "../field/Field";
import { MultiSelect } from "./MultiSelect";

type RootProps = React.ComponentProps<typeof MultiSelect.Root>;
type TriggerProps = React.ComponentProps<typeof MultiSelect.Trigger>;
type ContentProps = React.ComponentProps<typeof MultiSelect.Content>;

function Fruit({
  triggerProps,
  contentProps,
  triggerRef,
  ...props
}: RootProps & { triggerProps?: TriggerProps; contentProps?: ContentProps; triggerRef?: React.Ref<HTMLButtonElement> }) {
  return (
    <MultiSelect.Root {...props}>
      <MultiSelect.Trigger ref={triggerRef} placeholder="과일 선택" {...triggerProps} />
      <MultiSelect.Content {...contentProps}>
        <MultiSelect.Option value="apple">Apple</MultiSelect.Option>
        <MultiSelect.Option value="banana">Banana</MultiSelect.Option>
        <MultiSelect.Option value="blueberry">Blueberry</MultiSelect.Option>
        <MultiSelect.Option value="melon" disabled>
          Melon
        </MultiSelect.Option>
      </MultiSelect.Content>
    </MultiSelect.Root>
  );
}

const input = () => screen.getByRole<HTMLInputElement>("combobox");
const searchbox = () => screen.getByRole<HTMLInputElement>("searchbox");
const option = (name: string) => screen.getByRole("option", { name });
const optionNames = () => screen.queryAllByRole("option").map((element) => element.textContent);
const form = () => screen.getByTestId<HTMLFormElement>("form");
const submitted = () => new FormData(form()).getAll("fruit");
/** reset은 한 틱 뒤에 되돌린다 — "바뀌지 않는다"는 그 틱을 지난 뒤에 본다. */
const nextTask = () => act(() => new Promise<void>((resolve) => setTimeout(resolve)));
const createProps = { search: "trigger" as const, createLabel: (query: string) => `Create "${query}"` };

/** 밖에서 끝낼 수 있는 onCreate. */
function deferredCreate() {
  const settle: { resolve: (made: { value: string; label: string }) => void; reject: (error: Error) => void } = {
    resolve: () => {},
    reject: () => {},
  };
  const onCreate = vi.fn(
    () => new Promise<{ value: string; label: string }>((resolve, reject) => Object.assign(settle, { resolve, reject })),
  );
  return { settle, onCreate };
}

describe('search="trigger" 트리거에 준 속성', () => {
  it("이름·id·설명·키 핸들러·ref는 combobox 입력에, class·data-*는 바깥 상자에 붙는다", async () => {
    const user = userEvent.setup();
    const onKeyDown = vi.fn();
    const ref = React.createRef<HTMLButtonElement>();
    const { container } = render(
      <Field.Root>
        <Field.Label>라벨</Field.Label>
        <Fruit
          search="trigger"
          searchProps={{ "aria-describedby": "from-search", className: "mine" }}
          triggerRef={ref}
          triggerProps={{
            id: "custom",
            "aria-label": "과일 고르기",
            "aria-describedby": "hint",
            className: "outer",
            onKeyDown,
          }}
        />
        <Field.ErrorMessage id="error">골라 주세요.</Field.ErrorMessage>
      </Field.Root>,
    );
    const combobox = screen.getByRole("combobox", { name: "과일 고르기" });
    expect(combobox.id).toBe("custom");
    expect(screen.getByText<HTMLLabelElement>("라벨").htmlFor).toBe("custom");
    expect(combobox.getAttribute("aria-describedby")).toBe("error hint from-search");
    expect(combobox.getAttribute("aria-invalid")).toBe("true");
    expect(combobox.className).toBe("dds-multi-select__search mine");
    const box = container.querySelector(".outer") as HTMLElement;
    expect(box.contains(combobox)).toBe(true);
    expect(box.getAttributeNames().filter((name) => name.startsWith("aria-"))).toEqual([]);

    act(() => ref.current?.focus());
    expect(document.activeElement).toBe(combobox);
    await user.keyboard("a");
    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("listbox").getAttribute("aria-label")).toBe("과일 고르기");
  });

  it("직접 준 id는 서버 첫 렌더에서도 라벨과 이어진다", () => {
    const html = renderToString(
      <Field.Root>
        <Field.Label>라벨</Field.Label>
        <MultiSelect.Root search="trigger">
          <MultiSelect.Trigger id="custom" />
        </MultiSelect.Root>
      </Field.Root>,
    );
    expect(html).toContain('for="custom"');
    expect(html).toMatch(/<input[^>]*id="custom"/);
  });

  it("검색이 없는 트리거도 소비자 설명을 Field 오류와 합친다", () => {
    render(
      <Field.Root>
        <Fruit triggerProps={{ "aria-describedby": "hint" }} />
        <Field.ErrorMessage id="error">골라 주세요.</Field.ErrorMessage>
      </Field.Root>,
    );
    expect(input().getAttribute("aria-describedby")).toBe("error hint");
  });
});

describe("searchProps 핸들러", () => {
  it.each(["trigger", "content"] as const)("%s: 소비자 핸들러를 부르고도 검색·키보드가 동작한다", async (search) => {
    const user = userEvent.setup();
    const onKeyDown = vi.fn();
    const onChange = vi.fn();
    render(<Fruit search={search} searchProps={{ onKeyDown, onChange }} />);
    await user.click(input());
    await user.keyboard("ban{ArrowDown}{Enter}");
    expect(onChange).toHaveBeenCalledTimes(3);
    expect(onKeyDown).toHaveBeenCalled();
    expect(option("Banana").getAttribute("aria-selected")).toBe("true");
  });

  it("preventDefault한 키는 내부 동작을 건너뛴다", async () => {
    const user = userEvent.setup();
    render(<Fruit search="trigger" searchProps={{ onKeyDown: (event) => event.preventDefault() }} />);
    act(() => input().focus());
    await user.keyboard("{ArrowDown}");
    expect(screen.queryByRole("listbox")).toBeNull();
  });
});

describe('search="trigger" 열기·폼', () => {
  it("입력을 누르면 열리고, 다시 눌러도 닫히거나 또 알리지 않는다", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<Fruit search="trigger" onOpenChange={onOpenChange} />);
    await user.click(input());
    await user.click(input());
    expect(screen.getByRole("listbox")).toBeTruthy();
    expect(onOpenChange.mock.calls).toEqual([[true]]);
  });

  it("열려 있으면 결과가 없어도 Enter가 폼을 제출하지 않는다. 닫혀 있으면 제출한다", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Fruit search="trigger" />
      </form>,
    );
    await user.type(input(), "zzz{Enter}");
    expect(onSubmit).not.toHaveBeenCalled();
    await user.keyboard("{Escape}{Enter}");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

describe("검색 결과 없음", () => {
  it.each(["trigger", "content"] as const)("%s: 보이는 옵션이 없을 때만 status로 알린다", async (search) => {
    const user = userEvent.setup();
    render(<Fruit search={search} />);
    await user.click(input());
    // 비활성 옵션도 보이는 결과다.
    await user.keyboard("mel");
    expect(screen.getByRole("status").textContent).toBe("");
    await user.keyboard("zz");
    expect(screen.getByRole("status").textContent).toBe("검색 결과가 없습니다.");
    // listbox에는 옵션과 묶음만 둔다.
    expect(within(screen.getByRole("listbox")).queryByRole("status")).toBeNull();
  });

  it("emptyText로 문구를 바꾸거나 없애고, 만들기 항목이 있으면 넣지 않는다", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Fruit search="trigger" contentProps={{ emptyText: "No results" }} />);
    await user.type(input(), "zzz");
    expect(screen.getByRole("status").textContent).toBe("No results");
    rerender(<Fruit search="trigger" contentProps={{ emptyText: null }} />);
    expect(screen.getByRole("status").textContent).toBe("");
    rerender(<Fruit {...createProps} onCreate={vi.fn()} />);
    expect(optionNames()).toEqual(['Create "zzz"']);
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("검색이 없으면 emptyText를 줄 때만 빈 목록에 보이고, 포커스는 목록이 받는다", async () => {
    const user = userEvent.setup();
    render(
      <MultiSelect.Root>
        <MultiSelect.Trigger />
        <MultiSelect.Content emptyText="불러오는 중" />
      </MultiSelect.Root>,
    );
    await user.click(input());
    const listbox = screen.getByRole("listbox");
    expect(listbox.textContent).toBe("불러오는 중");
    expect(document.activeElement).toBe(listbox);
    await user.keyboard("{Escape}");
    expect(document.activeElement).toBe(input());
  });
});

describe("검색어 비우기", () => {
  it("trigger: 고르면 비워 이어서 칠 수 있다", async () => {
    const user = userEvent.setup();
    const onSearchChange = vi.fn();
    render(<Fruit search="trigger" onSearchChange={onSearchChange} />);
    await user.type(input(), "app{Enter}");
    expect(input().value).toBe("");
    expect(onSearchChange).toHaveBeenLastCalledWith("");
    await user.type(input(), "ban");
    await user.click(option("Banana"));
    expect(input().value).toBe("");
    expect(document.activeElement).toBe(input());
  });

  it("trigger: 고르지 않고 닫아도 글자가 칩 옆에 남지 않는다", async () => {
    const user = userEvent.setup();
    render(<Fruit search="trigger" defaultValue={["apple"]} />);
    await user.type(input(), "ban{Escape}");
    await waitFor(() => expect(input().value).toBe(""));
  });

  it("content: 고르는 동안은 남기고, 닫으면 비운다", async () => {
    const user = userEvent.setup();
    render(<Fruit search="content" />);
    await user.click(input());
    await user.keyboard("b{ArrowDown}{Enter}");
    expect(searchbox().value).toBe("b");
    await user.keyboard("{Escape}");
    await user.click(input());
    expect(searchbox().value).toBe("");
    expect(optionNames()).toHaveLength(4);
  });
});

describe('search="content" 구조', () => {
  it("검색 입력은 listbox 밖에 있고, class·style은 패널에 나머지는 listbox에 붙는다", async () => {
    const user = userEvent.setup();
    render(
      <Fruit
        search="content"
        contentProps={{ className: "wide", style: { width: 300 }, "data-testid": "list" } as ContentProps}
      />,
    );
    await user.click(input());
    const listbox = screen.getByRole("listbox");
    expect(listbox.contains(searchbox())).toBe(false);
    expect(searchbox().getAttribute("aria-controls")).toBe(listbox.id);
    expect(screen.getByTestId("list")).toBe(listbox);
    const panel = document.querySelector<HTMLElement>(".wide")!;
    expect(panel.contains(searchbox())).toBe(true);
    expect(panel.style.width).toBe("300px");
  });

  it.each([
    ["content", { search: "content" }],
    ["Sheet", { search: "trigger", presentation: "sheet" }],
  ] as const)("%s: 키보드로 새 항목을 만들면 포커스가 검색 입력으로 돌아온다", async (_, props) => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockResolvedValue({ value: "kiwi", label: "Kiwi" });
    render(<Fruit createLabel={createProps.createLabel} onCreate={onCreate} {...props} />);
    await user.click(input());
    await user.keyboard("kiwi{ArrowDown}{Enter}");
    await waitFor(() => expect(searchbox().value).toBe(""));
    expect(document.activeElement).toBe(searchbox());
    await user.keyboard("{Escape}");
    expect(document.activeElement).toBe(input());
  });

  it("onCreate가 void이고 소비자가 옵션을 넣어 만들기 항목이 사라져도 같다", async () => {
    const user = userEvent.setup();
    function Consumer() {
      const [items, setItems] = React.useState(["Apple"]);
      return (
        <MultiSelect.Root
          search="content"
          createLabel={createProps.createLabel}
          onCreate={async (query) => setItems((prev) => [...prev, query])}
        >
          <MultiSelect.Trigger />
          <MultiSelect.Content>
            {items.map((item) => (
              <MultiSelect.Option key={item} value={item}>
                {item}
              </MultiSelect.Option>
            ))}
          </MultiSelect.Content>
        </MultiSelect.Root>
      );
    }
    render(<Consumer />);
    await user.click(input());
    await user.keyboard("kiwi{ArrowDown}{Enter}");
    expect(optionNames()).toEqual(["kiwi"]);
    expect(document.activeElement).toBe(searchbox());
  });
});

describe("Sheet 완료 버튼", () => {
  it.each([undefined, "trigger"] as const)("search=%s: 누르면 닫히고 트리거로 돌아온다. Tab으로 갈 수 있다", async (search) => {
    const user = userEvent.setup();
    render(<Fruit presentation="sheet" search={search} />);
    await user.click(input());
    await user.tab();
    const done = within(screen.getByRole("dialog")).getByRole("button", { name: "완료" });
    expect(document.activeElement).toBe(done);
    await user.click(done);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(input());
  });
});

describe("만들기", () => {
  it("공백만 치면 나오지 않고, 이름은 앞뒤 공백을 떼어 넘긴다", async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockResolvedValue(undefined);
    render(<Fruit {...createProps} onCreate={onCreate} />);
    await user.type(input(), "   ");
    expect(optionNames()).toEqual(["Apple", "Banana", "Blueberry", "Melon"]);
    await user.type(input(), "kiwi ");
    expect(optionNames()).toEqual(['Create "kiwi"']);
    await user.keyboard("{Enter}");
    expect(onCreate).toHaveBeenCalledWith("kiwi");
  });

  it("앞뒤 공백이 달라도 이미 있는 이름, 비활성 옵션과 같은 이름에는 나오지 않는다", async () => {
    const user = userEvent.setup();
    render(<Fruit {...createProps} onCreate={vi.fn()} />);
    await user.type(input(), "apple ");
    expect(optionNames()).toEqual(["Apple"]);
    await user.clear(input());
    await user.type(input(), "melon");
    expect(optionNames()).toEqual(["Melon"]);
  });

  it("방금 만들어 칩으로 있는 이름은 다시 만들지 않고, 칩을 떼면 다시 만들 수 있다", async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockResolvedValue({ value: "kiwi", label: "Kiwi" });
    render(<Fruit {...createProps} onCreate={onCreate} />);
    await user.type(input(), "kiwi{Enter}");
    const remove = await screen.findByRole("button", { name: "Kiwi" });
    await user.type(input(), "kiwi");
    expect(optionNames()).toEqual([]);
    await user.click(remove);
    expect(optionNames()).toEqual(['Create "kiwi"']);
  });

  it("만드는 동안 이어서 친 글자는 지우지 않고, Enter 연타는 한 번만 만든다", async () => {
    const user = userEvent.setup();
    const { settle, onCreate } = deferredCreate();
    render(<Fruit {...createProps} onCreate={onCreate} />);
    await user.type(input(), "kiwi{Enter}{Enter}{Enter}");
    expect(onCreate).toHaveBeenCalledTimes(1);
    await user.clear(input());
    await user.type(input(), "grape");
    await act(async () => settle.resolve({ value: "kiwi", label: "Kiwi" }));
    expect(screen.getByRole("button", { name: "Kiwi" })).toBeTruthy();
    expect(input().value).toBe("grape");
  });

  it("실패 문구에는 지금 입력이 아니라 실패한 이름이 나온다", async () => {
    const user = userEvent.setup();
    const { settle, onCreate } = deferredCreate();
    render(<Fruit {...createProps} onCreate={onCreate} createErrorLabel={(_, name) => `${name} 실패`} />);
    await user.type(input(), "kiwi{Enter}");
    await user.clear(input());
    await user.type(input(), "grape");
    await act(async () => settle.reject(new Error("서버")));
    expect(screen.getByRole("alert").textContent).toBe("kiwi 실패");
  });

  it("실패하고 부모가 다시 렌더돼도 활성이 만들기에 남아 Enter로 다시 시도한다", async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockRejectedValue(new Error("서버"));
    const onValueChange = vi.fn();
    function Parent() {
      const [, setBusy] = React.useState(0);
      return (
        <Fruit
          {...createProps}
          onValueChange={onValueChange}
          onCreate={(query) => {
            setBusy((count) => count + 1);
            return onCreate(query);
          }}
        />
      );
    }
    render(<Parent />);
    await user.type(input(), "blue");
    await user.keyboard("{ArrowDown}{Enter}");
    await user.keyboard("{Enter}");
    expect(onCreate).toHaveBeenCalledTimes(2);
    expect(onValueChange).not.toHaveBeenCalled();
    // 이어서 치면 첫 후보로 돌아간다.
    await user.keyboard("b");
    expect(input().getAttribute("aria-activedescendant")).toBe(option("Blueberry").id);
  });
});

describe("감싼 옵션과 활성 후보", () => {
  it("서버 검색으로 바뀐 옵션만 Enter로 고른다. 고른 값의 라벨은 남는다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const DATA: Record<string, [string, string][]> = {
      a: [["1", "Apple"], ["2", "Apricot"]],
      b: [["3", "Banana"]],
    };
    function Results({ q }: { q: string }) {
      return (DATA[q] ?? []).map(([value, label]) => (
        <MultiSelect.Option key={value} value={value}>
          {label}
        </MultiSelect.Option>
      ));
    }
    function Server() {
      const [q, setQ] = React.useState("");
      return (
        <MultiSelect.Root search="trigger" filter={null} searchValue={q} onSearchChange={setQ} onValueChange={onValueChange}>
          <MultiSelect.Trigger />
          <MultiSelect.Content>
            <Results q={q} />
          </MultiSelect.Content>
        </MultiSelect.Root>
      );
    }
    render(<Server />);
    await user.type(input(), "a");
    expect(input().getAttribute("aria-activedescendant")).toBe(option("Apple").id);
    await user.clear(input());
    await user.type(input(), "b");
    expect(input().getAttribute("aria-activedescendant")).toBe(option("Banana").id);
    await user.keyboard("{Enter}");
    expect(onValueChange.mock.calls).toEqual([[["3"]]]);
    expect(screen.getByRole("button", { name: "Banana" })).toBeTruthy();
  });

  it("Root를 다시 렌더하지 않고 감싼 쪽만 바뀌어도 활성과 결과 없음이 따라간다", async () => {
    const user = userEvent.setup();
    let setItems: (items: string[]) => void = () => {};
    function Results() {
      const [items, set] = React.useState(["one", "two"]);
      setItems = set;
      return items.map((item) => (
        <MultiSelect.Option key={item} value={item}>
          {item}
        </MultiSelect.Option>
      ));
    }
    render(
      <MultiSelect.Root search="trigger" filter={null}>
        <MultiSelect.Trigger />
        <MultiSelect.Content>
          <Results />
        </MultiSelect.Content>
      </MultiSelect.Root>,
    );
    await user.click(input());
    expect(input().getAttribute("aria-activedescendant")).toBe(option("one").id);
    act(() => setItems(["two"]));
    expect(input().getAttribute("aria-activedescendant")).toBe(option("two").id);
    act(() => setItems([]));
    expect(input().getAttribute("aria-activedescendant")).toBeNull();
    expect(screen.getByRole("status").textContent).not.toBe("");
  });

  it("감싼 옵션과 직접 둔 옵션을 섞어도 활성은 화면 순서를 따른다", async () => {
    const user = userEvent.setup();
    const Wrapped = () => <MultiSelect.Option value="first">first</MultiSelect.Option>;
    render(
      <MultiSelect.Root search="trigger">
        <MultiSelect.Trigger />
        <MultiSelect.Content>
          <Wrapped />
          <MultiSelect.Option value="second">second</MultiSelect.Option>
        </MultiSelect.Content>
      </MultiSelect.Root>,
    );
    await user.click(input());
    expect(input().getAttribute("aria-activedescendant")).toBe(option("first").id);
    await user.keyboard("{ArrowDown}");
    expect(input().getAttribute("aria-activedescendant")).toBe(option("second").id);
  });

  it("감싼 옵션의 textValue만 바뀌어도 새 글자로 걸러진다", async () => {
    const user = userEvent.setup();
    const Wrapped = ({ text }: { text: string }) => (
      <MultiSelect.Option value="kim" textValue={text}>
        김도걸
      </MultiSelect.Option>
    );
    const view = (text: string) => (
      <MultiSelect.Root search="trigger" defaultOpen>
        <MultiSelect.Trigger />
        <MultiSelect.Content>
          <Wrapped text={text} />
        </MultiSelect.Content>
      </MultiSelect.Root>
    );
    const { rerender } = render(view("디자인"));
    rerender(view("개발"));
    await user.type(input(), "개발");
    expect(optionNames()).toEqual(["김도걸"]);
  });

  it("목록에서 빠진 옵션도 고른 뒤라면 마지막 라벨로 보인다", () => {
    const view = (withApple: boolean) => (
      <MultiSelect.Root value={["1"]}>
        <MultiSelect.Trigger />
        <MultiSelect.Content>
          {withApple ? <MultiSelect.Option value="1">Apple</MultiSelect.Option> : null}
        </MultiSelect.Content>
      </MultiSelect.Root>
    );
    const { rerender } = render(view(true));
    rerender(view(false));
    expect(input().textContent).toBe("Apple");
  });
});

describe("렌더 횟수", () => {
  it("검색이 없고 children이 그대로면 부모가 다시 렌더돼도 옵션을 다시 그리지 않는다", () => {
    let renders = 0;
    const Counted = React.memo(function Counted() {
      return (
        <React.Profiler id="option" onRender={() => (renders += 1)}>
          <MultiSelect.Option value="apple">Apple</MultiSelect.Option>
        </React.Profiler>
      );
    });
    const children = (
      <>
        <MultiSelect.Trigger />
        <MultiSelect.Content>
          <Counted />
        </MultiSelect.Content>
      </>
    );
    const view = () => <MultiSelect.Root defaultOpen>{children}</MultiSelect.Root>;
    const { rerender } = render(view());
    const before = renders;
    rerender(view());
    rerender(view());
    expect(renders).toBe(before);
  });
});

describe("폼", () => {
  it("uncontrolled는 reset 때 defaultValue로 돌아가고 바뀔 때만 알린다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <form data-testid="form">
        <Fruit name="fruit" search="trigger" defaultValue={["apple"]} onValueChange={onValueChange} />
        <button type="reset">초기화</button>
      </form>,
    );
    await user.type(input(), "ban{Enter}");
    expect(submitted()).toEqual(["apple", "banana"]);
    await user.click(screen.getByText("초기화"));
    await waitFor(() => expect(submitted()).toEqual(["apple"]));
    await user.click(screen.getByText("초기화"));
    await nextTask();
    expect(onValueChange.mock.calls).toEqual([[["apple", "banana"]], [["apple"]]]);
  });

  it("앱이 onReset에서 막으면 값과 검색어를 되돌리지 않는다", async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="form" onReset={(event) => event.preventDefault()}>
        <Fruit name="fruit" search="trigger" closeOnOutsideClick={false} defaultValue={["apple"]} />
        <button type="reset">초기화</button>
      </form>,
    );
    await user.type(input(), "ban{Enter}blue");
    await user.click(screen.getByText("초기화"));
    await nextTask();
    expect(submitted()).toEqual(["apple", "banana"]);
    expect(input().value).toBe("blue");
  });

  it("form action이 새 defaultValue로 렌더하며 reset하면 그 값에 남는다", async () => {
    const user = userEvent.setup();
    function ActionForm() {
      const [state, action] = React.useActionState(
        async (previous: { saved: number; fruit: string[] }, data: FormData) => ({
          saved: previous.saved + 1,
          fruit: data.getAll("fruit").map(String),
        }),
        { saved: 0, fruit: ["apple"] },
      );
      return (
        <form action={action} data-testid="form">
          <Fruit name="fruit" defaultValue={state.fruit} />
          <button type="submit">저장</button>
          <output>{state.saved}</output>
        </form>
      );
    }
    render(<ActionForm />);
    await user.click(input());
    await user.click(option("Banana"));
    await user.click(screen.getByText("저장"));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("1"));
    await nextTask();
    expect(submitted()).toEqual(["apple", "banana"]);
  });

  it("controlled는 reset이 건드리지 않는다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <form data-testid="form">
        <Fruit name="fruit" value={["banana"]} defaultValue={[]} onValueChange={onValueChange} />
        <button type="reset">초기화</button>
      </form>,
    );
    await user.click(screen.getByText("초기화"));
    await nextTask();
    expect(submitted()).toEqual(["banana"]);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it.each([
    ["Root", undefined, { disabled: true }],
    ["Root", "trigger", { disabled: true }],
    ["Trigger", undefined, { triggerProps: { disabled: true } }],
    ["Trigger", "trigger", { triggerProps: { disabled: true } }],
  ] as const)("%s disabled(search=%s)면 열리지 않고 값도 제출하지 않는다", async (_, search, props) => {
    const user = userEvent.setup();
    const ui = (extra: object) => (
      <form data-testid="form">
        <Fruit name="fruit" search={search} defaultValue={["apple"]} {...extra} />
      </form>
    );
    const { container, rerender } = render(ui(props));
    expect(input().disabled).toBe(true);
    expect(submitted()).toEqual([]);
    await user.click(container.querySelector(".dds-select__trigger") as HTMLElement);
    expect(screen.queryByRole("listbox")).toBeNull();
    rerender(ui({}));
    expect(submitted()).toEqual(["apple"]);
  });

  it.each([undefined, "trigger"] as const)("required(search=%s): 비면 막고 combobox로 포커스를 보낸다. 고르면 통과한다", async (search) => {
    const user = userEvent.setup();
    render(
      <form data-testid="form">
        <Field.Root required>
          <Field.Label>과일</Field.Label>
          <Fruit name="fruit" search={search} />
        </Field.Root>
      </form>,
    );
    expect(input().getAttribute("aria-required")).toBe("true");
    expect(form().checkValidity()).toBe(false);
    act(() => form().querySelector<HTMLInputElement>(":invalid")?.focus());
    expect(document.activeElement).toBe(input());
    await user.click(input());
    await user.click(option("Apple"));
    expect(form().checkValidity()).toBe(true);
    expect(submitted()).toEqual(["apple"]);
  });
});

describe("Tab", () => {
  it.each([undefined, "trigger", "content"] as const)("search=%s: 목록을 닫고 다음 요소로 간다", async (search) => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <>
        <Fruit search={search} onOpenChange={onOpenChange} />
        <button type="button">다음</button>
      </>,
    );
    await user.click(input());
    await user.tab();
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "다음" }));
    await user.tab({ shift: true });
    await user.tab();
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  // user-event는 IME 조합 키를 만들지 못해 keydown을 직접 보낸다. 실제 포커스 이동은 브라우저 몫이라 닫힘만 본다.
  it.each(["trigger", "content"] as const)("search=%s: 조합 중 Tab도 닫되, 입력기가 가져간 Tab(229)은 두고 본다", async (search) => {
    const user = userEvent.setup();
    render(<Fruit search={search} />);
    await user.click(input());
    const field = search === "trigger" ? input() : searchbox();
    fireEvent.keyDown(field, { key: "Tab", keyCode: 229, isComposing: true });
    expect(screen.getByRole("listbox")).toBeTruthy();
    fireEvent.keyDown(field, { key: "Tab", keyCode: 9, isComposing: true });
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("content: 옵션에서 Shift+Tab은 검색 입력으로 돌아간다", async () => {
    const user = userEvent.setup();
    render(<Fruit search="content" />);
    await user.click(input());
    await user.keyboard("{ArrowDown}");
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(searchbox());
  });
});

it("감싼 옵션도 열지 않고 고른 값의 이름이 보인다", () => {
  const Row = ({ code, name }: { code: string; name: string }) => (
    <MultiSelect.Option value={code}>{name}</MultiSelect.Option>
  );
  render(
    <MultiSelect.Root defaultValue={["apple"]}>
      <MultiSelect.Trigger />
      <MultiSelect.Content>
        <Row code="apple" name="사과" />
      </MultiSelect.Content>
    </MultiSelect.Root>,
  );
  expect(screen.getByRole("combobox").textContent).toBe("사과");
});

describe("패널 안 검색 입력과 목록의 이름", () => {
  it("트리거의 aria-label을 쓴다. placeholder는 이름이 아니다", async () => {
    const user = userEvent.setup();
    render(<Fruit search="content" defaultValue={["apple"]} triggerProps={{ "aria-label": "과일" }} searchProps={{ placeholder: "검색" }} />);
    await user.click(input());
    expect(searchbox().getAttribute("aria-label")).toBe("과일");
    expect(screen.getByRole("listbox").getAttribute("aria-label")).toBe("과일");
  });

  it("Field 안에서는 라벨을 쓰고, searchProps의 aria-label이 이긴다", async () => {
    const user = userEvent.setup();
    const view = (searchProps?: RootProps["searchProps"]) => (
      <Field.Root>
        <Field.Label>과일</Field.Label>
        <Fruit search="content" searchProps={searchProps} />
      </Field.Root>
    );
    const { rerender } = render(view());
    await user.click(input());
    expect(searchbox().getAttribute("aria-labelledby")).toBe(screen.getByText("과일").id);
    expect(screen.getByRole("listbox").getAttribute("aria-labelledby")).toBe(screen.getByText("과일").id);
    rerender(view({ "aria-label": "과일 찾기" }));
    expect(searchbox().getAttribute("aria-label")).toBe("과일 찾기");
    expect(searchbox().hasAttribute("aria-labelledby")).toBe(false);
  });
});
