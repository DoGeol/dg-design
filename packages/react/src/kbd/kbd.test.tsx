/// <reference types="vite/client" />

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Button } from "../button/Button";
import { Kbd } from "./Kbd";

describe("Kbd", () => {
  it("kbd 요소로 그리고 ref·className·style·HTML 속성을 넘긴다", () => {
    const ref = React.createRef<HTMLElement>();
    render(
      <Kbd ref={ref} id="save" className="mine" style={{ opacity: 0.9 }}>
        Ctrl+S
      </Kbd>,
    );
    const kbd = screen.getByText("Ctrl+S");
    expect(kbd.tagName).toBe("KBD");
    expect(ref.current).toBe(kbd);
    expect(kbd.id).toBe("save");
    expect(kbd.className).toBe("dds-kbd mine");
    expect(kbd.style.opacity).toBe("0.9");
  });

  it("기본으로 낭독에서 숨기지 않는다 — 단축키 표에서는 키가 내용이다", () => {
    render(<Kbd>Esc</Kbd>);
    expect(screen.getByText("Esc").hasAttribute("aria-hidden")).toBe(false);
  });

  it("role=img와 aria-label로 기호에 이름을 줄 수 있다", () => {
    render(
      <Kbd role="img" aria-label="Command K">
        ⌘K
      </Kbd>,
    );
    expect(screen.getByRole("img", { name: "Command K" }).textContent).toBe("⌘K");
  });

  it("aria-hidden Kbd는 버튼의 접근 이름에 섞이지 않는다", () => {
    render(
      <Button aria-keyshortcuts="Meta+K Control+K">
        찾기 <Kbd aria-hidden>⌘/Ctrl+K</Kbd>
      </Button>,
    );
    const button = screen.getByRole("button", { name: "찾기" });
    expect(button.getAttribute("aria-keyshortcuts")).toBe("Meta+K Control+K");
  });

  it("Tooltip 예제의 단축키는 aria-keyshortcuts로만 알리고 버튼 설명에 겹치지 않는다", async () => {
    // 예제는 rootDir 밖이라 정적 import하면 typecheck가 막는다(skill-examples.test.tsx와 같은 방식).
    const [load] = Object.values(
      import.meta.glob<{ TooltipShortcut: React.ComponentType }>("../../skill-src/kbd.tsx"),
    );
    const { TooltipShortcut } = await load!();
    render(<TooltipShortcut />);
    await userEvent.tab();
    expect((await screen.findByRole("tooltip")).textContent).toBe("선택한 항목 삭제 Delete");
    const button = screen.getByRole("button", { name: "삭제", description: "선택한 항목 삭제" });
    expect(button.getAttribute("aria-keyshortcuts")).toBe("Delete");
  });

  it("서버에서도 받은 글자를 그대로 그린다", () => {
    expect(renderToString(<Kbd>⌘/Ctrl+K</Kbd>)).toBe('<kbd class="dds-kbd">⌘/Ctrl+K</kbd>');
  });
});
