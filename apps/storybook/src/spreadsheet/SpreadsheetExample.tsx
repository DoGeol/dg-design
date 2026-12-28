import { type MouseEvent, useEffect, useReducer, useRef, useState } from "react";
import {
  type CellValue,
  type CommandResult,
  SheetGrid,
  type SheetGridHandle,
  canRedo,
  canUndo,
  copy,
  createEditor,
  getDisplayTexts,
  getDropped,
  getSelection,
  getSheets,
  getValues,
  loadWorkbook,
  paste,
  rangeName,
  readXlsx,
  redo,
  subscribe,
  undo,
  writeXlsx,
} from "@dg-design/sheet";
import { FormatTools } from "./FormatTools";
import { SheetTabs } from "./SheetTabs";
import { LineTools, MergeTools } from "./StructureTools";
import { CLIPBOARD_PROBLEM, COMMAND_PROBLEMS, READ_PROBLEMS, WRITE_PROBLEMS, droppedText } from "./messages";
import "./spreadsheet.css";

/** 값을 보이는 자리에 읽어 올 줄 수. 열 전체를 골라도 화면이 느려지지 않게 한다. */
const READ_LINES = 5;

const showValue = (value: CellValue) =>
  value instanceof Date ? `Date(${value.toLocaleString("sv-SE")})` : JSON.stringify(value);

const showRows = (rows: CellValue[][]) => rows.map((cells) => cells.map(showValue).join(", ")).join("\n");

/** 버튼을 눌러도 포커스를 있던 곳(대개 표)에 둔다. 그래야 이어서 단축키가 듣는다. */
function keepFocus(event: MouseEvent): void {
  if ((event.target as Element).closest("button")) event.preventDefault();
}

function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // 바로 지우면 받기가 시작되기 전에 주소가 사라지는 브라우저가 있다.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** 표와 명령 함수를 일반 버튼에 이은 본보기. 패키지는 표만 그리고 나머지는 모두 앱의 것이다. */
export function SpreadsheetExample() {
  const [editor] = useState(() => createEditor());
  const [, refresh] = useReducer((count: number) => count + 1, 0);
  const [fileName, setFileName] = useState("새 문서.xlsx");
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState("");
  const [problem, setProblem] = useState("");
  const grid = useRef<SheetGridHandle>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const droppedDialog = useRef<HTMLDialogElement>(null);

  useEffect(
    () =>
      subscribe(editor, ({ type }) => {
        refresh();
        // 문서가 바뀌었으면 앞의 거절은 지난 일이다.
        if (type === "document") setProblem("");
      }),
    [editor],
  );

  const isBusy = progress !== null;
  const { workbook } = editor;
  const { sheetId, range } = getSelection(editor);
  const sheets = getSheets(workbook);
  const dropped = getDropped(workbook);
  const readRange = {
    ...range,
    r2: Math.min(range.r2, range.r1 + READ_LINES - 1),
    c2: Math.min(range.c2, range.c1 + READ_LINES - 1),
  };

  const report = (result: CommandResult) => setProblem(result.ok ? "" : COMMAND_PROBLEMS[result.code]);

  /** 치던 글자를 먼저 확정한다. 거절되면 까닭이 이미 보이므로 명령을 돌리지 않는다. */
  function run(command: () => CommandResult | void): void {
    if (grid.current!.commitEdit()) report(command() ?? { ok: true });
  }

  /** 파일을 읽고 쓰는 동안 진행을 보이고 두 번 누르지 못하게 한다. */
  async function track<T>(label: string, work: (onProgress: (fraction: number) => void) => Promise<T>): Promise<T> {
    setStatus(label);
    setProblem("");
    setProgress(0);
    try {
      return await work(setProgress);
    } finally {
      setProgress(null);
      setStatus("");
    }
  }

  async function open(file: File): Promise<void> {
    const result = await track(`${file.name} 파일을 여는 중입니다.`, (onProgress) => readXlsx(file, { onProgress }));
    if (!result.ok) return setProblem(READ_PROBLEMS[result.code]);
    loadWorkbook(editor, result.workbook);
    // 받는 파일은 늘 xlsx다. 매크로 파일의 이름(.xlsm)을 그대로 붙이면 Excel이 열지 않는다.
    setFileName(file.name.replace(/(\.xls\w?)?$/i, ".xlsx"));
    setStatus(`${file.name} 파일을 열었습니다.`);
  }

  async function save(): Promise<void> {
    const result = await track(`${fileName} 파일을 받는 중입니다.`, (onProgress) => writeXlsx(workbook, { onProgress }));
    if (!result.ok) return setProblem(WRITE_PROBLEMS[result.code]);
    download(result.blob, fileName);
    setStatus(`${fileName} 파일을 받았습니다.`);
  }

  function requestSave(): void {
    // 거절된 글자가 빠진 파일을 말없이 주지 않는다.
    if (isBusy || !grid.current!.commitEdit()) return;
    if (dropped.length) droppedDialog.current!.showModal();
    else void save();
  }

  async function copyCells(): Promise<void> {
    try {
      await navigator.clipboard.writeText(copy(editor));
      setProblem("");
      setStatus(`${rangeName(range)} 범위를 복사했습니다.`);
    } catch {
      setProblem(CLIPBOARD_PROBLEM);
    }
  }

  async function pasteCells(): Promise<void> {
    let text: string;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      return setProblem(CLIPBOARD_PROBLEM);
    }
    run(() => paste(editor, text));
  }

  return (
    <section className="spreadsheet-example" aria-label="스프레드시트 예제" onMouseDown={keepFocus}>
      <div className="spreadsheet-tools">
        <div role="group" aria-label="파일" className="spreadsheet-file">
          {/* `disabled`로 막으면 방금 누른 버튼에서 키보드 포커스가 사라진다. */}
          <button aria-disabled={isBusy} onClick={() => isBusy || fileInput.current!.click()}>
            파일 열기
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".xlsx"
            hidden
            onChange={({ currentTarget }) => {
              const file = currentTarget.files?.[0];
              // 비워 두어야 같은 파일을 다시 고를 수 있다.
              currentTarget.value = "";
              if (file && !isBusy) void open(file);
            }}
          />
          <button aria-disabled={isBusy} onClick={requestSave}>
            파일 받기
          </button>
          {isBusy && <progress value={progress} aria-label="파일 처리" />}
        </div>
        <div role="group" aria-label="편집">
          <button aria-disabled={!canUndo(editor)} onClick={() => run(() => void undo(editor))}>
            실행 취소
          </button>
          <button aria-disabled={!canRedo(editor)} onClick={() => run(() => void redo(editor))}>
            다시 실행
          </button>
          <button onClick={copyCells}>복사</button>
          <button onClick={pasteCells}>붙여넣기</button>
        </div>
        <LineTools editor={editor} run={run} axis="row" />
        <LineTools editor={editor} run={run} axis="col" />
        <MergeTools editor={editor} run={run} />
        <FormatTools editor={editor} run={run} />
      </div>

      <p role="alert" className="spreadsheet-problem">
        {problem}
      </p>
      <SheetGrid ref={grid} editor={editor} className="spreadsheet-grid" aria-label={fileName} cornerLabel="전체 선택" onReject={report} />
      <SheetTabs editor={editor} run={run} />
      <p role="status">{status}</p>

      <section className="spreadsheet-values" aria-label="앱이 읽은 값">
        <h2>
          앱이 읽은 값 {rangeName(range)}
        </h2>
        <p>고른 범위의 앞쪽 {READ_LINES}행 × {READ_LINES}열을 읽습니다.</p>
        <dl>
          <dt>getValues</dt>
          <dd>
            <pre>{showRows(getValues(workbook, sheetId, readRange))}</pre>
          </dd>
          <dt>getDisplayTexts</dt>
          <dd>
            <pre>{showRows(getDisplayTexts(workbook, sheetId, readRange))}</pre>
          </dd>
        </dl>
      </section>

      <dialog ref={droppedDialog} className="spreadsheet-dropped" aria-labelledby="spreadsheet-dropped-title">
        <h2 id="spreadsheet-dropped-title">받는 파일에서 빠지는 내용이 있습니다</h2>
        <ul>
          {dropped.map((item, i) => {
            const sheet = sheets.find(({ id }) => id === item.sheetId);
            return (
              <li key={i}>
                {sheet && `${sheet.name}: `}
                {droppedText(item)}
              </li>
            );
          })}
        </ul>
        <form method="dialog">
          <button onClick={() => void save()}>그래도 받기</button>
          <button>취소</button>
        </form>
      </dialog>
    </section>
  );
}
