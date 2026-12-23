import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  Button,
  Checkbox,
  Chip,
  Field,
  MultiSelect,
  RadioGroup,
  Switch,
  TextField,
} from "@dg-design/react";
import * as React from "react";

const meta = { title: "Field" } satisfies Meta;

export default meta;

const column = { display: "flex", flexDirection: "column", gap: 32, padding: 24, maxWidth: 360 } satisfies React.CSSProperties;

function SetDemoView() {
  const [error, setError] = React.useState(false);
  return (
    <div style={column}>
      <Field.Set>
        <Field.Legend>이메일 알림</Field.Legend>
        <Field.Description>받을 알림을 고르세요.</Field.Description>
        <Checkbox name="alerts" value="comment">새 댓글</Checkbox>
        <Checkbox name="alerts" value="release">배포 완료</Checkbox>
        {error ? <Field.ErrorMessage>하나 이상 고르세요.</Field.ErrorMessage> : null}
      </Field.Set>
      <Button intent="neutral" variant="weak" onClick={() => setError((on) => !on)}>
        그룹 오류 토글
      </Button>

      <Field.Set>
        <Field.Legend>공개 설정</Field.Legend>
        <Field.Root>
          <Switch>검색 허용</Switch>
          <Field.Description>검색 엔진에 글이 나옵니다.</Field.Description>
        </Field.Root>
        <Field.Root>
          <Switch>댓글 허용</Switch>
          <Field.Description>로그인한 사람만 댓글을 답니다.</Field.Description>
        </Field.Root>
      </Field.Set>

      <div data-testid="narrow" style={{ width: 200 }}>
        <Field.Set>
          <Field.Legend>세금계산서를 받을 사업장 주소와 담당자 연락처 https://example.com/very-long-address</Field.Legend>
          <Field.Root>
            <Field.Label>도로명 주소</Field.Label>
            <TextField name="street" />
          </Field.Root>
          <Field.Root>
            <Field.Label>상세 주소</Field.Label>
            <TextField name="detail" />
          </Field.Root>
        </Field.Set>
      </div>
    </div>
  );
}

/** 컨트롤 여러 개를 묶는 Field.Set + Field.Legend. 오류는 묶음의 글자로만 보이고 안쪽 컨트롤은 그대로다. */
export const SetDemo: StoryObj<typeof meta> = {
  name: "Set demo",
  render: () => <SetDemoView />,
};

/** 왼쪽은 Field.Set의 disabled, 오른쪽은 컨트롤마다 준 disabled. 두 쪽이 같은 모양이어야 한다. */
function SetDisabledDemoView() {
  const [locked, setLocked] = React.useState(false);
  const controls = (disabled?: boolean) => (
    <>
      <TextField aria-label="이름" defaultValue="편도걸" disabled={disabled} />
      <Checkbox defaultChecked disabled={disabled}>새 댓글</Checkbox>
      <div>
        <Chip onRemove={() => {}} removeLabel="디자인 제거" disabled={disabled}>디자인</Chip>
      </div>
      <RadioGroup.Root variant="segmented" defaultValue="day" aria-label="기간" disabled={disabled}>
        <RadioGroup.Item value="day">일</RadioGroup.Item>
        <RadioGroup.Item value="week">주</RadioGroup.Item>
      </RadioGroup.Root>
      <MultiSelect.Root search="trigger" searchProps={{ "aria-label": "기술" }} disabled={disabled} defaultValue={["react"]}>
        <MultiSelect.Trigger />
        <MultiSelect.Content>
          <MultiSelect.Option value="react">React</MultiSelect.Option>
          <MultiSelect.Option value="vue">Vue</MultiSelect.Option>
        </MultiSelect.Content>
      </MultiSelect.Root>
    </>
  );
  return (
    <div style={{ padding: 24, display: "grid", gap: 16, justifyItems: "start" }}>
      <Button intent="neutral" variant="weak" onClick={() => setLocked((on) => !on)}>
        잠금 토글
      </Button>
      <div style={{ display: "grid", gridTemplateColumns: "240px 240px", gap: 32 }}>
        <Field.Set data-testid="set" disabled={locked}>
          <Field.Legend>Field.Set disabled</Field.Legend>
          {controls()}
        </Field.Set>
        <Field.Set data-testid="each">
          <Field.Legend>컨트롤마다 disabled</Field.Legend>
          {controls(locked)}
        </Field.Set>
      </div>
    </div>
  );
}

export const SetDisabledDemo: StoryObj<typeof meta> = {
  name: "Set disabled demo",
  render: () => <SetDisabledDemoView />,
};
