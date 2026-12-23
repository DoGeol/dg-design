import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";

import { Field } from "../field/Field";
import { MultiSelect } from "./MultiSelect";

function Basic(props: React.ComponentProps<typeof MultiSelect.Root> = {}) {
  return (
    <MultiSelect.Root {...props}>
      <MultiSelect.Trigger placeholder="과일 선택" />
      <MultiSelect.Content>
        <MultiSelect.Group>
          <MultiSelect.Label>흔한 것</MultiSelect.Label>
          <MultiSelect.Option value="apple">Apple</MultiSelect.Option>
          <MultiSelect.Option value="banana">Banana</MultiSelect.Option>
          <MultiSelect.Option value="cherry" disabled>
            Cherry
          </MultiSelect.Option>
        </MultiSelect.Group>
        <MultiSelect.Option value="melon">Melon</MultiSelect.Option>
      </MultiSelect.Content>
    </MultiSelect.Root>
  );
}

const trigger = () => screen.getByRole("combobox");
const summary = () => (trigger().querySelector(".dds-select__value") as HTMLElement).textContent;
const option = (name: string) => screen.getByRole("option", { name });

describe("MultiSelect 값 배열", () => {
  it("uncontrolled: 고를 때마다 값이 쌓이고 다시 누르면 빠진다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Basic defaultValue={["banana"]} onValueChange={onValueChange} />);

    await user.click(trigger());
    await user.click(option("Melon"));
    expect(onValueChange).toHaveBeenLastCalledWith(["banana", "melon"]);

    await user.click(option("Banana"));
    expect(onValueChange).toHaveBeenLastCalledWith(["melon"]);
    expect(summary()).toBe("Melon");
  });

  it("controlled: value prop이 진실이고 onValueChange만 통지한다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(<Basic value={["apple"]} onValueChange={onValueChange} />);

    await user.click(trigger());
    await user.click(option("Melon"));

    expect(onValueChange).toHaveBeenCalledWith(["apple", "melon"]);
    expect(summary()).toBe("Apple");

    rerender(<Basic value={["apple", "melon"]} onValueChange={onValueChange} />);
    expect(summary()).toBe("2개 선택됨");
  });

  it("Enter도 토글이다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Basic defaultOpen onValueChange={onValueChange} />);

    // 열림 포커스가 첫 옵션(Apple)에 들어가 있다.
    await user.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith(["apple"]);

    await user.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith([]);
  });
});

describe("MultiSelect 패널 유지", () => {
  it("선택해도 닫히지 않고 포커스도 옵션에 남는다", async () => {
    const user = userEvent.setup();
    render(<Basic />);

    await user.click(trigger());
    await user.click(option("Apple"));
    await user.click(option("Melon"));

    expect(screen.getByRole("listbox")).toBeTruthy();
    expect(option("Apple").getAttribute("aria-selected")).toBe("true");
    expect(option("Melon").getAttribute("aria-selected")).toBe("true");
  });

  it("바깥 클릭·ESC·트리거 재클릭으로 닫힌다", async () => {
    const user = userEvent.setup();
    render(<Basic />);

    await user.click(trigger());
    await user.click(document.body);
    expect(screen.queryByRole("listbox")).toBeNull();

    await user.click(trigger());
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(document.activeElement).toBe(trigger());

    await user.click(trigger());
    expect(screen.getByRole("listbox")).toBeTruthy();
    await user.click(trigger());
    expect(screen.queryByRole("listbox")).toBeNull();
  });
});

describe("MultiSelect 요약 문구", () => {
  it("0개면 placeholder를 회색 표시로 보여준다", () => {
    render(<Basic />);
    const value = trigger().querySelector(".dds-select__value") as HTMLElement;

    expect(value.textContent).toBe("과일 선택");
    expect(value.hasAttribute("data-placeholder")).toBe(true);
  });

  it("1개면 그 라벨, 2개 이상이면 개수 문구다", () => {
    const { rerender } = render(<Basic value={["banana"]} />);
    expect(summary()).toBe("Banana");
    expect(
      (trigger().querySelector(".dds-select__value") as HTMLElement).hasAttribute(
        "data-placeholder",
      ),
    ).toBe(false);

    rerender(<Basic value={["banana", "melon"]} />);
    expect(summary()).toBe("2개 선택됨");

    rerender(<Basic value={["apple", "banana", "melon"]} />);
    expect(summary()).toBe("3개 선택됨");
  });

  it("사용자 컴포넌트로 감싼 옵션도 라벨로 요약된다", async () => {
    // children 트리 스캔은 <Wrapped />의 안을 못 본다 — 마운트 등록이 그 구멍을 메운다.
    const user = userEvent.setup();
    function Wrapped() {
      return <MultiSelect.Option value="apple">Apple</MultiSelect.Option>;
    }
    render(
      <MultiSelect.Root>
        <MultiSelect.Trigger placeholder="과일 선택" />
        <MultiSelect.Content>
          <Wrapped />
        </MultiSelect.Content>
      </MultiSelect.Root>,
    );

    await user.click(trigger());
    await user.click(option("Apple"));

    expect(summary()).toBe("Apple");
  });
});

describe("MultiSelect 닫힌 상태 키", () => {
  it.each(["{ArrowDown}", "{ArrowUp}", "{Enter}", " ", "m"])(
    "%s는 열기만 하고 값을 바꾸지 않는다",
    async (key) => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(<Basic onValueChange={onValueChange} />);

      trigger().focus();
      await user.keyboard(key);

      expect(screen.getByRole("listbox")).toBeTruthy();
      expect(onValueChange).not.toHaveBeenCalled();
    },
  );
});

describe("MultiSelect 열린 상태 typeahead", () => {
  it("문자 키는 포커스만 옮긴다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Basic defaultOpen onValueChange={onValueChange} />);

    await user.keyboard("m");

    expect(document.activeElement).toBe(option("Melon"));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByRole("listbox")).toBeTruthy();
  });

  it("화살표가 순환하고 disabled 옵션을 건너뛴다", async () => {
    const user = userEvent.setup();
    render(<Basic defaultOpen />);

    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(option("Banana"));
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(option("Melon"));
  });

  it("같은 글자를 연타하면 그 글자로 시작하는 옵션을 순환한다", async () => {
    const user = userEvent.setup();
    render(
      <MultiSelect.Root defaultOpen>
        <MultiSelect.Trigger />
        <MultiSelect.Content>
          <MultiSelect.Option value="apple">Apple</MultiSelect.Option>
          <MultiSelect.Option value="avocado">Avocado</MultiSelect.Option>
          <MultiSelect.Option value="banana">Banana</MultiSelect.Option>
        </MultiSelect.Content>
      </MultiSelect.Root>,
    );

    await user.keyboard("a");
    expect(document.activeElement).toBe(option("Avocado"));
    await user.keyboard("a");
    expect(document.activeElement).toBe(option("Apple"));
  });
});

describe("MultiSelect 옵션 갱신", () => {
  it("닫힌 동안 바뀐 라벨이 등록 캐시의 옛 라벨보다 우선한다", async () => {
    const user = userEvent.setup();
    const view = (label: string) => (
      <MultiSelect.Root defaultValue={["apple"]}>
        <MultiSelect.Trigger />
        <MultiSelect.Content>
          <MultiSelect.Option value="apple">{label}</MultiSelect.Option>
        </MultiSelect.Content>
      </MultiSelect.Root>
    );
    const { rerender } = render(view("Apple"));

    // 한 번 열어 등록 캐시에 옛 라벨을 남긴 뒤 닫는다.
    await user.click(trigger());
    await user.keyboard("{Escape}");
    rerender(view("Green apple"));

    expect(summary()).toBe("Green apple");
  });
});

describe("MultiSelect 폼 제출", () => {
  const hiddens = (container: HTMLElement) =>
    Array.from(container.querySelectorAll<HTMLInputElement>('input[type="hidden"]'));

  it("선택 개수만큼 같은 name의 hidden input을 렌더한다", async () => {
    const user = userEvent.setup();
    const { container } = render(<Basic name="fruit" />);

    expect(hiddens(container)).toHaveLength(0);

    await user.click(trigger());
    await user.click(option("Apple"));
    await user.click(option("Melon"));

    expect(hiddens(container).map((input) => input.value)).toEqual(["apple", "melon"]);
    expect(hiddens(container).every((input) => input.name === "fruit")).toBe(true);

    await user.click(option("Apple"));
    expect(hiddens(container).map((input) => input.value)).toEqual(["melon"]);
  });

  it("name이 없으면 hidden input을 렌더하지 않는다", () => {
    const { container } = render(<Basic value={["apple"]} />);
    expect(hiddens(container)).toHaveLength(0);
  });
});

describe("MultiSelect aria", () => {
  it("패널은 다중 선택 listbox이고 옵션마다 aria-selected가 붙는다", async () => {
    const user = userEvent.setup();
    render(<Basic defaultValue={["banana"]} />);

    expect(trigger().getAttribute("aria-haspopup")).toBe("listbox");
    expect(trigger().getAttribute("aria-expanded")).toBe("false");

    await user.click(trigger());
    const listbox = screen.getByRole("listbox");
    expect(listbox.getAttribute("aria-multiselectable")).toBe("true");
    expect(listbox.getAttribute("aria-labelledby")).toBe(trigger().id);
    expect(trigger().getAttribute("aria-expanded")).toBe("true");

    expect(option("Banana").getAttribute("aria-selected")).toBe("true");
    expect(option("Apple").getAttribute("aria-selected")).toBe("false");
    expect(screen.getByRole("group", { name: "흔한 것" })).toBeTruthy();
  });

  it("트리거 caret과 옵션 check 아이콘은 aria-hidden='true'이다", async () => {
    const user = userEvent.setup();
    render(<Basic defaultValue={["banana"]} />);

    const caretSvg = trigger().querySelector("svg.dds-select__caret");
    expect(caretSvg).toBeTruthy();
    expect(caretSvg?.getAttribute("aria-hidden")).toBe("true");

    await user.click(trigger());
    const checkSvg = option("Banana").querySelector("svg.dds-select__check");
    expect(checkSvg).toBeTruthy();
    expect(checkSvg?.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("MultiSelect Field 연동", () => {
  function WithField() {
    return (
      <Field.Root>
        <Field.Label>과일</Field.Label>
        <Basic />
        <Field.ErrorMessage>하나 이상 골라주세요.</Field.ErrorMessage>
      </Field.Root>
    );
  }

  it("라벨이 트리거를 가리키고, 클릭이 트리거까지 전달된다", async () => {
    const user = userEvent.setup();
    render(<WithField />);
    const label = screen.getByText("과일") as HTMLLabelElement;

    expect(label.htmlFor).toBe(trigger().id);

    await user.click(label);
    expect(screen.getByRole("listbox")).toBeTruthy();
    expect(document.activeElement).toBe(option("Apple"));
  });

  it("ErrorMessage가 있으면 invalid와 describedby가 붙는다", () => {
    render(<WithField />);

    expect(trigger().getAttribute("aria-invalid")).toBe("true");
    const describedBy = trigger().getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(describedBy as string)?.textContent).toBe(
      "하나 이상 골라주세요.",
    );
  });

  it("Field 밖에서는 invalid가 false다", () => {
    render(<Basic />);
    expect(trigger().getAttribute("aria-invalid")).toBe("false");
    expect(trigger().getAttribute("aria-describedby")).toBeNull();
  });
});

describe("MultiSelect i18n", () => {
  it("formatCount로 요약 문구를 바꾼다", () => {
    render(
      <MultiSelect.Root value={["apple", "banana"]}>
        <MultiSelect.Trigger placeholder="고르기" formatCount={(n) => `${n} selected`} />
        <MultiSelect.Content>
          <MultiSelect.Option value="apple">Apple</MultiSelect.Option>
          <MultiSelect.Option value="banana">Banana</MultiSelect.Option>
        </MultiSelect.Content>
      </MultiSelect.Root>,
    );
    expect(summary()).toBe("2 selected");
  });
});

describe("MultiSelect 검색 공용 규칙", () => {
  const Searchable = (props: React.ComponentProps<typeof MultiSelect.Root>) => (
    <MultiSelect.Root searchProps={{ "aria-label": "검색" }} {...props}>
      <MultiSelect.Trigger placeholder="담당자" />
      <MultiSelect.Content>
        <MultiSelect.Option value="kim">김철수</MultiSelect.Option>
        <MultiSelect.Option value="lee">이영희</MultiSelect.Option>
      </MultiSelect.Content>
    </MultiSelect.Root>
  );

  it.each(["기", "김ㅊ", "김처"])("조합 중간 글자 %s로도 김철수가 보인다", async (query) => {
    const user = userEvent.setup();
    render(<Searchable search="content" defaultOpen />);
    await user.type(screen.getByRole("searchbox"), query);
    expect(screen.getAllByRole("option").map((node) => node.textContent)).toEqual(["김철수"]);
  });

  it('search="trigger": 최대 개수를 채워 나머지가 꺼져도 활성 옵션으로 스크롤을 되돌리지 않는다', async () => {
    function MaxTwo() {
      const [value, setValue] = React.useState<string[]>([]);
      return (
        <MultiSelect.Root search="trigger" value={value} onValueChange={setValue}>
          <MultiSelect.Trigger aria-label="과일" />
          <MultiSelect.Content>
            {["a", "b", "c", "d"].map((item) => (
              <MultiSelect.Option key={item} value={item} disabled={value.length === 2 && !value.includes(item)}>
                {item}
              </MultiSelect.Option>
            ))}
          </MultiSelect.Content>
        </MultiSelect.Root>
      );
    }
    // jsdom에는 scrollIntoView가 없다.
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    try {
      const user = userEvent.setup();
      render(<MaxTwo />);
      await user.click(screen.getByRole("combobox"));
      await user.click(screen.getByRole("option", { name: "a" }));
      scrollIntoView.mockClear();
      await user.click(screen.getByRole("option", { name: "d" }));
      expect((screen.getByRole("option", { name: "b" }) as HTMLButtonElement).disabled).toBe(true);
      expect(scrollIntoView).not.toHaveBeenCalled();
    } finally {
      Reflect.deleteProperty(Element.prototype, "scrollIntoView");
    }
  });

  it('search="trigger": 퇴장 중에 이어서 친 글자는 지우지 않고, 화살표로 다시 열면 검색어를 비운다', async () => {
    const user = userEvent.setup();
    render(
      <MultiSelect.Root search="trigger">
        <MultiSelect.Trigger aria-label="담당자" />
        <MultiSelect.Content style={{ animationDuration: "10s" }}>
          <MultiSelect.Option value="kim">김철수</MultiSelect.Option>
          <MultiSelect.Option value="lee">이영희</MultiSelect.Option>
        </MultiSelect.Content>
      </MultiSelect.Root>,
    );
    const input = screen.getByRole("combobox") as HTMLInputElement;
    await user.type(input, "김{Escape}철");
    expect(input.value).toBe("김철");
    expect(input.getAttribute("aria-expanded")).toBe("true");
    await user.keyboard("{Escape}{ArrowDown}");
    expect(input.value).toBe("");
    expect(screen.getAllByRole("option")).toHaveLength(2);
  });

  it('바깥 fieldset이 꺼지면 search="trigger"의 빈 자리를 눌러도 열리지 않는다', async () => {
    const user = userEvent.setup();
    const ui = (disabled: boolean) => (
      <fieldset disabled={disabled}>
        <Searchable search="trigger" />
      </fieldset>
    );
    const { rerender } = render(ui(true));
    const box = screen.getByRole("combobox").parentElement as HTMLElement;
    // 브라우저는 꺼진 fieldset 안의 div에도 클릭을 보내지만 user-event는 보내지 않는다.
    fireEvent.click(box);
    expect(screen.queryByRole("listbox")).toBeNull();
    rerender(ui(false));
    await user.click(box);
    expect(screen.getByRole("listbox")).toBeTruthy();
  });
});
