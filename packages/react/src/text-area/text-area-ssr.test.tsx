// @vitest-environment node
import * as React from "react";
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { TextArea } from "./TextArea";

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof React>();
  return { ...actual, useLayoutEffect: vi.fn(actual.useLayoutEffect) };
});

// React 18은 서버에서 useLayoutEffect를 부르면 경고한다. 레포의 React 19는 조용해 호출 여부를 잰다.
it("서버 렌더에서 useLayoutEffect를 부르지 않는다", () => {
  expect(renderToString(<TextArea aria-label="메모" autoResize />)).toContain("<textarea");
  expect(React.useLayoutEffect).not.toHaveBeenCalled();
});
