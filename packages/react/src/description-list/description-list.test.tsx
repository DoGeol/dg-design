import { render, screen } from "@testing-library/react";
import * as React from "react";
import { describe, expect, it } from "vitest";

import { DescriptionList, DescriptionListItem, DescriptionListRoot } from "./DescriptionList";

describe("DescriptionList", () => {
  it("이름과 값을 dt·dd로 짝지어 그린다", () => {
    render(
      <DescriptionList.Root aria-label="주문">
        <DescriptionList.Item label="결제 수단">카드</DescriptionList.Item>
        <DescriptionList.Item label="회원">
          <a href="/members/1">김도경</a>
        </DescriptionList.Item>
      </DescriptionList.Root>,
    );
    expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual(["결제 수단", "회원"]);
    const [card, member] = screen.getAllByRole("definition");
    expect(card!.textContent).toBe("카드");
    expect(member!.contains(screen.getByRole("link", { name: "김도경" }))).toBe(true);
    expect(card!.parentElement!.parentElement!.tagName).toBe("DL");
  });

  it("layout은 클래스로만 나가고 ref·className·속성을 그대로 받는다", () => {
    const root = React.createRef<HTMLDListElement>();
    const item = React.createRef<HTMLDivElement>();
    render(
      <DescriptionListRoot ref={root} layout="stacked" className="mine" data-x="1">
        <DescriptionListItem ref={item} label="가입일" className="row" title="서울 시각">
          2026년 11월 1일
        </DescriptionListItem>
      </DescriptionListRoot>,
    );
    expect(root.current!.className).toBe("dds-description-list dds-description-list--layout_stacked mine");
    expect(root.current!.hasAttribute("layout")).toBe(false);
    expect(root.current!.dataset.x).toBe("1");
    expect(item.current!.classList.contains("row")).toBe(true);
    expect(item.current!.title).toBe("서울 시각");
  });
});
