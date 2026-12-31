import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { Field } from "../field/Field";
import { Tooltip } from "../tooltip/Tooltip";
import { Select } from "./Select";

function Country({
  triggerProps,
  ...props
}: React.ComponentProps<typeof Select.Root> & { triggerProps?: React.ComponentProps<typeof Select.Trigger> }) {
  return (
    <Select.Root {...props}>
      <Select.Trigger placeholder="선택하세요" {...triggerProps} />
      <Select.Content>
        <Select.Group>
          <Select.Label>아시아</Select.Label>
          <Select.Option value="kr">Korea</Select.Option>
          <Select.Option value="jp">Japan</Select.Option>
        </Select.Group>
      </Select.Content>
    </Select.Root>
  );
}

const trigger = () => screen.getByRole("combobox");
const form = () => screen.getByTestId<HTMLFormElement>("form");
const submitted = () => [...new FormData(form()).entries()];
/** reset은 한 틱 뒤에 되돌린다 — "바뀌지 않는다"는 그 틱을 지난 뒤에 본다. */
const nextTask = () => act(() => new Promise<void>((resolve) => setTimeout(resolve)));

describe("Select 폼 reset", () => {
  it("uncontrolled는 defaultValue로 돌아가고 바뀔 때만 알린다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <form data-testid="form">
        <Country name="country" defaultValue="kr" onValueChange={onValueChange} />
        <button type="reset">초기화</button>
      </form>,
    );
    await user.click(trigger());
    await user.click(screen.getByRole("option", { name: "Japan" }));
    expect(submitted()).toEqual([["country", "jp"]]);

    await user.click(screen.getByText("초기화"));
    await waitFor(() => expect(trigger().textContent).toBe("Korea"));
    expect(submitted()).toEqual([["country", "kr"]]);

    await user.click(screen.getByText("초기화"));
    expect(onValueChange.mock.calls).toEqual([["jp"], ["kr"]]);
  });

  it("defaultValue가 없으면 비우고, undefined를 알리지 않는다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <form>
        <Country onValueChange={onValueChange} />
        <button type="reset">초기화</button>
      </form>,
    );
    await user.click(trigger());
    await user.click(screen.getByRole("option", { name: "Japan" }));
    await user.click(screen.getByText("초기화"));
    await waitFor(() => expect(trigger().textContent).toBe("선택하세요"));
    expect(onValueChange.mock.calls).toEqual([["jp"]]);
  });

  it("form action이 새 defaultValue로 렌더하며 reset하면 그 값에 남는다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    function ActionForm() {
      const [state, action] = React.useActionState(
        async (previous: { saved: number; country: string }, data: FormData) => ({
          saved: previous.saved + 1,
          country: String(data.get("country")),
        }),
        { saved: 0, country: "kr" },
      );
      return (
        <form action={action} data-testid="form">
          <Country name="country" defaultValue={state.country} onValueChange={onValueChange} />
          <button type="submit">저장</button>
          <output>{state.saved}</output>
        </form>
      );
    }
    render(<ActionForm />);
    await user.click(trigger());
    await user.click(screen.getByRole("option", { name: "Japan" }));
    await user.click(screen.getByText("저장"));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("1"));
    await nextTask();
    expect(submitted()).toEqual([["country", "jp"]]);
    expect(onValueChange.mock.calls).toEqual([["jp"]]);
  });

  it("앱이 onReset에서 막으면 되돌리지 않는다", async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="form" onReset={(event) => event.preventDefault()}>
        <Country name="country" defaultValue="kr" />
        <button type="reset">초기화</button>
      </form>,
    );
    await user.click(trigger());
    await user.click(screen.getByRole("option", { name: "Japan" }));
    await user.click(screen.getByText("초기화"));
    await nextTask();
    expect(submitted()).toEqual([["country", "jp"]]);
  });

  it("controlled는 건드리지 않는다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <form>
        <Country value="jp" defaultValue="kr" onValueChange={onValueChange} />
        <button type="reset">초기화</button>
      </form>,
    );
    await user.click(screen.getByText("초기화"));
    await nextTask();
    expect(trigger().textContent).toBe("Japan");
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe("Select disabled", () => {
  it.each([
    ["Root", { disabled: true }],
    ["Trigger", { triggerProps: { disabled: true } }],
  ])("%s disabled면 열리지 않고 값도 제출하지 않는다", async (_, props) => {
    const user = userEvent.setup();
    const ui = (extra: object) => (
      <form data-testid="form">
        <Country name="country" defaultValue="kr" {...extra} />
      </form>
    );
    const { rerender } = render(ui(props));
    expect(trigger().hasAttribute("disabled")).toBe(true);
    expect(submitted()).toEqual([]);
    await user.click(trigger());
    expect(screen.queryByRole("listbox")).toBeNull();

    rerender(ui({}));
    expect(submitted()).toEqual([["country", "kr"]]);
  });
});

describe("Select required", () => {
  it("비어 있으면 폼 검증이 막고 포커스를 트리거로 보낸다. 고르면 통과한다", async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="form">
        <Country name="country" required />
      </form>,
    );
    expect(trigger().getAttribute("aria-required")).toBe("true");
    expect(form().checkValidity()).toBe(false);
    act(() => form().querySelector<HTMLInputElement>(":invalid")?.focus());
    expect(document.activeElement).toBe(trigger());

    await user.click(trigger());
    await user.click(screen.getByRole("option", { name: "Korea" }));
    expect(form().checkValidity()).toBe(true);
    expect(submitted()).toEqual([["country", "kr"]]);
  });

  it("Field.Root의 required를 따르고, disabled거나 required={false}면 막지 않는다", () => {
    const ui = (props: React.ComponentProps<typeof Select.Root>) => (
      <form data-testid="form">
        <Field.Root required>
          <Field.Label>나라</Field.Label>
          <Country {...props} />
        </Field.Root>
      </form>
    );
    const { rerender } = render(ui({}));
    expect(trigger().getAttribute("aria-required")).toBe("true");
    expect(form().checkValidity()).toBe(false);
    rerender(ui({ required: false }));
    expect(form().checkValidity()).toBe(true);
    rerender(ui({ disabled: true }));
    expect(form().checkValidity()).toBe(true);
  });
});

describe("Select 이름·설명 연결", () => {
  it("Trigger에 id를 직접 주면 라벨이 그 id를 따르고 listbox도 같은 이름을 쓴다", async () => {
    const user = userEvent.setup();
    const ui = (
      <Field.Root>
        <Field.Label>나라</Field.Label>
        <Select.Root>
          <Select.Trigger id="custom" />
          <Select.Content />
        </Select.Root>
      </Field.Root>
    );
    // 서버 첫 렌더에서도 라벨이 이어진다.
    expect(renderToString(ui)).toContain('for="custom"');

    render(ui);
    expect(screen.getByText<HTMLLabelElement>("나라").htmlFor).toBe("custom");
    await user.click(trigger());
    expect(screen.getByRole("listbox").getAttribute("aria-labelledby")).toBe(screen.getByText("나라").id);
  });

  it("트리거의 aria-label을 목록과 검색 입력도 쓴다", async () => {
    const user = userEvent.setup();
    render(
      <Select.Root search="content" defaultValue="seoul">
        <Select.Trigger aria-label="지역" />
        <Select.Content>
          <Select.Option value="seoul">서울</Select.Option>
        </Select.Content>
      </Select.Root>,
    );
    await user.click(trigger());
    // 트리거를 aria-labelledby로 가리키면 브라우저는 고른 값 "서울"을 이름으로 읽는다. jsdom은 그렇게 계산하지 않아 속성을 본다.
    for (const node of [screen.getByRole("listbox"), screen.getByRole("searchbox")]) {
      expect(node.getAttribute("aria-label")).toBe("지역");
      expect(node.hasAttribute("aria-labelledby")).toBe(false);
    }
  });

  it("Content에 준 aria-label이 이긴다", async () => {
    const user = userEvent.setup();
    render(
      <Select.Root>
        <Select.Trigger aria-label="지역" />
        <Select.Content aria-label="지역 목록">
          <Select.Option value="seoul">서울</Select.Option>
        </Select.Content>
      </Select.Root>,
    );
    await user.click(trigger());
    expect(screen.getByRole("listbox", { name: "지역 목록" })).toBeTruthy();
  });

  it("Sheet 표시의 dialog도 직접 준 id로 이름을 얻는다", async () => {
    const user = userEvent.setup();
    render(<Country presentation="sheet" triggerProps={{ id: "custom", "aria-label": "나라" }} />);
    await user.click(trigger());
    expect(screen.getByRole("dialog", { name: "나라" })).toBeTruthy();
  });

  it("소비자의 aria-describedby를 Field 오류와 합치고, 닫힌 Tooltip이 지우지 않는다", () => {
    render(
      <Field.Root>
        <Select.Root>
          <Tooltip.Root>
            <Tooltip.Trigger asChild>
              <Select.Trigger data-testid="tooltip" />
            </Tooltip.Trigger>
            <Tooltip.Content>도움말</Tooltip.Content>
          </Tooltip.Root>
        </Select.Root>
        <Select.Root>
          <Select.Trigger data-testid="hint" aria-describedby="hint" />
        </Select.Root>
        <Field.ErrorMessage id="error">골라 주세요.</Field.ErrorMessage>
      </Field.Root>,
    );
    expect(screen.getByTestId("tooltip").getAttribute("aria-describedby")).toBe("error");
    expect(screen.getByTestId("hint").getAttribute("aria-describedby")).toBe("error hint");
  });
});

describe("Select Tab", () => {
  it.each([
    ["Tab", "{Tab}", "다음", "popover"],
    ["Shift+Tab", "{Shift>}{Tab}{/Shift}", "이전", "popover"],
    ["Sheet의 Tab", "{Tab}", "다음", "sheet"],
  ] as const)("%s은 목록을 닫고 트리거 기준 옆 요소로 간다", async (_, keys, name, presentation) => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">이전</button>
        <Country presentation={presentation} />
        <button type="button">다음</button>
      </>,
    );
    await user.click(trigger());
    expect(document.activeElement?.getAttribute("role")).toBe("option");
    await user.keyboard(keys);
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name }));
  });
});

describe("Select 열린 목록 키보드", () => {
  it.each(["popover", "sheet"] as const)("%s: 연 뒤 도착한 옵션에도 화살표·typeahead로 들어간다", async (presentation) => {
    const user = userEvent.setup();
    function Late() {
      const [items, setItems] = React.useState<string[]>([]);
      return (
        <>
          <Select.Root presentation={presentation}>
            <Select.Trigger />
            <Select.Content emptyText="불러오는 중">
              {items.map((item) => (
                <Select.Option key={item} value={item}>
                  {item}
                </Select.Option>
              ))}
            </Select.Content>
          </Select.Root>
          <button data-testid="load" onClick={() => setItems(["Apple", "Banana"])} />
        </>
      );
    }
    render(<Late />);
    await user.click(trigger());
    const listbox = screen.getByRole("listbox");
    expect(document.activeElement).toBe(listbox);
    expect(listbox.textContent).toBe("불러오는 중");
    expect(document.getElementById(listbox.getAttribute("aria-describedby") ?? "")?.textContent).toBe("불러오는 중");

    // 사용자 클릭이 아니라 서버 응답이다 — 바깥 클릭으로 닫히지 않게 바로 부른다.
    act(() => screen.getByTestId("load").click());
    expect(screen.queryByText("불러오는 중")).toBeNull();
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement?.textContent).toBe("Apple");
    await user.keyboard("b");
    expect(document.activeElement?.textContent).toBe("Banana");
  });

  it("묶음 제목을 눌러도 키보드가 이어지고 Escape가 트리거로 돌아온다", async () => {
    const user = userEvent.setup();
    render(<Country />);
    await user.click(trigger());
    await user.click(screen.getByText("아시아"));
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement?.textContent).toBe("Korea");

    await user.click(screen.getByText("아시아"));
    await user.keyboard("{Escape}");
    expect(document.activeElement).toBe(trigger());
  });

  it("emptyText를 안 주면 빈 목록에 아무것도 넣지 않는다", async () => {
    const user = userEvent.setup();
    render(
      <Select.Root>
        <Select.Trigger />
        <Select.Content aria-describedby="mine" />
      </Select.Root>,
    );
    await user.click(trigger());
    expect(screen.getByRole("listbox").childElementCount).toBe(0);
    expect(screen.getByRole("listbox").getAttribute("aria-describedby")).toBe("mine");
  });
});

describe("Select 같은 값", () => {
  it("이미 고른 옵션을 다시 고르거나 그 글자를 쳐도 onValueChange를 부르지 않는다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Country defaultValue="kr" onValueChange={onValueChange} />);
    await user.click(trigger());
    await user.click(screen.getByRole("option", { name: "Korea" }));
    expect(screen.queryByRole("listbox")).toBeNull();
    await user.keyboard("k");
    expect(onValueChange).not.toHaveBeenCalled();
    await user.click(trigger());
    await user.click(screen.getByRole("option", { name: "Japan" }));
    expect(onValueChange.mock.calls).toEqual([["jp"]]);
  });
});

describe("Select 서버 컴포넌트", () => {
  it("옵션 타입이 lazy 래퍼여도 닫힌 트리거에 라벨이 보인다", () => {
    // Flight는 client reference를 React.lazy로 감싸 넘긴다.
    const LazyOption = React.lazy(() => Promise.resolve({ default: Select.Option }));
    const html = renderToString(
      <Select.Root defaultValue="team">
        <Select.Trigger placeholder="선택하세요" />
        <Select.Content>
          <LazyOption value="team">팀 공개</LazyOption>
        </Select.Content>
      </Select.Root>,
    );
    expect(html).toContain("팀 공개");
    expect(html).not.toContain("선택하세요");
  });
});

it("열린 채 Field 라벨을 다시 누르면 닫히고 바로 다시 열리지 않는다", async () => {
  const user = userEvent.setup();
  const onOpenChange = vi.fn();
  render(
    <Field.Root>
      <Field.Label>국가</Field.Label>
      <Country onOpenChange={onOpenChange} />
    </Field.Root>,
  );
  await user.click(screen.getByText("국가"));
  await user.click(screen.getByText("국가"));
  expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  expect(screen.queryByRole("listbox")).toBeNull();
});

describe("Select 비어 있음을 고르는 옵션", () => {
  function Assignee(props: Partial<React.ComponentProps<typeof Select.Root>>) {
    return (
      <form data-testid="form">
        <Select.Root name="assignee" defaultValue="kim" {...props}>
          <Select.Trigger placeholder="선택하세요" />
          <Select.Content>
            <Select.Option value="">담당자 없음</Select.Option>
            <Select.Option value="kim">김철수</Select.Option>
            <Select.Option value="lee">이영희</Select.Option>
          </Select.Content>
        </Select.Root>
      </form>
    );
  }

  it("Home과 Enter로 비우면 빈 문자열로 알리고, 이름이 보이고, required는 채우지 못한다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Assignee required onValueChange={onValueChange} />);
    await user.click(trigger());
    await user.keyboard("{Home}{Enter}");
    expect(onValueChange.mock.calls).toEqual([[""]]);
    expect(document.activeElement).toBe(trigger());
    expect(trigger().textContent).toBe("담당자 없음");
    expect(trigger().querySelector("[data-placeholder]")).toBeNull();
    expect(submitted()).toEqual([["assignee", ""]]);
    expect(form().checkValidity()).toBe(false);

    await user.click(trigger());
    const empty = screen.getByRole("option", { name: "담당자 없음" });
    expect(empty.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(empty);
    await user.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it("검색형은 다른 이름을 치면 숨기고, 그 이름을 찾아 Enter로 비운다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Assignee search="content" onValueChange={onValueChange} />);
    await user.click(trigger());
    await user.keyboard("이영");
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["이영희"]);
    await user.keyboard("{Backspace}{Backspace}없음{Enter}");
    expect(onValueChange.mock.calls).toEqual([[""]]);
    expect(trigger().textContent).toBe("담당자 없음");
  });
});

describe("Select 감싼 옵션", () => {
  const Row = ({ code, name }: { code: string; name: string }) => <Select.Option value={code}>{name}</Select.Option>;
  const view = (value: string | undefined, rows = [["kr", "대한민국"], ["jp", "일본"]]) => (
    <Select.Root value={value} onValueChange={() => {}}>
      <Select.Trigger placeholder="고르기" />
      <Select.Content>
        {rows.map(([code, name]) => <Row key={code} code={code!} name={name!} />)}
      </Select.Content>
    </Select.Root>
  );

  it("열지 않아도 고른 값의 이름이 보이고, 옵션은 문서에 붙지 않는다", () => {
    const { rerender } = render(view("kr"));
    expect(trigger().textContent).toBe("대한민국");
    expect(document.querySelector('[role="option"]')).toBeNull();
    rerender(view("jp"));
    expect(trigger().textContent).toBe("일본");
  });

  it("옵션이 나중에 와도 이름이 채워진다", () => {
    const { rerender } = render(view("kr", []));
    rerender(view("kr"));
    expect(trigger().textContent).toBe("대한민국");
  });

  it("고르지 않았으면 옵션을 미리 그리지 않는다", () => {
    const drawn = vi.fn();
    const Spy = () => {
      drawn();
      return <Select.Option value="kr">대한민국</Select.Option>;
    };
    render(
      <Select.Root>
        <Select.Trigger placeholder="고르기" />
        <Select.Content>
          <Spy />
        </Select.Content>
      </Select.Root>,
    );
    expect(trigger().textContent).toBe("고르기");
    expect(drawn).not.toHaveBeenCalled();
  });
});
