import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { TextLink } from "./TextLink";

it("기본은 글 속 링크이고, 화살표를 주면 홀로 선 링크가 된다", () => {
  render(
    <>
      <TextLink href="/a">안내</TextLink>
      <TextLink href="/b" arrow="back">
        주문
      </TextLink>
      <TextLink href="/c" arrow="forward" variant="inline">
        모두
      </TextLink>
    </>,
  );
  expect(screen.getByRole("link", { name: "안내" }).className).toContain("variant_inline");
  const back = screen.getByRole("link", { name: "주문" });
  expect(back.className).toContain("variant_standalone");
  expect(back.firstElementChild?.tagName).toBe("svg");
  const forward = screen.getByRole("link", { name: "모두" });
  expect(forward.className).toContain("variant_inline");
  expect(forward.lastElementChild?.tagName).toBe("svg");
});

it("asChild는 자식 요소를 그대로 두고 모양과 화살표만 얹는다", () => {
  render(
    <TextLink asChild arrow="forward">
      <button type="button">창 열기</button>
    </TextLink>,
  );
  const button = screen.getByRole("button", { name: "창 열기" });
  expect(button.className).toContain("dds-text-link");
  expect(button.querySelectorAll("svg")).toHaveLength(1);
});
