import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";

import { ContextMenu } from "../context-menu/ContextMenu";
import { Dialog } from "../dialog/Dialog";
import { HoverCard } from "../hover-card/HoverCard";
import { Popover } from "../popover/Popover";
import { Tooltip } from "../tooltip/Tooltip";

const themeOf = (element: HTMLElement) => element.closest("body > div")?.getAttribute("data-dds-theme");

describe("portal이 이어받는 것", () => {
  it.each([
    [
      "Tooltip",
      <Tooltip.Root defaultOpen>
        <Tooltip.Trigger>트리거</Tooltip.Trigger>
        <Tooltip.Content>내용</Tooltip.Content>
      </Tooltip.Root>,
    ],
    [
      "HoverCard",
      <HoverCard.Root defaultOpen>
        <HoverCard.Trigger href="#a">트리거</HoverCard.Trigger>
        <HoverCard.Content>내용</HoverCard.Content>
      </HoverCard.Root>,
    ],
    [
      "ContextMenu",
      <ContextMenu.Root defaultOpen>
        <ContextMenu.Trigger>트리거</ContextMenu.Trigger>
        <ContextMenu.Content>
          <ContextMenu.Item>내용</ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Root>,
    ],
  ])("%s는 처음부터 열려 있어도 트리거 구역의 테마를 따른다", (_name, ui) => {
    render(
      <main>
        <div data-dds-theme="dark">{ui}</div>
      </main>,
    );
    expect(themeOf(screen.getByText("내용"))).toBe("dark");
  });
});

it("ContextMenu 안에서 연 Popover를 눌러도 메뉴가 닫히지 않는다", async () => {
  const onOpenChange = vi.fn();
  render(
    <ContextMenu.Root defaultOpen onOpenChange={onOpenChange}>
      <ContextMenu.Trigger>영역</ContextMenu.Trigger>
      <ContextMenu.Content>
        <ContextMenu.Item>복사</ContextMenu.Item>
        <Popover.Root defaultOpen>
          <Popover.Trigger>더 보기</Popover.Trigger>
          <Popover.Content>
            <p>안쪽 글</p>
          </Popover.Content>
        </Popover.Root>
      </ContextMenu.Content>
    </ContextMenu.Root>,
  );
  await userEvent.click(await screen.findByText("안쪽 글"));
  expect(onOpenChange).not.toHaveBeenCalled();
  await userEvent.click(document.body);
  expect(onOpenChange).toHaveBeenCalledWith(false);
});

it("Safari처럼 트리거를 품은 스크롤 영역이 포커스를 가져도 닫으면 트리거로 돌아간다", async () => {
  render(
    <section tabIndex={0} aria-label="스크롤" onMouseDown={(event) => event.preventDefault()}>
      <Dialog.Root>
        <Dialog.Trigger>열기</Dialog.Trigger>
        <Dialog.Content aria-label="창">
          <Dialog.Close>닫기</Dialog.Close>
        </Dialog.Content>
      </Dialog.Root>
    </section>,
  );
  screen.getByRole("region", { name: "스크롤" }).focus();
  await userEvent.click(screen.getByText("열기"));
  await userEvent.click(await screen.findByRole("button", { name: "닫기" }));
  expect(document.activeElement).toBe(screen.getByText("열기"));
});
