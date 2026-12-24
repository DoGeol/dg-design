/**
 * @title FileInput
 * @summary 파일 선택·드래그 앤 드롭 입력. 형식·크기·개수 검증을 하고 통과분과 거부분을 함께 알려 준다.
 *
 * ## 언제 쓰나
 *
 * - 첨부 파일, 프로필 이미지 업로드.
 * - 끌어놓기 영역은 `FileInput.Dropzone`, 버튼 하나면 `FileInput.Trigger`.
 * - 버튼을 여러 개 둘 때는 `FileInput.Actions`에 넣는다. Root에 부품이 아닌 요소를 직접 두면 부품 사이 간격(8px)을 주지 않는다.
 * - 제출 폼에 실으려면 `name`을 준다.
 * - 새로 고른 파일은 앞선 선택을 **교체**한다(`multiple`이어도 누적하지 않는다). 전부 거부되면 앞선 선택이 그대로 남는다.
 * - 고른 파일을 목록에서 하나씩 지우려면 `name` 대신 앱 상태와 `resetKey`를 쓴다(`UploadList`). `name`을 두면 화면에서 지운 파일이 그대로 제출된다.
 * - 고르는 즉시 올리는 화면은 서버가 준 번호를 숨은 입력으로 제출한다(`UploadList`). 올리는 중이거나 실패한 파일은 제출값에 없으므로, 제출할 때 앱이 막거나 빠지는 파일을 알린다.
 *
 * ## 쓰지 말 때
 *
 * - 업로드 진행률·미리보기 생성은 컴포넌트가 하지 않는다 — `UploadList` 예제처럼 `List`와 `Progress`로 직접 그린다. 진행률을 알 수 없는 전송(`fetch`)이면 `Progress indeterminate`로 두고 퍼센트를 지운다. 미리보기는 `List.Leading`에 `<img alt="" style={{ width: 40, height: 40, objectFit: "cover" }}>`처럼 크기를 정해 둔다. 정하지 않으면 사진이 원본 크기로 나와 줄과 화면을 넘친다. `URL.createObjectURL`로 만든 주소는 줄을 지우거나 화면을 떠날 때 `URL.revokeObjectURL`로 푼다.
 * - 텍스트 값 입력은 `TextField`.
 *
 * ## 핵심 API
 *
 * | 부품 | 주요 prop | 메모 |
 * | --- | --- | --- |
 * | `FileInput.Root` | `accept`·`multiple`·`maxSize`(바이트)·`maxFiles`·`disabled`·`required`·`name`·`resetKey` | `multiple`이 아니면 한 개. `maxFiles`는 한 번에 고른 개수만 센다 — 누적 상한이면 남은 개수를 준다 |
 * | `FileInput.Root` | `onFilesChange(files, rejected)` | `files`는 지금 선택된 파일이고 제출되는 것과 같다. 상태는 항상 `files`로 덮어쓴다. 전부 거부되면 앞선 파일이 다시 오므로, 콜백에서 바로 업로드하거나 목록에 이어 붙이려면 이미 처리한 파일을 걸러 낸다. form reset이면 둘 다 빈 배열. `rejected[].reason`은 `type`·`size`·`count` 코드뿐. 문구는 소비자가 쓴다 |
 * | `FileInput.Dropzone` | — | 클릭·Enter·Space로 선택창을 열고 드롭을 받는다. 폴더는 `type`으로 거부. 안에 둔 버튼은 선택창을 열지 않는다 |
 * | `FileInput.Trigger` | `asChild` | 버튼. `asChild`로 `Button`에 동작만 얹는다(모양은 `Button` 그대로) |
 * | `FileInput.Preview` · `FileInput.Actions` | — | 슬롯. 내용은 소비자 몫 |
 *
 * ## 접근성
 *
 * - `Field.Root` 안에서는 설명·오류가 Dropzone·Trigger에 `aria-describedby`·`aria-invalid`로 연결된다. Dropzone·Trigger의 이름은 `Field.Label`과 안쪽 글자를 이은 것이다("첨부 이미지 파일 선택"). 그래서 글자에는 행동만 적는다. 라벨이 없으면 "PDF 선택"처럼 대상까지 적는다. 거부 사유는 `Field.ErrorMessage`로 보여 준다.
 * - Dropzone은 `role="button"`이고 키보드로 열 수 있다. 허용 형식·크기는 `Field.Description`에 적는다.
 * - `Field.Root required`면 파일 없이 제출할 때 브라우저가 막고 안내를 띄운다. 이미 올린 파일이 있거나 고른 파일을 상태로 옮기고 `resetKey`로 비우는 화면에서는 `FileInput.Root`에 `required={files.length === 0}`을 준다. 직접 준 값이 `Field.Root`보다 우선하고 필수 표시는 남는다.
 * - `fieldset disabled` 안에서는 함께 비활성이 된다.
 * - 같은 파일을 다시 고르려면 `resetKey`를 바꿔 내부 입력을 초기화한다.
 */
import { Button } from "@dg-design/react/button";
import { Field } from "@dg-design/react/field";
import { FileInput, type RejectedFile } from "@dg-design/react/file-input";
import { CloseIcon, RefreshIcon } from "@dg-design/react/icon";
import { List } from "@dg-design/react/list";
import { Progress } from "@dg-design/react/progress";
import * as React from "react";

const reasonText = { type: "허용되지 않는 형식", size: "크기 초과", count: "개수 초과" } as const;

/** Dropzone + 검증 + 거부 사유 표시 */
export function ImageDropzone() {
  const [files, setFiles] = React.useState<File[]>([]);
  const [rejected, setRejected] = React.useState<RejectedFile[]>([]);
  return (
    <Field.Root>
      <Field.Label>첨부 이미지</Field.Label>
      <FileInput.Root
        name="attachments"
        accept="image/*"
        multiple
        maxFiles={3}
        maxSize={5 * 1024 * 1024}
        onFilesChange={(accepted, rej) => {
          setFiles(accepted);
          setRejected(rej);
        }}
      >
        <FileInput.Dropzone>파일 선택 또는 끌어놓기</FileInput.Dropzone>
        <FileInput.Preview>
          {files.map((file, index) => (
            <span key={index}>{file.name} </span>
          ))}
        </FileInput.Preview>
      </FileInput.Root>
      <Field.Description>이미지 최대 3개, 파일당 5MB까지.</Field.Description>
      {rejected.length > 0 ? (
        <Field.ErrorMessage>
          {rejected.map((r) => `${r.file.name}: ${reasonText[r.reason]}`).join(", ")}
        </Field.ErrorMessage>
      ) : null}
    </Field.Root>
  );
}

/** 버튼 트리거 — DDS Button에 동작만 얹기 */
export function ButtonTrigger() {
  const [name, setName] = React.useState<string>();
  return (
    <FileInput.Root accept=".pdf" onFilesChange={(accepted) => setName(accepted[0]?.name)}>
      <FileInput.Actions>
        <FileInput.Trigger asChild>
          <Button intent="neutral" variant="weak">
            PDF 선택
          </Button>
        </FileInput.Trigger>
      </FileInput.Actions>
      <FileInput.Preview>{name ?? "선택된 파일 없음"}</FileInput.Preview>
    </FileInput.Root>
  );
}

/** 선택 초기화 — resetKey를 바꾼다 */
export function Resettable() {
  const [resetKey, setResetKey] = React.useState(0);
  const [count, setCount] = React.useState(0);
  return (
    <FileInput.Root resetKey={resetKey} onFilesChange={(accepted) => setCount(accepted.length)}>
      <FileInput.Dropzone>파일 선택 ({count}개)</FileInput.Dropzone>
      <FileInput.Actions>
        <Button
          type="button"
          intent="neutral"
          variant="ghost"
          size="small"
          onClick={() => {
            setResetKey((k) => k + 1);
            setCount(0);
          }}
        >
          지우기
        </Button>
      </FileInput.Actions>
    </FileInput.Root>
  );
}

interface Attachment {
  key: string;
  name: string;
  size?: number;
  /** 서버가 준 번호. 있으면 다 올라간 파일이고 이 값이 제출된다. */
  id?: string;
  failed?: boolean;
  percent?: number;
  file?: File;
}

function formatSize(bytes: number) {
  const mb = bytes / 1024 / 1024;
  return mb < 1 ? `${Math.ceil(bytes / 1024)}KB` : `${mb.toFixed(1)}MB`;
}

/** 고르는 즉시 올리는 목록 — 목록은 앱 상태가 갖고 FileInput은 고르기만 한다 */
export function UploadList({
  saved = [],
  send,
}: {
  saved?: Attachment[];
  send: (file: File, onPercent: (percent: number) => void, signal: AbortSignal) => Promise<string>;
}) {
  const [items, setItems] = React.useState(saved);
  const [rejected, setRejected] = React.useState<RejectedFile[]>([]);
  const [resetKey, setResetKey] = React.useState(0);
  const [aborts] = React.useState(() => new Map<string, AbortController>());
  const nextKey = React.useRef(0);
  const dropzoneRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => () => aborts.forEach((abort) => abort.abort()), [aborts]);

  // 지운 줄은 찾지 못하므로 뒤늦은 결과가 줄을 되살리지 않는다.
  const patch = (key: string, change: Partial<Attachment>) =>
    setItems((prev) => prev.map((item) => (item.key === key ? { ...item, ...change } : item)));

  const upload = async (key: string, file: File) => {
    const abort = new AbortController();
    aborts.set(key, abort);
    patch(key, { failed: false, percent: undefined });
    try {
      patch(key, { id: await send(file, (percent) => patch(key, { percent: Math.round(percent) }), abort.signal) });
    } catch {
      patch(key, { failed: true });
    }
  };

  const add = (files: File[]) => {
    const added = files.map((file) => ({ key: `new-${nextKey.current++}`, name: file.name, size: file.size, file }));
    setItems((prev) => [...prev, ...added]);
    for (const { key, file } of added) void upload(key, file);
  };

  const remove = (key: string, row: Element | null) => {
    // 줄이 사라지면 초점이 body로 떨어진다 — 지우기 전에 옮긴다.
    const next = row?.nextElementSibling ?? row?.previousElementSibling;
    (next?.querySelector<HTMLElement>("[data-remove]") ?? dropzoneRef.current)?.focus();
    aborts.get(key)?.abort();
    setItems((prev) => prev.filter((item) => item.key !== key));
    // 자리가 났으니 "개수 초과"는 이미 풀린 문제다.
    setRejected((prev) => prev.filter((r) => r.reason !== "count"));
  };

  const failedCount = items.filter((item) => item.failed).length;

  return (
    <Field.Root required>
      <Field.Label>첨부 파일</Field.Label>
      <FileInput.Root
        multiple
        maxSize={5 * 1024 * 1024}
        maxFiles={Math.max(0, 5 - items.length)}
        required={items.length === 0}
        resetKey={resetKey}
        onFilesChange={(files, rejectedFiles) => {
          add(files);
          setRejected(rejectedFiles);
          setResetKey((k) => k + 1);
        }}
        // Enter를 누른 채로 있으면 초점이 옮겨 간 다음 줄까지 지워지고, 줄이 다 없어지면 선택창이 열린다.
        onKeyDownCapture={(event) => {
          if (event.key === "Enter" && event.repeat) event.preventDefault();
        }}
      >
        <FileInput.Dropzone ref={dropzoneRef}>파일 선택 또는 끌어놓기</FileInput.Dropzone>
        {items.length > 0 ? (
          <FileInput.Preview>
            <List.Root aria-label="첨부 파일">
              {items.map(({ key, name, size, id, failed, percent, file }) => (
                <List.Item key={key}>
                  <List.Title style={{ whiteSpace: "normal", overflowWrap: "anywhere" }}>
                    {/* RTL 화면에서 "2026_a.pdf"의 숫자가 뒤로 밀리지 않게 이름을 따로 읽는다. */}
                    <bdi>{name}</bdi>
                  </List.Title>
                  <List.Meta style={failed ? { color: "var(--dds-color-fg-critical)" } : undefined}>
                    {size === undefined ? "" : `${formatSize(size)} `}
                    {failed ? "올리지 못했습니다" : id ? "" : `올리는 중 ${percent ?? 0}%`}
                  </List.Meta>
                  <List.Trailing>
                    {failed && file ? (
                      <Button
                        type="button"
                        intent="neutral"
                        variant="ghost"
                        size="small"
                        iconOnly
                        aria-label={`${name} 다시 올리기`}
                        onClick={(event) => {
                          // 이 버튼도 사라진다.
                          event.currentTarget.closest("li")?.querySelector<HTMLElement>("[data-remove]")?.focus();
                          void upload(key, file);
                        }}
                      >
                        <RefreshIcon size={16} />
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      intent="neutral"
                      variant="ghost"
                      size="small"
                      iconOnly
                      data-remove=""
                      aria-label={`${name} 삭제`}
                      onClick={(event) => remove(key, event.currentTarget.closest("li"))}
                    >
                      <CloseIcon size={16} />
                    </Button>
                  </List.Trailing>
                  {id || failed ? null : (
                    <Progress
                      value={percent}
                      aria-label={`${name} 올리는 중`}
                      style={{ gridColumn: "1 / -1", marginBlockStart: "var(--dds-dimension-x1)" }}
                    />
                  )}
                </List.Item>
              ))}
            </List.Root>
          </FileInput.Preview>
        ) : null}
      </FileInput.Root>
      <Field.Description>5개까지, 파일당 5MB까지.</Field.Description>
      {rejected.length > 0 ? (
        <Field.ErrorMessage>{rejected.map((r) => `${r.file.name}: ${reasonText[r.reason]}`).join(", ")}</Field.ErrorMessage>
      ) : null}
      <div
        role="status"
        style={{
          color: "var(--dds-color-fg-neutral-weak)",
          fontSize: "var(--dds-font-size-t3)",
          lineHeight: "var(--dds-line-height-t3)",
        }}
      >
        {items.length > 0
          ? `${items.length}개 중 ${items.filter((item) => item.id).length}개 올림${failedCount > 0 ? `, ${failedCount}개 실패` : ""}`
          : ""}
      </div>
      {items.map(({ key, id }) => (id ? <input key={key} type="hidden" name="attachmentIds" value={id} /> : null))}
    </Field.Root>
  );
}
