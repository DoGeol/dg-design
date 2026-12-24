/// <reference types="vite/client" />

import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Send = (file: File, onPercent: (percent: number) => void, signal: AbortSignal) => Promise<string>;

// 예제는 rootDir 밖이라 정적 import하면 typecheck가 막는다(skill-examples.test.tsx와 같은 방식).
const { UploadList } = Object.values(
  import.meta.glob<{
    UploadList: React.ComponentType<{ saved?: { key: string; name: string; size?: number; id?: string }[]; send: Send }>;
  }>("../../skill-src/file-input.tsx", { eager: true }),
)[0]!;

interface Upload {
  name: string;
  percent: (percent: number) => void;
  signal: AbortSignal;
  resolve: (id: string) => void;
  reject: () => void;
}
let uploads: Upload[] = [];
const send: Send = (file, percent, signal) =>
  new Promise((resolve, reject) => uploads.push({ name: file.name, percent, signal, resolve, reject }));

const saved = ["가.pdf", "나.pdf", "다.pdf"].map((name, i) => ({ key: name, name, id: `srv-${i}` }));
const pdf = (name: string, size = 10) => new File([new Uint8Array(size)], name, { type: "application/pdf" });
const fileInput = () => document.querySelector<HTMLInputElement>("input[type=file]")!;
const pick = (...files: File[]) => userEvent.upload(fileInput(), files);
const names = () => screen.queryAllByRole("listitem").map((row) => row.querySelector(".dds-list__title")!.textContent);
const removeButton = (name: string) => screen.getByRole("button", { name: `${name} 삭제` });
const dropzone = () => screen.getByRole("button", { name: /파일 선택/ });
const submitted = () => new FormData(document.querySelector("form")!).getAll("attachmentIds");
const status = () => screen.getByRole("status").textContent;
const renderList = (props: Partial<React.ComponentProps<typeof UploadList>> = {}) =>
  render(
    <form>
      <UploadList send={send} {...props} />
    </form>,
  );

beforeEach(() => {
  uploads = [];
});

describe("UploadList 예제: 목록과 폼 값", () => {
  it("고른 파일이 쌓이고, 지운 줄은 전부 거부된 선택 뒤에도 돌아오지 않는다", async () => {
    const user = userEvent.setup();
    renderList({ saved: saved.slice(0, 1) });
    await pick(pdf("a.pdf"), pdf("b.pdf"));
    await pick(pdf("c.pdf"));
    expect(names()).toEqual(["가.pdf", "a.pdf", "b.pdf", "c.pdf"]);

    await user.click(removeButton("a.pdf"));
    await pick(pdf("big.pdf", 5 * 1024 * 1024 + 1));
    expect(names()).toEqual(["가.pdf", "b.pdf", "c.pdf"]);
    expect(screen.getByText("big.pdf: 크기 초과")).toBeTruthy();
  });

  it("끝난 줄의 번호만 제출하고, 줄이 하나도 없을 때만 필수다", async () => {
    const user = userEvent.setup();
    renderList();
    expect(fileInput().required).toBe(true);
    await pick(pdf("a.pdf"), pdf("b.pdf"));
    expect(fileInput().required).toBe(false);
    expect(submitted()).toEqual([]);
    await act(async () => uploads[0]!.resolve("id-a"));
    await act(async () => uploads[1]!.resolve("id-b"));
    expect(submitted()).toEqual(["id-a", "id-b"]);
    await user.click(removeButton("a.pdf"));
    expect(submitted()).toEqual(["id-b"]);
    await user.click(removeButton("b.pdf"));
    expect(fileInput().required).toBe(true);
  });

  it.each([3, 5, 6])("%i개가 있으면 남은 개수까지만 받는다", async (count) => {
    renderList({ saved: Array.from({ length: count }, (_, i) => ({ key: `${i}`, name: `${i}.pdf`, id: `${i}` })) });
    await pick(pdf("a.pdf"), pdf("b.pdf"), pdf("c.pdf"));
    expect(names()).toHaveLength(Math.max(5, count));
    expect(screen.getByText(/c\.pdf: 개수 초과/)).toBeTruthy();
  });

  it("줄을 지우면 개수 초과 오류만 걷고 다른 거부 사유는 남긴다", async () => {
    const user = userEvent.setup();
    renderList({ saved: Array.from({ length: 5 }, (_, i) => ({ key: `${i}`, name: `${i}.pdf`, id: `${i}` })) });
    await pick(pdf("big.pdf", 5 * 1024 * 1024 + 1), pdf("z.pdf"));
    expect(screen.getByRole("alert").textContent).toBe("big.pdf: 크기 초과, z.pdf: 개수 초과");
    await user.click(removeButton("0.pdf"));
    expect(screen.getByRole("alert").textContent).toBe("big.pdf: 크기 초과");

    await pick(pdf("a.pdf"), pdf("z.pdf"));
    expect(dropzone().getAttribute("aria-invalid")).toBe("true");
    await user.click(removeButton("1.pdf"));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(dropzone().getAttribute("aria-invalid")).toBeNull();
  });
});

describe("UploadList 예제: 포커스", () => {
  it("지우면 다음 줄, 이전 줄, Dropzone 순으로 옮긴다", async () => {
    const user = userEvent.setup();
    renderList({ saved });
    await user.click(removeButton("나.pdf"));
    expect(document.activeElement).toBe(removeButton("다.pdf"));
    await user.click(removeButton("다.pdf"));
    expect(document.activeElement).toBe(removeButton("가.pdf"));
    await user.click(removeButton("가.pdf"));
    expect(document.activeElement).toBe(dropzone());
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("Enter를 누르고 있어도 한 줄만 지우고, 마지막 줄이면 선택창을 열지 않는다", async () => {
    const user = userEvent.setup();
    const openPicker = vi.spyOn(HTMLInputElement.prototype, "click");
    renderList({ saved });
    removeButton("가.pdf").focus();
    await user.keyboard("{Enter>4/}");
    expect(names()).toEqual(["나.pdf", "다.pdf"]);
    await user.keyboard("{Enter}");
    await user.keyboard("{Enter>4/}");
    expect(names()).toEqual([]);
    expect(document.activeElement).toBe(dropzone());
    expect(openPicker).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    expect(openPicker).toHaveBeenCalledTimes(1);
    openPicker.mockRestore();
  });

  it("삭제 버튼에서 Tab을 누르고 있으면 계속 넘어간다", async () => {
    const user = userEvent.setup();
    renderList({ saved });
    removeButton("가.pdf").focus();
    await user.keyboard("{Tab>2/}");
    expect(document.activeElement).toBe(removeButton("다.pdf"));
  });

  it("다시 올리기는 같은 줄의 삭제 버튼으로 옮기고, Enter를 누르고 있어도 그 줄을 지우지 않는다", async () => {
    const user = userEvent.setup();
    renderList();
    await pick(pdf("a.pdf"));
    await act(async () => uploads[0]!.reject());
    expect(screen.getByText(/올리지 못했습니다/)).toBeTruthy();
    screen.getByRole("button", { name: "a.pdf 다시 올리기" }).focus();
    await user.keyboard("{Enter>4/}");
    expect(uploads).toHaveLength(2);
    expect(document.activeElement).toBe(removeButton("a.pdf"));
    expect(screen.queryByText(/올리지 못했습니다/)).toBeNull();
    await act(async () => uploads[1]!.resolve("id-a"));
    expect(submitted()).toEqual(["id-a"]);
  });
});

describe("UploadList 예제: 진행과 취소", () => {
  it("진행률은 정수로 줄에만 반영하고 status 문구는 개수가 바뀔 때만 바뀐다", async () => {
    renderList();
    await pick(pdf("a.pdf"), pdf("b.pdf"));
    expect(status()).toBe("2개 중 0개 올림");
    act(() => uploads[0]!.percent((9 / 14) * 100));
    expect(screen.getByRole("progressbar", { name: "a.pdf 올리는 중" }).getAttribute("aria-valuenow")).toBe("64");
    expect(within(screen.getAllByRole("listitem")[0]!).getByText(/올리는 중 64%/)).toBeTruthy();
    expect(status()).toBe("2개 중 0개 올림");
    await act(async () => uploads[0]!.resolve("id-a"));
    await act(async () => uploads[1]!.reject());
    expect(status()).toBe("2개 중 1개 올림, 1개 실패");
  });

  it("개수 안내는 앱의 글자색에 기대지 않는다", () => {
    renderList();
    expect(screen.getByRole("status").style.color).toBe("var(--dds-color-fg-neutral-weak)");
  });

  it("올리는 중에 지우면 취소하고, 뒤늦은 결과가 줄을 되살리지 않는다", async () => {
    const user = userEvent.setup();
    renderList();
    await pick(pdf("a.pdf"), pdf("b.pdf"));
    await user.click(removeButton("a.pdf"));
    expect(uploads.map((upload) => upload.signal.aborted)).toEqual([true, false]);
    await act(async () => uploads[0]!.resolve("id-a"));
    expect(names()).toEqual(["b.pdf"]);
    expect(submitted()).toEqual([]);
  });

  it("화면을 떠나면 모두 취소한다", async () => {
    const { unmount } = renderList();
    await pick(pdf("a.pdf"), pdf("b.pdf"));
    unmount();
    expect(uploads.map((upload) => upload.signal.aborted)).toEqual([true, true]);
  });
});

it("ImageDropzone은 이름이 같은 파일 둘을 key 경고 없이 보인다", async () => {
  const { ImageDropzone } = Object.values(
    import.meta.glob<{ ImageDropzone: React.ComponentType }>("../../skill-src/file-input.tsx", { eager: true }),
  )[0]!;
  const errors = vi.spyOn(console, "error");
  render(<ImageDropzone />);
  await pick(new File(["1"], "a.png", { type: "image/png" }), new File(["2"], "a.png", { type: "image/png" }));
  expect(document.querySelectorAll(".dds-file-input__preview span")).toHaveLength(2);
  expect(errors).not.toHaveBeenCalled();
  errors.mockRestore();
});
