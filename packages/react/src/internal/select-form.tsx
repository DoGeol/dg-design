import * as React from "react";

import { useLatestRef } from "./use-latest-ref";

/**
 * Select·MultiSelect가 폼에 싣는 값.
 * hidden input은 네이티브 검증 대상이 아니다 — 필수인데 비어 있는 동안만 안 보이는 입력을 둬
 * 브라우저가 제출을 막고 안내하게 하고, 거기 온 포커스는 `focusTarget`(트리거)으로 넘긴다.
 */
export function SelectFormValue({
  name,
  values,
  disabled,
  required,
  focusTarget,
}: {
  name: string | undefined;
  values: readonly string[];
  disabled: boolean;
  required: boolean | undefined;
  focusTarget: HTMLElement | null;
}) {
  const empty = values.every((value) => value === "");
  return (
    <>
      {name === undefined
        ? null
        : values.map((value, index) => (
            <input key={index} type="hidden" name={name} value={value} disabled={disabled} />
          ))}
      {required && empty && !disabled ? (
        <input
          className="dds-select__validator"
          required
          tabIndex={-1}
          aria-hidden="true"
          onFocus={() => focusTarget?.focus()}
        />
      ) : null}
    </>
  );
}

/**
 * 폼 reset은 React가 쥔 값을 되돌리지 않는다 — 컨트롤(노드나 ref)이 든 폼이 reset되면 `onReset`을 부른다.
 * controlled면 값은 부모 몫이니 `undefined`를 준다.
 */
export function useFormReset(
  control: HTMLElement | null | React.RefObject<HTMLElement | null>,
  onReset: (() => void) | undefined,
): void {
  const onResetRef = useLatestRef(onReset);
  React.useEffect(() => {
    const node = control && "current" in control ? control.current : control;
    const form = node?.closest("form");
    if (!form) return;
    // 한 틱 뒤에 되돌린다 — React 19 form action은 새 defaultValue가 커밋되는 도중에 reset하고,
    // 소비자의 onReset이 preventDefault했는지도 그때 안다.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const listener = (event: Event) => {
      timer = setTimeout(() => {
        if (!event.defaultPrevented) onResetRef.current?.();
      });
    };
    form.addEventListener("reset", listener);
    return () => {
      form.removeEventListener("reset", listener);
      clearTimeout(timer);
    };
  }, [control, onResetRef]);
}
