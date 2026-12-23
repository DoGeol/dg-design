import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { Checkbox } from "../checkbox/Checkbox";
import { Popover } from "../popover/Popover";
import { PropertyField } from "../property-field/PropertyField";
import { RadioGroup } from "../radio-group/RadioGroup";
import { Select } from "../select/Select";
import { Switch } from "../switch/Switch";
import { TextField } from "../text-field/TextField";
import { Field } from "./Field";

const group = (name: string) => screen.getByRole("group", { name });

describe("Field.Set", () => {
  it("이름은 legend 글자고, 설명·오류·소비자 값을 describedby에 모은다", () => {
    const tree = (error: boolean) => (
      <Field.Set aria-describedby="more">
        <Field.Legend>이메일 알림</Field.Legend>
        <Field.Description id="help">받을 알림을 고르세요.</Field.Description>
        <Checkbox>새 댓글</Checkbox>
        {error ? <Field.ErrorMessage id="error">하나 이상 고르세요.</Field.ErrorMessage> : null}
      </Field.Set>
    );
    const { rerender } = render(tree(true));
    expect(group("이메일 알림").tagName).toBe("FIELDSET");
    expect(group("이메일 알림").getAttribute("aria-describedby")).toBe("help error more");
    expect(group("이메일 알림").hasAttribute("aria-invalid")).toBe(false);

    // 그룹 오류는 안쪽 컨트롤을 오류로 만들지 않는다.
    const checkbox = screen.getByRole("checkbox", { name: "새 댓글" });
    expect(checkbox.getAttribute("aria-invalid")).not.toBe("true");
    expect(checkbox.hasAttribute("aria-describedby")).toBe(false);

    rerender(tree(false));
    expect(group("이메일 알림").getAttribute("aria-describedby")).toBe("help more");
  });

  it("서버 HTML에도 legend가 첫 자식이다", () => {
    const html = renderToString(
      <Field.Set>
        <Field.Legend>이메일 알림</Field.Legend>
        <Checkbox>새 댓글</Checkbox>
      </Field.Set>,
    );
    expect(html).toMatch(/^<fieldset class="dds-field-set"><legend class="dds-field-set__legend">이메일 알림<\/legend>/);
  });

  it("안쪽 Field.Root와 Popover의 설명·오류는 묶음에 걸리지 않는다", () => {
    render(
      <Field.Set>
        <Field.Legend>공개 설정</Field.Legend>
        <Field.Root>
          <Switch>검색 허용</Switch>
          <Field.ErrorMessage id="inner-error">켤 수 없습니다.</Field.ErrorMessage>
        </Field.Root>
        <Popover.Root defaultOpen>
          <Popover.Trigger>도움말</Popover.Trigger>
          <Popover.Content aria-label="도움말">
            <Field.Description>팝오버 설명</Field.Description>
          </Popover.Content>
        </Popover.Root>
      </Field.Set>,
    );
    expect(screen.getByText("팝오버 설명")).toBeTruthy();
    expect(group("공개 설정").hasAttribute("aria-describedby")).toBe(false);
    expect(screen.getByRole("switch", { name: "검색 허용" }).getAttribute("aria-describedby")).toBe("inner-error");
  });

  it("바로 아래 둔 컨트롤들은 id를 나눠 갖지 않는다 — Field.Root 안에 넣어도 같다", () => {
    render(
      <Field.Root required>
        <Field.Label>주소</Field.Label>
        <Field.Set>
          <Field.Legend>주소</Field.Legend>
          <TextField id="street" aria-label="도로명" />
          <TextField aria-label="상세" />
          <PropertyField.Trigger>서울</PropertyField.Trigger>
        </Field.Set>
      </Field.Root>,
    );
    const inputs = [...screen.getAllByRole<HTMLInputElement>("textbox"), screen.getByRole("button", { name: "서울" })];
    expect(new Set(inputs.map((input) => input.id)).size).toBe(3);
    expect(screen.getByRole("button", { name: "서울" }).hasAttribute("aria-labelledby")).toBe(false);
    // 바깥 Label은 묶음 안의 컨트롤을 자기 것으로 삼지 않는다.
    expect((screen.getByRole<HTMLInputElement>("textbox", { name: "도로명" }).labels ?? []).length).toBe(0);
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "상세" }).required).toBe(false);
  });

  it("disabled면 안쪽 컨트롤이 바뀌지 않고 폼 값에서 빠지며, 풀면 되살아난다", async () => {
    const user = userEvent.setup();
    const tree = (disabled: boolean) => (
      <form data-testid="form">
        <Field.Set disabled={disabled}>
          <Field.Legend>설정</Field.Legend>
          <Checkbox name="check" value="on">확인</Checkbox>
          <Switch name="switch">스위치</Switch>
          <TextField name="text" aria-label="글자" defaultValue="a" />
          <RadioGroup.Root name="radio" defaultValue="1" aria-label="라디오">
            <RadioGroup.Item value="1">일</RadioGroup.Item>
            <RadioGroup.Item value="2">이</RadioGroup.Item>
          </RadioGroup.Root>
          <Select.Root name="select" defaultValue="x">
            <Select.Trigger aria-label="선택" />
            <Select.Content>
              <Select.Option value="x">엑스</Select.Option>
              <Select.Option value="y">와이</Select.Option>
            </Select.Content>
          </Select.Root>
        </Field.Set>
      </form>
    );
    const { rerender } = render(tree(true));
    const values = () => Object.fromEntries(new FormData(screen.getByTestId<HTMLFormElement>("form")));
    const press = async () => {
      await user.click(screen.getByRole("checkbox"));
      await user.click(screen.getByRole("switch"));
      await user.type(screen.getByRole("textbox"), "b");
      await user.click(screen.getByRole("radio", { name: "이" }));
      await user.click(screen.getByRole("combobox", { name: /선택/ }));
    };
    await press();
    expect(values()).toEqual({});
    expect(screen.queryByRole("listbox")).toBeNull();

    rerender(tree(false));
    expect(values()).toEqual({ text: "a", radio: "1", select: "x" });
    await press();
    await user.click(screen.getByRole("option", { name: "와이" }));
    expect(values()).toEqual({ check: "on", switch: "on", text: "ab", radio: "2", select: "y" });
  });

  it("소비자가 준 ref·className·속성을 그대로 넘긴다", () => {
    const setRef = React.createRef<HTMLFieldSetElement>();
    const legendRef = React.createRef<HTMLLegendElement>();
    const error = vi.spyOn(console, "error");
    render(
      <Field.Set ref={setRef} className="mine" name="address" aria-label="다른 이름">
        <Field.Legend ref={legendRef} className="title" id="legend">주소</Field.Legend>
      </Field.Set>,
    );
    expect(setRef.current).toBe(group("다른 이름"));
    expect(setRef.current?.className).toBe("dds-field-set mine");
    expect(setRef.current?.name).toBe("address");
    expect(legendRef.current?.className).toBe("dds-field-set__legend title");
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});
