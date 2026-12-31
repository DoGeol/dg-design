import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";

import { MultiSelect } from "./MultiSelect";

function Tags({ children, ...props }: React.ComponentProps<typeof MultiSelect.Root>) {
  return (
    <MultiSelect.Root search="content" createLabel={(query) => `"${query}" 추가`} {...props}>
      <MultiSelect.Trigger aria-label="태그" />
      <MultiSelect.Content>
        {children ?? (
          <>
            <MultiSelect.Option value="1">주말</MultiSelect.Option>
            <MultiSelect.Option value="2">주말 등산</MultiSelect.Option>
            <MultiSelect.Option value="3" disabled>
              평일
            </MultiSelect.Option>
          </>
        )}
      </MultiSelect.Content>
    </MultiSelect.Root>
  );
}

const trigger = () => screen.getByRole("combobox");
const searchbox = () => screen.getByRole<HTMLInputElement>("searchbox");
const optionNames = () => screen.queryAllByRole("option").map((element) => element.textContent);
/** Sheet 아래 버튼. */
const bottom = () => within(screen.getByRole("dialog")).getByRole("button");
const creating = () => vi.fn(async (query: string) => ({ value: query, label: query }));

async function openAndType(text: string) {
  const user = userEvent.setup();
  await user.click(trigger());
  await user.type(searchbox(), text);
  return user;
}

describe.each([
  ["Popover", {}],
  ["Sheet", { search: "trigger", presentation: "sheet" }],
] as const)("%s 검색 칸의 Enter + onCreate", (_, mode) => {
  it("맞는 옵션이 없으면 만들고 검색어를 비운다. 닫지 않는다", async () => {
    const onCreate = creating();
    const onValueChange = vi.fn();
    render(<Tags {...mode} onCreate={onCreate} onValueChange={onValueChange} />);
    const user = await openAndType("산책 ");
    await user.keyboard("{Enter}");
    await waitFor(() => expect(searchbox().value).toBe(""));
    expect(onCreate.mock.calls).toEqual([["산책"]]);
    expect(onValueChange.mock.calls).toEqual([[["산책"]]]);
    expect(document.activeElement).toBe(searchbox());
  });

  it("이름이 같은 옵션을 고르고, 다시 눌러도 풀지 않는다. 이어 치면 검색어가 바뀐다", async () => {
    const onCreate = creating();
    const onValueChange = vi.fn();
    render(<Tags {...mode} onCreate={onCreate} onValueChange={onValueChange} />);
    const user = await openAndType("주말");
    await user.keyboard("{Enter}{Enter}");
    expect(onValueChange.mock.calls).toEqual([[["1"]]]);
    expect(onCreate).not.toHaveBeenCalled();
    expect(optionNames()).toEqual(["주말", "주말 등산"]);
    await user.keyboard("산책");
    expect(searchbox().value).toBe("산책");
  });
});

describe("검색 칸의 Enter", () => {
  it("부분만 맞는 옵션은 고르지 않고 만든다", async () => {
    const onCreate = creating();
    const onValueChange = vi.fn();
    render(<Tags onCreate={onCreate} onValueChange={onValueChange} />);
    const user = await openAndType("등산");
    expect(optionNames()).toEqual(["주말 등산", '"등산" 추가']);
    await user.keyboard("{Enter}");
    await waitFor(() => expect(onValueChange.mock.calls).toEqual([[["등산"]]]));
  });

  it("빈 검색어와 비활성 옵션의 이름에는 아무 일도 하지 않는다", async () => {
    const onCreate = creating();
    const onValueChange = vi.fn();
    render(<Tags onCreate={onCreate} onValueChange={onValueChange} />);
    const user = await openAndType(" {Enter}");
    await user.clear(searchbox());
    await user.type(searchbox(), "평일{Enter}");
    expect(searchbox().value).toBe("평일");
    expect(onCreate).not.toHaveBeenCalled();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  // user-event는 IME 조합 키를 만들지 못한다. Safari는 isComposing이 꺼진 채 229만 보낸다.
  it.each([{ isComposing: true }, { keyCode: 229 }])("한글 조합 중(%o)에는 만들지 않는다", async (init) => {
    const onCreate = creating();
    render(<Tags onCreate={onCreate} />);
    await openAndType("산책");
    fireEvent.keyDown(searchbox(), { key: "Enter", ...init });
    expect(onCreate).not.toHaveBeenCalled();
  });

  it("누르고 있어도 한 번만 만든다", async () => {
    const onCreate = vi.fn().mockRejectedValue(new Error("서버"));
    render(<Tags onCreate={onCreate} />);
    const user = await openAndType("산책");
    await user.keyboard("{Enter>5/}");
    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  it("onCreate가 없으면 이름이 같아도 고르지 않는다", async () => {
    const onValueChange = vi.fn();
    render(<Tags onValueChange={onValueChange} />);
    const user = await openAndType("주말");
    await user.keyboard("{Enter}");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("서버 검색: 결과를 기다리는 동안 createLabel을 빼면 만들지 않고, 온 결과의 이름이 같으면 고른다", async () => {
    const onCreate = creating();
    const onValueChange = vi.fn();
    const props = { filter: null, onCreate, onValueChange };
    const { rerender } = render(
      <Tags {...props} createLabel={undefined}>
        <MultiSelect.Option value="old">지난 결과</MultiSelect.Option>
      </Tags>,
    );
    const user = await openAndType("산책");
    await user.keyboard("{Enter}");
    expect(onCreate).not.toHaveBeenCalled();
    rerender(
      <Tags {...props}>
        <MultiSelect.Option value="walk">산책</MultiSelect.Option>
      </Tags>,
    );
    await user.keyboard("{Enter}");
    expect(onValueChange.mock.calls).toEqual([[["walk"]]]);
    expect(onCreate).not.toHaveBeenCalled();
  });
});

describe("Sheet 아래 버튼 + onCreate", () => {
  const sheet = { presentation: "sheet" } as const;

  it.each([undefined, null, false, ""])("createLabel이 %o을 돌려주면 만들기가 없다. Enter도 만들지 않고 버튼은 완료다", async (label) => {
    const onCreate = creating();
    render(<Tags {...sheet} onCreate={onCreate} createLabel={() => label} />);
    const user = await openAndType("산책");
    expect(optionNames()).toEqual([]);
    expect(bottom().textContent).toBe("완료");
    await user.keyboard("{Enter}");
    expect(onCreate).not.toHaveBeenCalled();
  });

  it("바로 만들어지는 onCreate의 만들기 버튼을 두 번 연달아 눌러도 닫히지 않는다", async () => {
    const onCreate = creating();
    render(<Tags {...sheet} onCreate={onCreate} />);
    const user = await openAndType("산책");
    await user.dblClick(bottom());
    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(bottom().textContent).toBe("완료");
  });

  it("만들기만 남으면 만들기 버튼이 되고, 만든 뒤 완료로 돌아온다. 그동안 포커스와 Sheet는 그대로다", async () => {
    let resolve!: (option: { value: string; label: string }) => void;
    const onCreate = vi.fn(() => new Promise<{ value: string; label: string }>((done) => (resolve = done)));
    const onValueChange = vi.fn();
    render(<Tags {...sheet} onCreate={onCreate} onValueChange={onValueChange} />);
    const user = await openAndType("산책");
    const button = bottom();
    expect(button.textContent).toBe('"산책" 추가');
    await user.tab();
    expect(document.activeElement).toBe(button);
    await user.keyboard("{Enter}{Enter}");
    expect(onCreate.mock.calls).toEqual([["산책"]]);
    expect(button.getAttribute("aria-busy")).toBe("true");
    await act(async () => resolve({ value: "9", label: "산책" }));
    expect(onValueChange.mock.calls).toEqual([[["9"]]]);
    expect(bottom()).toBe(button);
    expect(button.textContent).toBe("완료");
    expect(document.activeElement).toBe(button);
    await user.click(button);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("보이는 옵션이 하나라도 있거나(비활성 포함) onCreate가 없으면 완료다", async () => {
    const { rerender } = render(<Tags {...sheet} onCreate={creating()} />);
    const user = await openAndType("등산");
    expect(optionNames()).toContain('"등산" 추가');
    expect(bottom().textContent).toBe("완료");
    await user.clear(searchbox());
    await user.type(searchbox(), "평");
    expect(optionNames()).toEqual(["평일", '"평" 추가']);
    expect(bottom().textContent).toBe("완료");
    rerender(<Tags {...sheet} />);
    await user.type(searchbox(), "산책");
    expect(optionNames()).toEqual([]);
    expect(bottom().textContent).toBe("완료");
  });

  it("만들지도 고르지도 않은 글자가 남으면 완료가 한 번 알리고, 다시 누르면 닫는다", async () => {
    render(<Tags {...sheet} onCreate={creating()} />);
    const user = await openAndType("평");
    await user.click(bottom());
    expect(screen.getByRole("status").textContent).toContain('추가하지 않은 글자가 있습니다: "평"');
    // 이어 치면 안내를 거두고 처음부터 다시 센다.
    await user.type(searchbox(), "일");
    expect(screen.getByRole("status").textContent).toBe("");
    await user.clear(searchbox());
    await user.type(searchbox(), "평");
    await user.click(bottom());
    expect(screen.queryByRole("dialog")).not.toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 600)); // 연달아 누른 것으로 세지 않게
    await user.click(bottom());
    expect(screen.queryByRole("searchbox")).toBeNull();
  });

  it("그 글자로 찾아 옵션을 골랐으면 완료가 바로 닫는다", async () => {
    render(<Tags {...sheet} onCreate={creating()} />);
    const user = await openAndType("주");
    await user.click(screen.getByRole("option", { name: "주말" }));
    await user.click(bottom());
    expect(screen.queryByRole("searchbox")).toBeNull();
  });

  it("실패하면 문구를 보이고 버튼은 만들기로 남아 다시 시도한다", async () => {
    const onCreate = vi.fn().mockRejectedValueOnce(new Error("서버")).mockResolvedValue({ value: "9", label: "산책" });
    render(<Tags {...sheet} onCreate={onCreate} createErrorLabel={(_, name) => `${name}을 추가하지 못했습니다.`} />);
    const user = await openAndType("산책");
    await user.click(bottom());
    expect(screen.getByRole("alert").textContent).toBe("산책을 추가하지 못했습니다.");
    expect(searchbox().value).toBe("산책");
    await user.click(bottom());
    expect(onCreate).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(bottom().textContent).toBe("완료");
  });

  it("onCreate가 void이고 앱이 옵션만 넣으면 완료로 돌아오고, 검색 칸의 Enter가 그 옵션을 고른다", async () => {
    const onValueChange = vi.fn();
    function App() {
      const [names, setNames] = React.useState(["주말"]);
      return (
        <Tags {...sheet} onValueChange={onValueChange} onCreate={async (query) => setNames((prev) => [...prev, query])}>
          {names.map((name) => (
            <MultiSelect.Option key={name} value={name}>
              {name}
            </MultiSelect.Option>
          ))}
        </Tags>
      );
    }
    render(<App />);
    const user = await openAndType("산책");
    await user.click(bottom());
    expect(optionNames()).toEqual(["산책"]);
    expect(bottom().textContent).toBe("완료");
    expect(onValueChange).not.toHaveBeenCalled();
    await user.type(searchbox(), "{Enter}");
    expect(onValueChange.mock.calls).toEqual([[["산책"]]]);
  });

  it("감싼 옵션이 목록에서 빠져 만들기만 남아도 만들기 버튼이 된다", async () => {
    const Wrapped = ({ name }: { name: string }) => <MultiSelect.Option value={name}>{name}</MultiSelect.Option>;
    const props = { ...sheet, filter: null, onCreate: creating() };
    const { rerender } = render(
      <Tags {...props}>
        <Wrapped name="지난 결과" />
      </Tags>,
    );
    await openAndType("산책");
    expect(bottom().textContent).toBe("완료");
    rerender(<Tags {...props}>{[]}</Tags>);
    expect(bottom().textContent).toBe('"산책" 추가');
  });
});
