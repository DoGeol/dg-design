import "./number-field.css";

import * as React from "react";

import { markFieldControl } from "../field/field-context";
import { useCommitDraft } from "../internal/use-commit-draft";
import { useControllableState } from "../internal/use-controllable-state";
import { TextField, type TextFieldProps } from "../text-field/TextField";
import { fitNumber, formatNumber, parseNumber } from "./number";

export interface NumberFieldMessages {
  /** 숫자로 읽을 수 없는 글자를 확정했을 때의 오류. */
  invalid: string;
  /** 필수인 칸을 비웠을 때의 오류. */
  required: string;
  /** `min`·`max`·`step`에 맞춰 고친 값을 스크린리더에 알리는 말. 화면에는 보이지 않는다. */
  corrected: (value: string) => string;
}

export interface NumberFieldProps
  extends Omit<TextFieldProps, "type" | "value" | "defaultValue" | "min" | "max" | "step"> {
  /** `null`은 빈 칸이다. */
  value?: number | null;
  defaultValue?: number | null;
  /** 칸을 떠나거나 Enter 또는 버튼을 눌러 값이 확정됐을 때. 치는 동안에는 부르지 않는다. */
  onValueChange?: (value: number | null) => void;
  /** 확정할 때 이보다 작은 수는 이 값으로 고친다. 0 이상이면 휴대폰에서 숫자판이 뜬다. */
  min?: number;
  /** 확정할 때 이보다 큰 수는 이 값으로 고친다. */
  max?: number;
  /** 화살표 키로 바뀌는 크기. 소수 자릿수도 정한다(`0.1`이면 한 자리, 기본 1은 정수). 넘는 자리는 반올림한다. */
  step?: number;
  /** 확정된 값을 천 단위 쉼표로 보인다. 연도·픽셀·번호처럼 끊어 읽지 않는 수는 끈다. */
  grouping?: boolean;
  /** 고정 문구를 바꾼다. 준 항목만 바뀐다. */
  messages?: Partial<NumberFieldMessages>;
}

/** 화면에 안 보이는 안내. 값이 `value`인 동안만 읽힌다. */
interface Notice {
  value: number | null;
  text: string;
}

export const NumberField = React.forwardRef<HTMLInputElement, NumberFieldProps>(
  (
    { value: valueProp, defaultValue = null, onValueChange, min, max, step = 1, grouping = true, messages, name, ...props },
    ref,
  ) => {
    const [value, setValue] = useControllableState<number | null>({
      value: valueProp,
      defaultValue,
      onChange: onValueChange,
    });
    const [notice, setNotice] = React.useState<Notice | null>(null);
    const options = { min, max, step, grouping };
    const shown = formatNumber(value, options);

    // 값이 밖에서 바뀌면 방금 고친 값의 안내만 남긴다.
    React.useEffect(() => setNotice((current) => (current?.value === value ? current : null)), [value]);

    const { inputProps, edit, errorMessage } = useCommitDraft(props, ref, {
      value,
      shown,
      onEdit: () => setNotice(null),
      onReset: () => {
        if (valueProp === undefined && value !== defaultValue) setValue(defaultValue);
      },
      read: (text, input) => {
        const typed = parseNumber(text);
        if (typed === undefined) return messages?.invalid ?? "숫자로 입력하세요.";
        if (typed === null && input.required) return messages?.required ?? "값을 입력하세요.";
        return () => {
          const next = typed === null ? null : fitNumber(typed, options);
          const nextShown = formatNumber(next, options);
          const corrected = next !== typed;
          if (corrected) setNotice({ value: next, text: messages?.corrected?.(nextShown) ?? `고친 값 ${nextShown}` });
          // 표시 자릿수보다 정밀한 값(12.34를 12.3으로 보임)은 보이는 대로 다시 쳐도 건드리지 않는다.
          if (corrected ? next !== value : nextShown !== shown) setValue(next);
        };
      },
      onOtherKey: (event) => {
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        if (event.currentTarget.readOnly || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        const current = parseNumber(inputProps.value);
        if (current === undefined) return;
        const moved = (current ?? 0) + (event.key === "ArrowUp" ? step : -step);
        const text = formatNumber(fitNumber(moved, options), options);
        edit(text === shown ? null : text);
        // 코드로 바뀐 입력 글자는 스크린리더가 읽지 않을 수 있어 따로 알린다.
        setNotice({ value, text });
      },
    });

    return (
      <>
        <TextField
          inputMode={
            min !== undefined && min >= 0 ? (Number.isInteger(step) ? "numeric" : "decimal") : undefined
          }
          autoComplete="off"
          {...inputProps}
        />
        <span role="status" className="dds-number-field__sr-only">
          {notice?.value === value ? notice.text : null}
        </span>
        {name === undefined ? null : (
          <input type="hidden" name={name} form={props.form} value={value ?? ""} disabled={props.disabled} />
        )}
        {errorMessage}
      </>
    );
  },
);
NumberField.displayName = "NumberField";
markFieldControl(NumberField);
