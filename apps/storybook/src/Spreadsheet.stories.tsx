import type { Meta, StoryObj } from "@storybook/react-vite";
import { type Editor, SheetGrid, createEditor, readXlsx, select } from "@dg-design/sheet";
import { SpreadsheetExample } from "./spreadsheet/SpreadsheetExample";
import { matrixFile } from "./spreadsheet/matrix-file";

const meta = {
  title: "Spreadsheet",
} satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

/** B3:C5를 고른 편집기. */
async function matrixEditor(): Promise<Editor> {
  const result = await readXlsx(await matrixFile());
  if (!result.ok) throw new Error(result.code);
  const editor = createEditor(result.workbook);
  select(editor, { r1: 2, c1: 1, r2: 4, c2: 2 });
  return editor;
}

/** 같은 표를 기본 모양과, CSS 변수로 바꾼 모양으로 나란히 둔다. */
export const StateMatrix: Story = {
  loaders: [async () => ({ editors: [await matrixEditor(), await matrixEditor()] })],
  render: (_args, { loaded }) => {
    const [plain, custom] = loaded.editors as [Editor, Editor];
    return (
      <div className="spreadsheet-matrix">
        <SheetGrid editor={plain} aria-label="기본 모양" />
        <SheetGrid editor={custom} aria-label="변수로 바꾼 모양" className="is-custom" />
      </div>
    );
  },
};

/** 일반 버튼으로 조립한 본보기 예제. 파일을 열어 고치고 다시 받는다. */
export const FunctionalDemo: Story = {
  render: () => <SpreadsheetExample />,
};
