import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RadioGroup } from "../radio-group/RadioGroup";

const rect = (left: number, width: number) => ({ left, top: 10, width, height: 32 }) as DOMRect;

/** jsdom은 레이아웃이 없다. 200px 묶음의 두 번째 항목(100~160)을 고른 화면을 배율과 함께 흉내 낸다. */
function mockLayout(scale: () => number) {
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(200);
  // 묶음이 넘치지 않는 폭이라야 RadioGroup이 선택 항목 쪽으로 스크롤하지 않는다.
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(1000);
  vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockReturnValue(100);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    if (this.getAttribute("role") === "radiogroup") return rect(40, 200 * scale());
    return rect(40 + 100 * scale(), 60 * scale());
  });
}

const Group = ({ disabled = false }: { disabled?: boolean }) => (
  <RadioGroup.Root variant="segmented" aria-label="테마" value="dark" disabled={disabled}>
    <RadioGroup.Item value="light">라이트</RadioGroup.Item>
    <RadioGroup.Item value="dark">다크</RadioGroup.Item>
  </RadioGroup.Root>
);

const indicator = (container: HTMLElement) =>
  container.querySelector<HTMLElement>(".dds-radio-group__indicator")!;

afterEach(() => vi.restoreAllMocks());

describe("useSelectionIndicator", () => {
  it("조상이 축소된 채 재어도 표시를 원래 크기 좌표로 놓는다", () => {
    mockLayout(() => 0.96);
    const { container } = render(<Group />);
    const { left, width } = indicator(container).style;
    expect(Number.parseFloat(left)).toBeCloseTo(100);
    expect(Number.parseFloat(width)).toBeCloseTo(60);
  });

  it("offsetWidth 반올림만큼의 차이는 배율로 보지 않는다", () => {
    mockLayout(() => 1.002);
    const { container } = render(<Group />);
    expect(Number.parseFloat(indicator(container).style.left)).toBeCloseTo(100.2);
  });

  it("자리가 그대로여도 비활성 전환을 표시에 반영한다", () => {
    mockLayout(() => 1);
    const { container, rerender } = render(<Group />);
    expect(indicator(container).hasAttribute("data-disabled")).toBe(false);
    rerender(<Group disabled />);
    expect(indicator(container).hasAttribute("data-disabled")).toBe(true);
    rerender(<Group />);
    expect(indicator(container).hasAttribute("data-disabled")).toBe(false);
  });
});
