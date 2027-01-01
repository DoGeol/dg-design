import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, Field, PlusIcon, TextArea } from "@dg-design/react";
import * as React from "react";

import { Caption, DensityColumns } from "./new-kinds-frame";

const SIZES = ["xsmall", "small", "medium", "large"] as const;

const meta = {
  title: "TextArea",
  component: TextArea,
  argTypes: {
    size: { control: "radio", options: SIZES },
    disabled: { control: "boolean" },
    readOnly: { control: "boolean" },
    autoResize: { control: "boolean" },
  },
  args: {
    size: "medium",
    placeholder: "자기소개를 입력하세요",
  },
} satisfies Meta<typeof TextArea>;

export default meta;

type Story = StoryObj<typeof meta>;

/** size/disabled/readOnly/autoResize를 컨트롤 패널에서 직접 조작하는 스토리 */
export const Playground: Story = {
  args: { "aria-label": "자기소개" },
};

// TextField.stories.tsx와 동형 — hover·focus는 실제 포인터/포커스가 있어야 하는
// 상호작용 상태라 정적 그리드 셀로는 못 찍는다(포커스는 문서 전체에 하나뿐). 대신
// invalid·disabled·readonly 3종 + 기본을 4셀로 렌더한다(TextField 관례 그대로).
type CellState = "default" | "invalid" | "disabled" | "readonly";
const STATES: CellState[] = ["default", "invalid", "disabled", "readonly"];

/** state(기본/invalid/disabled/readonly) x size(2) 그리드 */
function StateMatrix() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
      {SIZES.map((size) => (
        <section key={size}>
          <h2 style={{ font: "600 14px sans-serif", marginBottom: 12 }}>size: {size}</h2>
          <table style={{ borderCollapse: "collapse" }}>
            <thead>
              <tr>
                {STATES.map((state) => (
                  <th key={state} style={{ font: "500 12px sans-serif", padding: 8, textAlign: "left" }}>
                    {state}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                {STATES.map((state) => (
                  <td key={state} style={{ padding: 8 }}>
                    <TextArea
                      size={size}
                      placeholder="자기소개를 입력하세요"
                      aria-label={`${size} ${state}`}
                      aria-invalid={state === "invalid"}
                      disabled={state === "disabled"}
                      readOnly={state === "readonly"}
                      defaultValue={state === "readonly" ? "고정값" : undefined}
                    />
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </section>
      ))}
      <section style={{ maxWidth: 320 }}>
        <h2 style={{ font: "600 14px sans-serif", marginBottom: 12 }}>showCount</h2>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <TextArea aria-label="maxLength 있음" showCount maxLength={100} defaultValue="안녕하세요" />
          <TextArea aria-label="maxLength 없음" showCount defaultValue="안녕하세요" />
        </div>
      </section>
    </div>
  );
}

/** state(4) x size(2) = 8조합 전체 그리드 */
export const StateMatrixStory: StoryObj<typeof meta> = {
  name: "State matrix",
  render: () => <StateMatrix />,
};

/** Field.Root/Label/Description/ErrorMessage와 조합했을 때의 실사용 데모 */
export const WithField: StoryObj<typeof meta> = {
  name: "Field composition",
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 320 }}>
      <Field.Root>
        <Field.Label>자기소개</Field.Label>
        <TextArea placeholder="자유롭게 작성해주세요" />
        <Field.Description>200자 이내로 작성해주세요.</Field.Description>
      </Field.Root>
      <Field.Root>
        <Field.Label>피드백</Field.Label>
        <TextArea />
        <Field.ErrorMessage>필수 항목입니다.</Field.ErrorMessage>
      </Field.Root>
    </div>
  ),
};

/**
 * autoResize=false(고정 rows + 수동 resize handle) vs true(입력량 따라 자동 확장) 비교.
 * true 쪽은 defaultValue를 여러 줄로 채워 마운트 시점부터 늘어난 높이를 보여준다.
 */
export const AutoResize: StoryObj<typeof meta> = {
  name: "Auto resize",
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 400 }}>
      <div>
        <h3 style={{ font: "600 14px sans-serif", marginBottom: 8 }}>
          autoResize=false (rows=3 + 수동 resize)
        </h3>
        <TextArea
          aria-label="고정 크기"
          placeholder="여러 줄을 입력해도 높이는 그대로, 우측 하단 핸들로 직접 늘려야 합니다"
        />
      </div>
      <div>
        <h3 style={{ font: "600 14px sans-serif", marginBottom: 8 }}>autoResize=true</h3>
        <TextArea
          aria-label="자동 확장"
          autoResize
          defaultValue={"입력할수록\n높이가 자동으로\n늘어납니다."}
        />
      </div>
    </div>
  ),
};

const VARIANT_STATES = ["default", "invalid", "disabled", "readonly"] as const;

/** box·line(P6) — 모바일 밀도에서만 외관이 바뀐다. 데스크톱 열은 같은 variant를 줘도 outline이어야 한다. */
export const VariantStateMatrix: StoryObj<typeof meta> = {
  name: "Variant state matrix",
  render: () => (
    <DensityColumns>
      {() =>
        (["box", "line"] as const).map((variant) => (
          <React.Fragment key={variant}>
            <Caption>{variant}</Caption>
            <div style={{ display: "grid", gap: 12 }}>
              {VARIANT_STATES.map((state) => (
                <TextArea
                  key={state}
                  variant={variant}
                  rows={2}
                  aria-label={`${variant} ${state}`}
                  placeholder="댓글을 남기세요"
                  aria-invalid={state === "invalid"}
                  disabled={state === "disabled"}
                  readOnly={state === "readonly"}
                  defaultValue={state === "default" ? undefined : "좋은 정리입니다. 표 부분만 다시 봐 주십시오."}
                  showCount={state === "default"}
                  maxLength={state === "default" ? 200 : undefined}
                />
              ))}
            </div>
          </React.Fragment>
        ))
      }
    </DensityColumns>
  ),
};

const actions = (disabled = false) => ({
  startActions: <Button size="small" variant="ghost" intent="neutral" iconOnly aria-label="파일 붙이기" disabled={disabled}><PlusIcon /></Button>,
  endActions: <Button size="small" disabled={disabled}>보내기</Button>,
});

/** 상자 안 아래쪽 버튼. 크기, 상태, 모바일의 box·line. */
export const ActionsStateMatrix: StoryObj<typeof meta> = {
  name: "Actions state matrix",
  render: () => (
    <DensityColumns>
      {() => (
        <div style={{ display: "grid", gap: 12 }}>
          {(["xsmall", "small", "medium", "large"] as const).map((size) => (
            <TextArea key={size} size={size} rows={2} aria-label={size} placeholder={`답장을 적어 주세요 (${size})`} {...actions()} />
          ))}
          <TextArea rows={2} aria-label="글자 수" showCount maxLength={500} defaultValue="처리되면 문자로 알려 드리겠습니다." {...actions()} />
          <TextArea rows={2} aria-label="오류" aria-invalid defaultValue="너무 짧습니다" {...actions()} />
          <TextArea rows={2} aria-label="비활성" disabled showCount maxLength={500} placeholder="닫힌 문의입니다" {...actions(true)} />
          <TextArea rows={2} aria-label="읽기 전용" readOnly defaultValue="보내는 중입니다" {...actions(true)} />
          {(["box", "line"] as const).map((variant) => (
            <TextArea key={variant} variant={variant} rows={2} aria-label={variant} placeholder={variant} {...actions()} />
          ))}
        </div>
      )}
    </DensityColumns>
  ),
};

/** 보내기 버튼이 있는 답장 칸. 한 줄에서 시작해 다섯 줄까지 늘어난다. */
export const Composer: StoryObj<typeof meta> = {
  render: () => (
    <div style={{ padding: 24, width: 360 }}>
      <TextArea aria-label="답장" placeholder="답장을 적어 주세요" autoResize rows={1} maxRows={5} {...actions()} />
    </div>
  ),
};
