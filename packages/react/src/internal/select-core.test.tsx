import { act, renderHook } from "@testing-library/react";
import * as React from "react";
import { describe, expect, it } from "vitest";

import { matchOption, useOptionRegistry, type OptionEntry } from "./select-core";

function Option(_: { value: string; children?: React.ReactNode }) {
  return null;
}

const entry = (value: string, text = value): OptionEntry => ({ value, label: text, text, disabled: false });

describe("useOptionRegistry", () => {
  it("스캔된 옵션이 마운트 등록돼도 다시 렌더하지 않는다", () => {
    let renders = 0;
    const children = <Option value="a">A</Option>;
    const { result } = renderHook(() => {
      renders += 1;
      return useOptionRegistry(children, Option);
    });
    act(() => void result.current.registerOption(entry("a", "A")));
    expect(renders).toBe(1);

    // 래퍼 안 옵션은 스캔 이력이 없어 지금처럼 등록된다.
    act(() => void result.current.registerOption(entry("b", "B")));
    expect(result.current.options.map((option) => option.value)).toEqual(["a", "b"]);
  });

  it("목록에서 빠진 옵션은 후보에서 사라지지만 labelOf는 마지막 라벨을 기억한다", () => {
    const { result, rerender } = renderHook(
      ({ children }: { children: React.ReactNode }) => useOptionRegistry(children, Option),
      { initialProps: { children: <Option value="1">Apple</Option> } },
    );
    rerender({ children: <Option value="2">Banana</Option> });

    expect(result.current.options.map((option) => option.value)).toEqual(["2"]);
    expect(result.current.labelOf("1")).toBe("Apple");
    expect(result.current.labelOf("2")).toBe("Banana");
    expect(result.current.labelOf("3")).toBeUndefined();
  });
});

describe("matchOption 한글", () => {
  const cities = ["서울", "부산", "대구", "대전", "seoul"].map((value) => entry(value));

  it("초성 낱자로 찾고, 연타하면 순환하고, 이어 치면 여러 음절을 맞춘다", () => {
    expect(matchOption(cities, "ㅅ", undefined)?.value).toBe("서울");
    expect(matchOption(cities, "ㄷ", undefined)?.value).toBe("대구");
    expect(matchOption(cities, "ㄷㄷ", "대구")?.value).toBe("대전");
    expect(matchOption(cities, "ㄷㅈ", "대구")?.value).toBe("대전");
  });

  it("음절·영문 비교는 그대로다", () => {
    expect(matchOption(cities, "서", undefined)?.value).toBe("서울");
    expect(matchOption(cities, "s", undefined)?.value).toBe("seoul");
    expect(matchOption(cities, "ㅎ", undefined)).toBeUndefined();
  });
});
