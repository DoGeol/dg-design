import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it } from "vitest";

import { Popover } from "../popover/Popover";
import { Select } from "../select/Select";
import { TextField } from "../text-field/TextField";
import { Tooltip } from "../tooltip/Tooltip";
import { PropertyField } from "./PropertyField";

function PublishSettings({ timeError }: { timeError?: string }) {
  return (
    <PropertyField.Group aria-label="발행 설정">
      <PropertyField.Root>
        <PropertyField.Label>공개 범위</PropertyField.Label>
        <Select.Root defaultValue="link">
          <Select.Trigger />
          <Select.Content>
            <Select.Option value="public">전체 공개</Select.Option>
            <Select.Option value="link">링크가 있는 사람</Select.Option>
          </Select.Content>
        </Select.Root>
      </PropertyField.Root>
      <PropertyField.Root>
        <PropertyField.Label>발행 시각</PropertyField.Label>
        <Popover.Root>
          <Popover.Trigger asChild>
            <PropertyField.Trigger placeholder="선택">{timeError ? undefined : "10월 9일 09:00"}</PropertyField.Trigger>
          </Popover.Trigger>
          <Popover.Content aria-label="발행 시각 고르기">달력</Popover.Content>
        </Popover.Root>
        <PropertyField.Description>예약 발행은 한국 시간 기준</PropertyField.Description>
        {timeError && <PropertyField.ErrorMessage>{timeError}</PropertyField.ErrorMessage>}
      </PropertyField.Root>
    </PropertyField.Group>
  );
}

describe("PropertyField", () => {
  it("Group은 이름 있는 group이다", () => {
    render(<PublishSettings />);
    expect(screen.getByRole("group", { name: "발행 설정" })).toBeTruthy();
  });

  it("Select형: 라벨이 combobox 이름이고 라벨을 누르면 열린다", async () => {
    const user = userEvent.setup();
    render(<PublishSettings />);
    const combobox = screen.getByRole("combobox", { name: "공개 범위" });
    await user.click(screen.getByText("공개 범위"));
    expect(combobox.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("listbox")).toBeTruthy();
  });

  it("Popover형: 이름은 라벨 + 현재 값이고 라벨을 누르면 열린다", async () => {
    const user = userEvent.setup();
    render(<PublishSettings />);
    const trigger = screen.getByRole("button", { name: "발행 시각 10월 9일 09:00" });
    await user.click(screen.getByText("발행 시각"));
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("group", { name: "발행 시각 고르기" })).toBeTruthy();
  });

  it("값이 없으면 placeholder를 보이고 이름에도 넣는다", () => {
    render(<PublishSettings timeError="발행 시각을 고르세요" />);
    expect(screen.getByRole("button", { name: "발행 시각 선택" })).toBeTruthy();
  });

  it("ErrorMessage가 있으면 트리거가 aria-invalid이고 설명과 오류가 describedby에 잇는다", () => {
    render(<PublishSettings timeError="발행 시각을 고르세요" />);
    const trigger = screen.getByRole("button", { name: /발행 시각/ });
    expect(trigger.getAttribute("aria-invalid")).toBe("true");
    const described = trigger.getAttribute("aria-describedby")?.split(" ") ?? [];
    const texts = described.map((id) => document.getElementById(id)?.textContent);
    expect(texts).toEqual(expect.arrayContaining(["예약 발행은 한국 시간 기준", "발행 시각을 고르세요"]));
  });

  it("값이 빈 문자열이어도 placeholder를 보인다", () => {
    render(<PropertyField.Trigger placeholder="선택">{""}</PropertyField.Trigger>);
    expect(screen.getByText("선택").hasAttribute("data-placeholder")).toBe(true);
  });

  it("Trigger에 직접 준 aria-describedby는 Field 오류와 합쳐지고, 닫힌 Tooltip이 덮지 않는다", () => {
    render(
      <PropertyField.Root>
        <PropertyField.Label>발행 시각</PropertyField.Label>
        <PropertyField.Trigger aria-describedby="hint">바로</PropertyField.Trigger>
        <Tooltip.Root>
          <Tooltip.Trigger asChild>
            <PropertyField.Trigger>나중</PropertyField.Trigger>
          </Tooltip.Trigger>
          <Tooltip.Content>도움말</Tooltip.Content>
        </Tooltip.Root>
        <PropertyField.ErrorMessage id="err">고르세요</PropertyField.ErrorMessage>
      </PropertyField.Root>,
    );
    const [direct, wrapped] = screen.getAllByRole("button");
    expect(direct?.getAttribute("aria-describedby")).toBe("err hint");
    expect(wrapped?.getAttribute("aria-describedby")).toBe("err");
  });

  it.each([undefined, "publish-at"])("창 안 입력에 id가 있어도 라벨은 트리거(id=%s)를 가리킨다", async (id) => {
    const user = userEvent.setup();
    render(
      <PropertyField.Root>
        <PropertyField.Label>발행 시각</PropertyField.Label>
        <Popover.Root>
          <Popover.Trigger asChild>
            <PropertyField.Trigger id={id}>바로</PropertyField.Trigger>
          </Popover.Trigger>
          <Popover.Content>
            <TextField id="custom-time" aria-label="시각" />
          </Popover.Content>
        </Popover.Root>
      </PropertyField.Root>,
    );
    const trigger = screen.getByRole("button", { name: "발행 시각 바로" });
    const label = screen.getByText<HTMLLabelElement>("발행 시각");
    if (id) expect(trigger.id).toBe(id);
    expect(label.htmlFor).toBe(trigger.id);
    await user.click(label);
    expect(screen.getByRole("textbox", { name: "시각" }).id).toBe("custom-time");
    expect(label.htmlFor).toBe(trigger.id);
  });

  it("Root의 required는 라벨에 필수 표시를 붙인다", () => {
    render(
      <PropertyField.Root required>
        <PropertyField.Label>발행 시각</PropertyField.Label>
        <PropertyField.Trigger>바로</PropertyField.Trigger>
      </PropertyField.Root>,
    );
    expect(screen.getByText("발행 시각").textContent).toBe("발행 시각*");
  });

  it("Select형도 ErrorMessage로 aria-invalid가 된다", () => {
    render(
      <PropertyField.Root>
        <PropertyField.Label>카테고리</PropertyField.Label>
        <Select.Root>
          <Select.Trigger placeholder="선택" />
          <Select.Content>
            <Select.Option value="a">디자인</Select.Option>
          </Select.Content>
        </Select.Root>
        <PropertyField.ErrorMessage>카테고리를 고르세요</PropertyField.ErrorMessage>
      </PropertyField.Root>,
    );
    expect(screen.getByRole("combobox", { name: "카테고리" }).getAttribute("aria-invalid")).toBe("true");
  });
});
