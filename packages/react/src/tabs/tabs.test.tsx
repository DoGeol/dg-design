import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Tabs } from "./Tabs";

function Basic(props: React.ComponentProps<typeof Tabs.Root> = {}) {
  return (
    <Tabs.Root defaultValue="one" {...props}>
      <Tabs.List>
        <Tabs.Trigger value="one">첫째</Tabs.Trigger>
        <Tabs.Trigger value="two">둘째</Tabs.Trigger>
        <Tabs.Trigger value="three">셋째</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="one">첫째 패널</Tabs.Content>
      <Tabs.Content value="two">
        <label htmlFor="memo">메모</label>
        <input id="memo" />
      </Tabs.Content>
      <Tabs.Content value="three">셋째 패널</Tabs.Content>
    </Tabs.Root>
  );
}

const tab = (name: string) => screen.getByRole("tab", { name });
const selected = (name: string) => tab(name).getAttribute("aria-selected");
/** hidden 패널은 접근성 트리에서 빠지므로 보이는 패널만 돌아온다. */
const visiblePanel = () => screen.getByRole("tabpanel");
const memo = () => screen.getByLabelText("메모") as HTMLInputElement;

describe("Tabs 키보드", () => {
  it("화살표로 포커스가 옮겨지는 즉시 그 탭이 활성화된다(automatic)", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Basic onValueChange={onValueChange} />);

    await user.click(tab("첫째"));
    expect(visiblePanel().textContent).toBe("첫째 패널");

    await user.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(tab("둘째"));
    expect(selected("둘째")).toBe("true");
    expect(onValueChange).toHaveBeenLastCalledWith("two");

    await user.keyboard("{ArrowLeft}");
    expect(selected("첫째")).toBe("true");
    expect(visiblePanel().textContent).toBe("첫째 패널");
  });

  it("Home/End로 처음·끝 탭이 활성화된다", async () => {
    const user = userEvent.setup();
    render(<Basic defaultValue="two" />);

    await user.click(tab("둘째"));
    await user.keyboard("{End}");
    expect(selected("셋째")).toBe("true");

    await user.keyboard("{Home}");
    expect(selected("첫째")).toBe("true");
    expect(visiblePanel().textContent).toBe("첫째 패널");
  });

  it("양 끝에서 순환한다", async () => {
    const user = userEvent.setup();
    render(<Basic defaultValue="three" />);

    await user.click(tab("셋째"));
    await user.keyboard("{ArrowRight}");
    expect(selected("첫째")).toBe("true");

    await user.keyboard("{ArrowLeft}");
    expect(selected("셋째")).toBe("true");
  });

  it("disabled 탭은 화살표 이동에서 건너뛴다", async () => {
    const user = userEvent.setup();
    render(
      <Tabs.Root defaultValue="one">
        <Tabs.List>
          <Tabs.Trigger value="one">첫째</Tabs.Trigger>
          <Tabs.Trigger value="two" disabled>
            둘째
          </Tabs.Trigger>
          <Tabs.Trigger value="three">셋째</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="one">첫째 패널</Tabs.Content>
        <Tabs.Content value="two">둘째 패널</Tabs.Content>
        <Tabs.Content value="three">셋째 패널</Tabs.Content>
      </Tabs.Root>,
    );

    await user.click(tab("첫째"));
    await user.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(tab("셋째"));
    expect(selected("둘째")).toBe("false");
    expect(visiblePanel().textContent).toBe("셋째 패널");
  });
});

describe("Tabs 상태", () => {
  it("controlled: value가 진실이고 undefined로 되돌리면 선택이 사라진다", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(<Basic value="one" onValueChange={onValueChange} />);

    await user.click(tab("둘째"));
    expect(onValueChange).toHaveBeenCalledWith("two");
    expect(visiblePanel().textContent).toBe("첫째 패널");

    rerender(<Basic value={undefined} onValueChange={onValueChange} />);
    expect(screen.queryAllByRole("tabpanel")).toHaveLength(0);
    for (const name of ["첫째", "둘째", "셋째"]) expect(selected(name)).toBe("false");
  });

  it("비활성 패널은 hidden으로 남아 내부 입력 값이 보존된다", async () => {
    const user = userEvent.setup();
    render(<Basic />);

    await user.click(tab("둘째"));
    await user.type(memo(), "초안");
    expect(memo().value).toBe("초안");

    await user.click(tab("첫째"));
    expect(memo().value).toBe("초안");
    expect(memo().closest("[role='tabpanel']")?.hasAttribute("hidden")).toBe(true);
  });
});

describe("Tabs 접근성", () => {
  it("tab/tablist/tabpanel과 selected·controls·labelledby가 배선된다", () => {
    render(<Basic />);

    expect(screen.getByRole("tablist").getAttribute("aria-orientation")).toBe("horizontal");
    expect(screen.getAllByRole("tab")).toHaveLength(3);

    const active = tab("첫째");
    const panel = visiblePanel();
    expect(active.getAttribute("aria-selected")).toBe("true");
    expect(active.getAttribute("aria-controls")).toBe(panel.id);
    expect(panel.getAttribute("aria-labelledby")).toBe(active.id);
    expect(panel.getAttribute("tabindex")).toBe("0");
  });

  it("roving tabindex: 활성 탭만 tab stop이다", () => {
    render(<Basic />);

    expect(tab("첫째").getAttribute("tabindex")).toBe("0");
    expect(tab("둘째").getAttribute("tabindex")).toBe("-1");
    expect(tab("셋째").getAttribute("tabindex")).toBe("-1");
  });

  it("Content의 tabIndex를 -1로 전달하면 tabpanel의 tabindex가 -1이 된다", () => {
    render(
      <Tabs.Root defaultValue="one">
        <Tabs.List>
          <Tabs.Trigger value="one">첫째</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="one" tabIndex={-1}>
          첫째 패널
        </Tabs.Content>
      </Tabs.Root>,
    );

    expect(visiblePanel().getAttribute("tabindex")).toBe("-1");
  });
});

/** 실제 프레임·좌표는 jsdom이 판정할 수 없어 브라우저 기능 테스트가 맡는다 — 배선만 본다. */
describe("Tabs 활성 밑줄", () => {
  const list = () => screen.getByRole("tablist");

  it("List 안에 장식 밑줄을 두고, 측정 전에는 Trigger 밑줄 fallback을 유지한다", () => {
    render(<Basic />);

    const indicator = list().querySelector(".dds-tabs__indicator");
    expect(indicator).not.toBeNull();
    expect(indicator?.getAttribute("aria-hidden")).toBe("true");
    // jsdom은 레이아웃이 없어 rect가 0이다 — 자리를 못 잡았으니 fallback이 남아야 한다.
    expect(list().hasAttribute("data-indicator")).toBe(false);
  });

  it("밑줄을 넣어도 Trigger 순서와 접근성 배선은 그대로다", () => {
    render(<Basic />);

    expect(list().firstElementChild?.classList.contains("dds-tabs__indicator")).toBe(true);
    expect(screen.getAllByRole("tab").map((el) => el.textContent)).toEqual([
      "첫째",
      "둘째",
      "셋째",
    ]);
    expect(list().getAttribute("aria-orientation")).toBe("horizontal");
  });

  it("motion prop은 DOM에 새지 않는다", () => {
    render(<Basic motion="none" />);
    expect(list().parentElement?.hasAttribute("motion")).toBe(false);
  });

  it("List의 사용자 핸들러를 보존하고 화살표 이동도 그대로다", async () => {
    const user = userEvent.setup();
    const onPointerDown = vi.fn();
    const onClick = vi.fn();
    const onKeyDown = vi.fn();
    render(
      <Tabs.Root defaultValue="one">
        <Tabs.List onPointerDown={onPointerDown} onClick={onClick} onKeyDown={onKeyDown}>
          <Tabs.Trigger value="one">첫째</Tabs.Trigger>
          <Tabs.Trigger value="two">둘째</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="one">첫째 패널</Tabs.Content>
        <Tabs.Content value="two">둘째 패널</Tabs.Content>
      </Tabs.Root>,
    );

    await user.click(tab("둘째"));
    expect(onPointerDown).toHaveBeenCalled();
    expect(onClick).toHaveBeenCalled();
    expect(selected("둘째")).toBe("true");

    await user.keyboard("{ArrowLeft}");
    expect(onKeyDown).toHaveBeenCalled();
    expect(selected("첫째")).toBe("true");
    expect(document.activeElement).toBe(tab("첫째"));
  });
});

describe("Tabs responsive", () => {
  let matchMediaListeners: Array<(event: { matches: boolean }) => void> = [];
  let currentMatches = false;

  beforeEach(() => {
    matchMediaListeners = [];
    currentMatches = false;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: currentMatches,
      media: query,
      onchange: null,
      addListener: vi.fn((fn) => matchMediaListeners.push(fn)),
      removeListener: vi.fn(),
      addEventListener: vi.fn((_, fn) => matchMediaListeners.push(fn)),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  });

  it("responsive prop이 지정되면 data-responsive와 --dds-tabs-breakpoint가 지정된다", () => {
    render(<Basic responsive={768} />);
    const root = screen.getByRole("tablist").parentElement!;
    expect(root.hasAttribute("data-responsive")).toBe(true);
    expect(root.style.getPropertyValue("--dds-tabs-breakpoint")).toBe("768px");
  });

  it("wide 화면(matches: true)이면 Root에 data-wide가 붙고 모든 Content의 hidden이 제거된다", () => {
    currentMatches = true;
    render(<Basic responsive={768} defaultValue="one" />);

    const root = screen.getByRole("tablist").parentElement!;
    expect(root.hasAttribute("data-wide")).toBe(true);

    // wide에서는 List가 숨어 트리거가 없으므로 role="tabpanel"이 아니다 — 클래스로 찾는다.
    const panels = document.querySelectorAll(".dds-tabs__content");
    expect(panels).toHaveLength(3);
    for (const p of panels) {
      expect(p.hasAttribute("hidden")).toBe(false);
    }
  });

  it("미디어쿼리 change 이벤트로 wide가 되면 hidden이 제거된다", async () => {
    const { act } = await import("@testing-library/react");
    currentMatches = false;
    render(<Basic responsive={768} defaultValue="one" />);

    expect(screen.getByText("첫째 패널").hasAttribute("hidden")).toBe(false);
    expect(screen.getByText("메모").closest("[role='tabpanel']")?.hasAttribute("hidden")).toBe(true);

    act(() => {
      for (const listener of matchMediaListeners) {
        listener({ matches: true });
      }
    });

    const root = screen.getByRole("tablist").parentElement!;
    expect(root.hasAttribute("data-wide")).toBe(true);
    const panelsAfter = document.querySelectorAll(".dds-tabs__content");
    expect(panelsAfter).toHaveLength(3);
    for (const p of panelsAfter) {
      expect(p.hasAttribute("hidden")).toBe(false);
    }
  });

  it("wide 모드에서 Content는 role·aria-labelledby·data-state·기본 tabIndex를 떼어 고아 tabpanel을 만들지 않는다", () => {
    currentMatches = true;
    render(<Basic responsive={768} defaultValue="one" />);

    expect(screen.queryAllByRole("tabpanel")).toHaveLength(0);
    const content = screen.getByText("첫째 패널");
    expect(content.hasAttribute("role")).toBe(false);
    expect(content.hasAttribute("aria-labelledby")).toBe(false);
    expect(content.hasAttribute("data-state")).toBe(false);
    expect(content.hasAttribute("tabindex")).toBe(false);
  });

  it("wide 모드에서는 밑줄을 자리잡지 않는다(List가 숨겨져 잴 수 없다)", () => {
    currentMatches = true;
    render(<Basic responsive={768} defaultValue="one" />);

    expect(screen.getByRole("tablist", { hidden: true }).hasAttribute("data-indicator")).toBe(
      false,
    );
  });

  it("wide 모드에서도 소비자가 명시한 tabIndex는 그대로 붙는다", () => {
    currentMatches = true;
    render(
      <Tabs.Root defaultValue="one" responsive={768}>
        <Tabs.List>
          <Tabs.Trigger value="one">첫째</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="one" tabIndex={-1}>
          첫째 패널
        </Tabs.Content>
      </Tabs.Root>,
    );

    expect(screen.getByText("첫째 패널").getAttribute("tabindex")).toBe("-1");
  });
});

describe("Tabs size", () => {
  it("Root size가 Trigger 클래스로 내려가고 기본은 클래스가 없다", () => {
    const { rerender } = render(<Basic />);
    expect(tab("첫째").className).not.toContain("dds-tabs__trigger--size_small");
    rerender(<Basic size="small" />);
    expect(tab("첫째").className).toContain("dds-tabs__trigger--size_small");
  });

  it("value가 어느 탭과도 안 맞으면 첫 활성 탭 하나만 tab stop이다", () => {
    render(<Basic defaultValue="typo" />);
    expect(tab("첫째").getAttribute("tabindex")).toBe("0");
    expect(tab("둘째").getAttribute("tabindex")).toBe("-1");
    expect(tab("셋째").getAttribute("tabindex")).toBe("-1");
  });

  it("선택된 탭이 disabled면 첫 활성 탭으로 Tab 진입한다", async () => {
    const user = userEvent.setup();
    render(
      <Tabs.Root defaultValue="one">
        <Tabs.List>
          <Tabs.Trigger value="one" disabled>
            첫째
          </Tabs.Trigger>
          <Tabs.Trigger value="two">둘째</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="one">첫째 패널</Tabs.Content>
        <Tabs.Content value="two">둘째 패널</Tabs.Content>
      </Tabs.Root>,
    );

    await user.tab();
    expect(document.activeElement).toBe(tab("둘째"));
    expect(selected("둘째")).toBe("true");
  });

  it("공백이 든 value도 tabpanel의 aria-labelledby가 id 하나를 가리킨다", () => {
    render(
      <Tabs.Root defaultValue="my tab">
        <Tabs.List>
          <Tabs.Trigger value="my tab">내 탭</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="my tab">내 패널</Tabs.Content>
      </Tabs.Root>,
    );
    const labelledBy = visiblePanel().getAttribute("aria-labelledby") ?? "";
    expect(labelledBy).not.toMatch(/\s/);
    expect(document.getElementById(labelledBy)).toBe(tab("내 탭"));
    expect(tab("내 탭").getAttribute("aria-controls")).toBe(visiblePanel().id);
  });
});

describe("Tabs 가로 스크롤", () => {
  it("선택이 바뀌면 목록의 scrollLeft만 맞추고 scrollIntoView는 부르지 않는다", async () => {
    const user = userEvent.setup();
    // jsdom은 레이아웃이 없다 — 폭 200 목록 안 80짜리 탭 셋을 흉내 낸다.
    const offsetLeft = vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) {
      return Math.max(0, ["첫째", "둘째", "셋째"].indexOf(this.textContent ?? "")) * 80;
    });
    const offsetWidth = vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(80);
    const clientWidth = vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(200);
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    function Controlled() {
      const [value, setValue] = React.useState("one");
      return (
        <>
          <Basic value={value} onValueChange={setValue} />
          <button type="button" onClick={() => setValue("three")}>
            셋째로
          </button>
          <button type="button" onClick={() => setValue("two")}>
            둘째로
          </button>
        </>
      );
    }
    render(<Controlled />);
    const list = screen.getByRole("tablist");
    // 실제 브라우저가 0으로 자르는 음수를 jsdom은 그대로 둔다.
    list.scrollLeft = 0;
    await user.click(screen.getByRole("button", { name: "셋째로" }));
    expect(list.scrollLeft).toBe(72);
    await user.click(screen.getByRole("button", { name: "둘째로" }));
    expect(list.scrollLeft).toBe(48);
    expect(scrollIntoView).not.toHaveBeenCalled();
    for (const spy of [offsetLeft, offsetWidth, clientWidth]) spy.mockRestore();
    Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  });
});
