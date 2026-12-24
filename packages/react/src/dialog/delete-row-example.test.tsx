/// <reference types="vite/client" />

import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as React from "react";
import { expect, it } from "vitest";

// 예제는 rootDir 밖이라 정적 import하면 typecheck가 막는다(skill-examples.test.tsx와 같은 방식).
const { DeleteRow } = Object.values(
  import.meta.glob<{ DeleteRow: React.ComponentType<{ deleteDocument: (id: string) => Promise<void> }> }>(
    "../../skill-src/guides/delete-row.tsx",
    { eager: true },
  ),
)[0]!;

const more = (title: string) => screen.getByRole("button", { name: `${title} 더 보기` });

it("행 삭제 가이드: 실패하면 창이 남고, 지운 뒤 포커스는 다음 행, 이전 행, 제목 순으로 간다", async () => {
  const user = userEvent.setup();
  let settle!: { resolve: () => void; reject: () => void };
  const calls: string[] = [];
  render(
    <DeleteRow
      deleteDocument={(id) => {
        calls.push(id);
        return new Promise((resolve, reject) => {
          settle = { resolve, reject };
        });
      }}
    />,
  );
  const press = async (title: string) => {
    await user.click(more(title));
    await user.click(screen.getByRole("menuitem", { name: "삭제" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "취소" }));
    await user.click(screen.getByRole("button", { name: "삭제" }));
  };

  await press("릴리스 노트");
  await user.keyboard("{Escape}");
  await user.click(screen.getByRole("button", { name: "삭제" }));
  expect(calls).toEqual(["doc-2"]);
  await act(async () => settle.reject());
  expect(screen.getByRole("alertdialog").contains(screen.getByRole("alert"))).toBe(true);
  await user.click(screen.getByRole("button", { name: "삭제" }));
  await act(async () => settle.resolve());
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(screen.getByRole("status").textContent).toContain("'릴리스 노트' 문서를 삭제했습니다");
  expect(document.activeElement).toBe(more("토큰 이름 정리"));

  await press("토큰 이름 정리");
  await act(async () => settle.resolve());
  expect(document.activeElement).toBe(more("온보딩 가이드"));

  await press("온보딩 가이드");
  await act(async () => settle.resolve());
  expect(document.activeElement).toBe(screen.getByRole("heading", { name: "문서" }));
});
