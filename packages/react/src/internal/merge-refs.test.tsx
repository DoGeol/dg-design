import { render } from "@testing-library/react";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";

import { mergeRefs } from "./merge-refs";

function Merged({ outer, inner }: { outer: React.Ref<HTMLDivElement>; inner: React.Ref<HTMLDivElement> }) {
  const ref = React.useMemo(() => mergeRefs(outer, inner), [outer, inner]);
  return <div ref={ref} />;
}

describe("mergeRefs", () => {
  it("정리 함수를 돌려주는 ref는 null 대신 정리 함수로 끝나고, 나머지 ref는 null로 비운다", () => {
    const calls: string[] = [];
    const withCleanup = (node: HTMLDivElement | null) => {
      calls.push(node ? "node" : "null");
      return () => {
        calls.push("cleanup");
      };
    };
    const plain = vi.fn();
    const object = React.createRef<HTMLDivElement>();

    const { rerender } = render(<Merged outer={withCleanup} inner={plain} />);
    rerender(<></>);
    expect(calls).toEqual(["node", "cleanup"]);
    expect(plain.mock.calls).toEqual([[expect.any(HTMLDivElement)], [null]]);

    rerender(<Merged outer={withCleanup} inner={object} />);
    expect(object.current).toBeInstanceOf(HTMLDivElement);
    rerender(<></>);
    expect(object.current).toBeNull();
  });

  it("정리 함수가 없으면 아무것도 돌려주지 않는다 — React 18은 반환값에 경고한다", () => {
    const attach = mergeRefs<HTMLDivElement>(() => {}, React.createRef<HTMLDivElement>(), undefined);
    expect(attach(document.createElement("div"))).toBeUndefined();
  });

  it("React 18처럼 null로 다시 불러도 모든 ref를 비운다", () => {
    const outer = vi.fn(() => () => {});
    const object = { current: null as HTMLDivElement | null };
    const attach = mergeRefs<HTMLDivElement | null>(outer, object);
    attach(document.createElement("div"));
    attach(null);
    expect(outer).toHaveBeenLastCalledWith(null);
    expect(object.current).toBeNull();
  });
});
