import { createEvent, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";

import { Field } from "../field/Field";
import { FileInput } from "./FileInput";

function makeFile(name: string, type: string, sizeBytes = 10): File {
  const content = new Uint8Array(sizeBytes);
  return new File([content], name, { type });
}

const dropzone = () => screen.getByRole("button");
const fileDrag = { dataTransfer: { types: ["Files"], dropEffect: "copy" } };
const fileInput = () => document.querySelector("input[type='file']") as HTMLInputElement;

describe("FileInput accept 검증", () => {
  it("MIME 패턴에 맞는 파일은 통과, 안 맞는 파일은 type 사유로 거부된다", async () => {
    const onFilesChange = vi.fn();
    render(
      <FileInput.Root accept="image/png" onFilesChange={onFilesChange}>
        <FileInput.Dropzone />
      </FileInput.Root>,
    );

    const png = makeFile("photo.png", "image/png");
    const pdf = makeFile("doc.pdf", "application/pdf");
    fireEvent.drop(dropzone(), { dataTransfer: { files: [png, pdf] } });

    expect(onFilesChange).toHaveBeenCalledWith([png], [{ file: pdf, reason: "type" }]);
  });

  it("확장자 패턴은 파일명으로 판정한다", async () => {
    const onFilesChange = vi.fn();
    render(
      <FileInput.Root accept=".csv" onFilesChange={onFilesChange}>
        <FileInput.Dropzone />
      </FileInput.Root>,
    );

    const csv = makeFile("data.csv", "text/csv");
    const txt = makeFile("notes.txt", "text/plain");
    fireEvent.drop(dropzone(), { dataTransfer: { files: [csv, txt] } });

    expect(onFilesChange).toHaveBeenCalledWith([csv], [{ file: txt, reason: "type" }]);
  });

  it("File.type이 빈 문자열이어도 확장자로 MIME을 추정해 판정한다", async () => {
    const onFilesChange = vi.fn();
    render(
      <FileInput.Root accept="image/*" onFilesChange={onFilesChange}>
        <FileInput.Dropzone />
      </FileInput.Root>,
    );

    const emptyTypePng = makeFile("dropped.png", "");
    fireEvent.drop(dropzone(), { dataTransfer: { files: [emptyTypePng] } });

    expect(onFilesChange).toHaveBeenCalledWith([emptyTypePng], []);
  });

  it("accept 없이 쓰면 전부 통과한다", () => {
    const onFilesChange = vi.fn();
    render(
      <FileInput.Root onFilesChange={onFilesChange}>
        <FileInput.Dropzone />
      </FileInput.Root>,
    );

    const any = makeFile("weird.xyz", "");
    fireEvent.drop(dropzone(), { dataTransfer: { files: [any] } });

    expect(onFilesChange).toHaveBeenCalledWith([any], []);
  });
});

describe("FileInput maxSize / maxFiles", () => {
  it("maxSize 초과 파일은 size 사유로 거부되고 통과분만 files에 담긴다", () => {
    const onFilesChange = vi.fn();
    render(
      <FileInput.Root maxSize={100} onFilesChange={onFilesChange}>
        <FileInput.Dropzone />
      </FileInput.Root>,
    );

    const small = makeFile("small.png", "image/png", 50);
    const big = makeFile("big.png", "image/png", 200);
    fireEvent.drop(dropzone(), { dataTransfer: { files: [small, big] } });

    expect(onFilesChange).toHaveBeenCalledWith([small], [{ file: big, reason: "size" }]);
  });

  it("maxFiles를 넘는 초과분은 count 사유로 거부된다", () => {
    const onFilesChange = vi.fn();
    render(
      <FileInput.Root multiple maxFiles={2} onFilesChange={onFilesChange}>
        <FileInput.Dropzone />
      </FileInput.Root>,
    );

    const files = [makeFile("a.png", "image/png"), makeFile("b.png", "image/png"), makeFile("c.png", "image/png")];
    fireEvent.drop(dropzone(), { dataTransfer: { files } });

    expect(onFilesChange).toHaveBeenCalledWith(
      [files[0], files[1]],
      [{ file: files[2], reason: "count" }],
    );
  });

  it("multiple이 false면 암묵적으로 1개까지만 통과한다", () => {
    const onFilesChange = vi.fn();
    render(
      <FileInput.Root onFilesChange={onFilesChange}>
        <FileInput.Dropzone />
      </FileInput.Root>,
    );

    const files = [makeFile("a.png", "image/png"), makeFile("b.png", "image/png")];
    fireEvent.drop(dropzone(), { dataTransfer: { files } });

    expect(onFilesChange).toHaveBeenCalledWith([files[0]], [{ file: files[1], reason: "count" }]);
  });
});

describe("FileInput Dropzone 상호작용", () => {
  it("클릭하면 숨은 input의 파일 선택 창이 열린다(click 위임)", async () => {
    const user = userEvent.setup();
    render(
      <FileInput.Root>
        <FileInput.Dropzone />
      </FileInput.Root>,
    );

    const input = document.querySelector("input[type='file']") as HTMLInputElement;
    const clickSpy = vi.spyOn(input, "click");

    await user.click(dropzone());
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it("Enter·Space 키로도 파일 선택 창이 열린다", async () => {
    const user = userEvent.setup();
    render(
      <FileInput.Root>
        <FileInput.Dropzone />
      </FileInput.Root>,
    );

    const input = document.querySelector("input[type='file']") as HTMLInputElement;
    const clickSpy = vi.spyOn(input, "click");

    dropzone().focus();
    await user.keyboard("{Enter}");
    expect(clickSpy).toHaveBeenCalledTimes(1);

    await user.keyboard(" ");
    expect(clickSpy).toHaveBeenCalledTimes(2);
  });

  it("dragenter로 data-dragging이 켜지고, 자식 진입(enter/leave 카운터) 중엔 꺼지지 않다가 완전히 벗어나면 꺼진다", () => {
    render(
      <FileInput.Root>
        <FileInput.Dropzone>
          <span data-testid="child">여기에 드롭</span>
        </FileInput.Dropzone>
      </FileInput.Root>,
    );

    const zone = dropzone();
    const child = screen.getByTestId("child");

    fireEvent.dragEnter(zone, fileDrag);
    expect(zone.hasAttribute("data-dragging")).toBe(true);

    // 브라우저는 자식의 enter를 먼저, 영역의 leave를 나중에 보낸다 — 카운터가 0으로 안 떨어져야 유지된다.
    fireEvent.dragEnter(child, fileDrag);
    fireEvent.dragLeave(zone);
    expect(zone.hasAttribute("data-dragging")).toBe(true);

    // 완전히 밖으로 나가는 마지막 leave만 끈다.
    fireEvent.dragLeave(child);
    expect(zone.hasAttribute("data-dragging")).toBe(false);
  });

  it("drop 이후 data-dragging이 꺼진다", () => {
    const onFilesChange = vi.fn();
    render(
      <FileInput.Root onFilesChange={onFilesChange}>
        <FileInput.Dropzone />
      </FileInput.Root>,
    );

    const zone = dropzone();
    fireEvent.dragEnter(zone, fileDrag);
    expect(zone.hasAttribute("data-dragging")).toBe(true);

    fireEvent.drop(zone, { dataTransfer: { files: [makeFile("a.png", "image/png")] } });
    expect(zone.hasAttribute("data-dragging")).toBe(false);
  });
});

describe("FileInput Dropzone 드래그 대상", () => {
  it("파일이 아닌 글자 드래그는 강조하지도 받지도 않는다", () => {
    render(<FileInput.Root><FileInput.Dropzone /></FileInput.Root>);
    const textDrag = { dataTransfer: { types: ["text/plain"] } };

    // fireEvent는 preventDefault된 이벤트에 false를 돌려준다.
    expect(fireEvent.dragEnter(dropzone(), textDrag)).toBe(true);
    expect(fireEvent.dragOver(dropzone(), textDrag)).toBe(true);
    expect(dropzone().hasAttribute("data-dragging")).toBe(false);
  });

  it("disabled여도 파일 드래그의 기본 동작을 막고 놓을 수 없다고 알린다", () => {
    render(<FileInput.Root disabled><FileInput.Dropzone /></FileInput.Root>);
    const over = createEvent.dragOver(dropzone(), fileDrag);

    expect(fireEvent.dragEnter(dropzone(), fileDrag)).toBe(false);
    expect(fireEvent(dropzone(), over)).toBe(false);
    expect((over as DragEvent).dataTransfer?.dropEffect).toBe("none");
    expect(dropzone().hasAttribute("data-dragging")).toBe(false);
  });

  it("폴더는 accept가 없어도 거부한다", () => {
    const onFilesChange = vi.fn();
    render(<FileInput.Root multiple onFilesChange={onFilesChange}><FileInput.Dropzone /></FileInput.Root>);
    const folder = makeFile("photos", "");
    const file = makeFile("a.png", "image/png");
    const item = (isDirectory: boolean) => ({ kind: "file", webkitGetAsEntry: () => ({ isDirectory }) });

    fireEvent.drop(dropzone(), {
      dataTransfer: { files: [folder, file], items: [{ kind: "string" }, item(true), item(false)] },
    });
    expect(onFilesChange).toHaveBeenCalledWith([file], [{ file: folder, reason: "type" }]);
  });
});

describe("FileInput Dropzone 안의 조작 요소", () => {
  it("버튼은 마우스·키보드 모두 자기 일만 하고 파일 선택 창을 열지 않는다", async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn();
    render(
      <FileInput.Root>
        <FileInput.Dropzone aria-label="업로드">
          <span>a.png</span>
          <button type="button" onClick={onRemove}><span>제거</span></button>
        </FileInput.Dropzone>
      </FileInput.Root>,
    );
    const open = vi.spyOn(fileInput(), "click");

    await user.click(screen.getByText("제거"));
    expect(onRemove).toHaveBeenCalledTimes(1);
    await user.keyboard("{Enter}");
    expect(onRemove).toHaveBeenCalledTimes(2);
    expect(open).not.toHaveBeenCalled();

    await user.click(screen.getByText("a.png"));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("안에 둔 Trigger는 파일 선택 창을 한 번만 연다", async () => {
    const user = userEvent.setup();
    render(
      <FileInput.Root>
        <FileInput.Dropzone aria-label="업로드"><FileInput.Trigger>찾기</FileInput.Trigger></FileInput.Dropzone>
      </FileInput.Root>,
    );
    const open = vi.spyOn(fileInput(), "click");
    await user.click(screen.getByRole("button", { name: "찾기" }));
    expect(open).toHaveBeenCalledTimes(1);
  });
});

describe("FileInput 선택 교체와 초기화", () => {
  const a = makeFile("a.png", "image/png");
  const bad = makeFile("a.txt", "text/plain");

  it("거부만 있으면 앞선 선택을 유지하고, 통과분이 있으면 교체한다", () => {
    const onFilesChange = vi.fn();
    render(<FileInput.Root accept="image/*" multiple onFilesChange={onFilesChange}><FileInput.Dropzone /></FileInput.Root>);
    const drop = (files: File[]) => fireEvent.drop(dropzone(), { dataTransfer: { files } });

    drop([a]);
    drop([bad]);
    expect(onFilesChange).toHaveBeenLastCalledWith([a], [{ file: bad, reason: "type" }]);

    const b = makeFile("b.png", "image/png");
    drop([b, bad]);
    expect(onFilesChange).toHaveBeenLastCalledWith([b], [{ file: bad, reason: "type" }]);
  });

  it("resetKey나 form reset으로 비운 선택은 거부 뒤에 되살아나지 않는다", async () => {
    const user = userEvent.setup();
    const onFilesChange = vi.fn();
    const view = (resetKey: number) => (
      <form>
        <FileInput.Root accept="image/*" resetKey={resetKey} onFilesChange={onFilesChange}><FileInput.Dropzone /></FileInput.Root>
        <button type="reset">초기화</button>
      </form>
    );
    const { rerender } = render(view(0));
    const drop = (files: File[]) => fireEvent.drop(screen.getAllByRole("button")[0]!, { dataTransfer: { files } });

    drop([a]);
    rerender(view(1));
    drop([bad]);
    expect(onFilesChange).toHaveBeenLastCalledWith([], [{ file: bad, reason: "type" }]);

    drop([a]);
    await user.click(screen.getByRole("button", { name: "초기화" }));
    await waitFor(() => expect(onFilesChange).toHaveBeenLastCalledWith([], []));
    drop([bad]);
    expect(onFilesChange).toHaveBeenLastCalledWith([], [{ file: bad, reason: "type" }]);
  });

  it("onReset이 전파를 막아도 form reset을 듣는다", async () => {
    const user = userEvent.setup();
    const onFilesChange = vi.fn();
    render(
      <form onReset={(event) => event.stopPropagation()}>
        <FileInput.Root onFilesChange={onFilesChange}><FileInput.Dropzone /></FileInput.Root>
        <button type="reset">초기화</button>
      </form>,
    );
    await user.click(screen.getByRole("button", { name: "초기화" }));
    await waitFor(() => expect(onFilesChange.mock.calls).toEqual([[[], []]]));
  });

  it("form reset이면 빈 선택을 알리고, 취소된 reset과 다른 폼의 reset은 무시한다", async () => {
    const user = userEvent.setup();
    const onFilesChange = vi.fn();
    let cancel = true;
    render(
      <>
        <form onReset={(event) => { if (cancel) event.preventDefault(); }}>
          <FileInput.Root name="up" accept="image/*" onFilesChange={onFilesChange}><FileInput.Dropzone aria-label="업로드" /></FileInput.Root>
          <button type="reset">초기화</button>
        </form>
        <form><button type="reset">다른 초기화</button></form>
      </>,
    );
    await user.upload(fileInput(), a);
    onFilesChange.mockClear();

    await user.click(screen.getByRole("button", { name: "초기화" }));
    await user.click(screen.getByRole("button", { name: "다른 초기화" }));
    expect(onFilesChange).not.toHaveBeenCalled();

    cancel = false;
    await user.click(screen.getByRole("button", { name: "초기화" }));
    await waitFor(() => expect(onFilesChange.mock.calls).toEqual([[[], []]]));
  });
});

describe("FileInput disabled", () => {
  it("disabled가 풀리면 소비자 effect에서 바로 Trigger에 초점을 줄 수 있다", async () => {
    const user = userEvent.setup();
    function Upload() {
      const [busy, setBusy] = React.useState(true);
      const trigger = React.useRef<HTMLButtonElement>(null);
      React.useEffect(() => { if (!busy) trigger.current?.focus(); }, [busy]);
      return (
        <>
          <FileInput.Root disabled={busy}><FileInput.Trigger ref={trigger}>파일 선택</FileInput.Trigger></FileInput.Root>
          <button type="button" onClick={() => setBusy(false)}>완료</button>
        </>
      );
    }
    render(<Upload />);
    await user.click(screen.getByRole("button", { name: "완료" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "파일 선택" }));
  });

  it("fieldset disabled를 따르고, 풀리면 되살아난다", async () => {
    const onFilesChange = vi.fn();
    const ui = (disabled: boolean) => (
      <fieldset disabled={disabled}>
        <fieldset>
          <FileInput.Root onFilesChange={onFilesChange}><FileInput.Dropzone /></FileInput.Root>
        </fieldset>
      </fieldset>
    );
    const { rerender } = render(ui(true));
    const drop = () => fireEvent.drop(dropzone(), { dataTransfer: { files: [makeFile("a.png", "image/png")] } });

    expect(dropzone().getAttribute("aria-disabled")).toBe("true");
    expect(dropzone().tabIndex).toBe(-1);
    drop();
    expect(onFilesChange).not.toHaveBeenCalled();

    rerender(ui(false));
    await waitFor(() => expect(dropzone().hasAttribute("aria-disabled")).toBe(false));
    expect(dropzone().tabIndex).toBe(0);
    drop();
    expect(onFilesChange).toHaveBeenCalledTimes(1);

    rerender(ui(true));
    await waitFor(() => expect(dropzone().getAttribute("aria-disabled")).toBe("true"));
  });

  it("disabled면 클릭·키보드·드롭이 전부 무시된다", async () => {
    const user = userEvent.setup();
    const onFilesChange = vi.fn();
    render(
      <FileInput.Root disabled onFilesChange={onFilesChange}>
        <FileInput.Dropzone />
        <FileInput.Trigger>파일 선택</FileInput.Trigger>
      </FileInput.Root>,
    );

    const input = document.querySelector("input[type='file']") as HTMLInputElement;
    const clickSpy = vi.spyOn(input, "click");
    const zone = document.querySelector(".dds-file-input__dropzone") as HTMLElement;

    await user.click(zone);
    expect(clickSpy).not.toHaveBeenCalled();

    fireEvent.drop(zone, { dataTransfer: { files: [makeFile("a.png", "image/png")] } });
    expect(onFilesChange).not.toHaveBeenCalled();

    expect(
      (screen.getByRole("button", { name: "파일 선택" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });
});

describe("FileInput Trigger", () => {
  it("클릭하면 숨은 input이 열리고, asChild면 전달한 요소로 렌더된다", async () => {
    const user = userEvent.setup();
    render(
      <FileInput.Root>
        <FileInput.Trigger asChild>
          <a href="#pick">파일 선택</a>
        </FileInput.Trigger>
      </FileInput.Root>,
    );

    const link = screen.getByRole("link", { name: "파일 선택" });
    expect(link.tagName).toBe("A");

    const input = document.querySelector("input[type='file']") as HTMLInputElement;
    const clickSpy = vi.spyOn(input, "click");
    await user.click(link);
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });
});

describe("FileInput Field 연동", () => {
  it("Field 라벨과 조작 대상의 문구를 접근 이름에 함께 포함한다", () => {
    render(
      <Field.Root>
        <Field.Label>대표 이미지</Field.Label>
        <FileInput.Root>
          <FileInput.Dropzone>파일 놓기</FileInput.Dropzone>
          <FileInput.Trigger asChild><button type="button">파일 선택</button></FileInput.Trigger>
        </FileInput.Root>
      </Field.Root>,
    );
    expect(screen.getByRole("button", { name: "대표 이미지 파일 놓기" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "대표 이미지 파일 선택" })).toBeTruthy();
  });

  it("소비자가 명시한 접근 이름은 Field 기본 이름보다 우선한다", () => {
    render(
      <Field.Root>
        <Field.Label>대표 이미지</Field.Label>
        <FileInput.Root>
          <FileInput.Dropzone aria-label="업로드 영역">파일 놓기</FileInput.Dropzone>
          <FileInput.Trigger asChild><button type="button" aria-label="사진 바꾸기">교체</button></FileInput.Trigger>
        </FileInput.Root>
      </Field.Root>,
    );
    expect(screen.getByRole("button", { name: "업로드 영역" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "사진 바꾸기" })).toBeTruthy();
  });

  it("Field.Label에 지정한 id도 조작 대상 이름에 연결한다", () => {
    render(
      <Field.Root>
        <Field.Label id="custom-label">대표 이미지</Field.Label>
        <FileInput.Root><FileInput.Trigger>파일 선택</FileInput.Trigger></FileInput.Root>
      </Field.Root>,
    );
    expect(screen.getByRole("button", { name: "대표 이미지 파일 선택" })).toBeTruthy();
  });

  it("직접 배치한 사용자 라벨 id는 서버 렌더에서도 연결된다", () => {
    const markup = renderToStaticMarkup(
      <Field.Root>
        <Field.Label id="custom-label">대표 이미지</Field.Label>
        <FileInput.Root><FileInput.Trigger>파일 선택</FileInput.Trigger></FileInput.Root>
      </Field.Root>,
    );
    const host = document.createElement("div");
    host.innerHTML = markup;
    expect(host.querySelector("button")?.getAttribute("aria-labelledby")).toContain("custom-label");
  });
  it("Field 안이면 Dropzone에 aria-describedby·aria-invalid가 연결된다", () => {
    render(
      <Field.Root>
        <Field.Label>대표 이미지</Field.Label>
        <FileInput.Root accept="image/png">
          <FileInput.Dropzone />
        </FileInput.Root>
        <Field.Description>PNG 파일만 업로드할 수 있습니다.</Field.Description>
        <Field.ErrorMessage>파일 형식이 올바르지 않습니다.</Field.ErrorMessage>
      </Field.Root>,
    );

    const zone = dropzone();
    const desc = screen.getByText("PNG 파일만 업로드할 수 있습니다.");
    const error = screen.getByText("파일 형식이 올바르지 않습니다.");

    expect(zone.getAttribute("aria-describedby")).toContain(desc.id);
    expect(zone.getAttribute("aria-describedby")).toContain(error.id);
    expect(zone.getAttribute("aria-invalid")).toBe("true");
  });

  it("직접 준 aria-describedby를 Field 설명·오류와 합치고 aria-invalid는 직접 준 값이 이긴다", () => {
    render(
      <Field.Root>
        <FileInput.Root>
          <FileInput.Dropzone aria-label="놓기" aria-describedby="hint" aria-invalid={undefined} />
          <FileInput.Trigger aria-describedby="hint" aria-invalid={false}>선택</FileInput.Trigger>
          <FileInput.Trigger aria-describedby={undefined}>교체</FileInput.Trigger>
        </FileInput.Root>
        <Field.ErrorMessage id="error">형식 오류</Field.ErrorMessage>
      </Field.Root>,
    );
    const zone = screen.getByRole("button", { name: "놓기" });
    const trigger = screen.getByRole("button", { name: "선택" });
    expect(zone.getAttribute("aria-describedby")).toBe("error hint");
    expect(zone.getAttribute("aria-invalid")).toBe("true");
    expect(trigger.getAttribute("aria-describedby")).toBe("error hint");
    expect(trigger.hasAttribute("aria-invalid")).toBe(false);
    expect(screen.getByRole("button", { name: "교체" }).getAttribute("aria-describedby")).toBe("error");
  });

  it("Field.Root required면 파일 입력이 네이티브 필수가 되고 탭 순서에는 들지 않는다", async () => {
    const user = userEvent.setup();
    const ui = (required: boolean) => (
      <Field.Root required={required}>
        <Field.Label>대표 이미지</Field.Label>
        <FileInput.Root><FileInput.Dropzone>파일 놓기</FileInput.Dropzone></FileInput.Root>
      </Field.Root>
    );
    const { rerender } = render(ui(false));
    expect(fileInput().required).toBe(false);
    expect(fileInput().hidden).toBe(true);

    rerender(ui(true));
    // hidden이면 브라우저가 안내 없이 제출만 막는다.
    expect(fileInput().hidden).toBe(false);
    expect(fileInput().validity.valueMissing).toBe(true);
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "대표 이미지 파일 놓기" }));
  });

  it("Root에 직접 준 required가 Field보다 우선하고, Field 밖에서도 쓴다", () => {
    const { rerender } = render(
      <Field.Root required>
        <Field.Label>대표 이미지</Field.Label>
        <FileInput.Root required={false}><FileInput.Trigger>파일 선택</FileInput.Trigger></FileInput.Root>
      </Field.Root>,
    );
    expect(fileInput().required).toBe(false);

    rerender(<FileInput.Root required><FileInput.Trigger>파일 선택</FileInput.Trigger></FileInput.Root>);
    expect(fileInput().required).toBe(true);
    expect(fileInput().hidden).toBe(false);
  });

  it("name prop을 주면 hidden input에 name이 실린다", () => {
    render(
      <FileInput.Root name="cover">
        <FileInput.Dropzone />
      </FileInput.Root>,
    );

    const input = document.querySelector("input[type='file']") as HTMLInputElement;
    expect(input.name).toBe("cover");
  });

  it("resetKey가 바뀌면 이전 파일을 제출하지 않고 같은 파일을 다시 선택할 수 있다", async () => {
    const user = userEvent.setup();
    const onFilesChange = vi.fn();
    const renderForm = (resetKey: number) => (
      <form>
        <FileInput.Root name="cover" resetKey={resetKey} onFilesChange={onFilesChange}>
          <FileInput.Dropzone>파일 선택</FileInput.Dropzone>
        </FileInput.Root>
      </form>
    );
    const { container, rerender } = render(renderForm(0));
    const file = makeFile("photo.png", "image/png");
    const input = container.querySelector("input[type='file']") as HTMLInputElement;

    await user.upload(input, file);
    expect(input.files?.[0]?.name).toBe("photo.png");
    expect(onFilesChange).toHaveBeenCalledTimes(1);

    rerender(renderForm(1));
    const resetInput = container.querySelector("input[type='file']") as HTMLInputElement;
    expect(resetInput).not.toBe(input);
    expect(resetInput.files).toHaveLength(0);
    expect((new FormData(container.querySelector("form")!).get("cover") as File).name).not.toBe("photo.png");

    await user.upload(resetInput, file);
    expect(onFilesChange).toHaveBeenCalledTimes(2);
    expect(resetInput.files?.[0]?.name).toBe("photo.png");
  });
});
