import "../field/field.css";
import "./number-field.css";

import * as React from "react";

import { markFieldControl } from "../field/field-context";
import { mergeRefs } from "../internal/merge-refs";
import { useFormReset } from "../internal/select-form";
import { useControllableState } from "../internal/use-controllable-state";
import { TextField, type TextFieldProps } from "../text-field/TextField";
import { fitNumber, formatNumber, parseNumber } from "./number";

export interface NumberFieldProps
  extends Omit<TextFieldProps, "type" | "value" | "defaultValue" | "min" | "max" | "step"> {
  /** `null`은 빈 칸이다. */
  value?: number | null;
  defaultValue?: number | null;
  /** 칸을 떠나거나 Enter를 눌러 값이 확정됐을 때. 치는 동안에는 부르지 않는다. */
  onValueChange?: (value: number | null) => void;
  /** 확정할 때 이보다 작은 수는 이 값으로 고친다. 0 이상이면 휴대폰에서 숫자판이 뜬다. */
  min?: number;
  /** 확정할 때 이보다 큰 수는 이 값으로 고친다. */
  max?: number;
  /** 화살표 키로 바뀌는 크기. 소수 자릿수도 정한다(`0.1`이면 한 자리, 기본 1은 정수). 넘는 자리는 반올림한다. */
  step?: number;
  /** 확정된 값을 천 단위 쉼표로 보인다. 연도·픽셀·번호처럼 끊어 읽지 않는 수는 끈다. */
  grouping?: boolean;
}

/** 화면에 안 보이는 안내. 값이 `value`인 동안만 읽힌다. */
interface Notice {
  value: number | null;
  text: string;
}

export const NumberField = React.forwardRef<HTMLInputElement, NumberFieldProps>(
  (
    {
      value: valueProp,
      defaultValue = null,
      onValueChange,
      min,
      max,
      step = 1,
      grouping = true,
      name,
      form,
      onChange,
      onBlur,
      onKeyDown,
      "aria-describedby": describedBy,
      "aria-invalid": invalid,
      ...props
    },
    ref,
  ) => {
    const [value, setValue] = useControllableState<number | null>({
      value: valueProp,
      defaultValue,
      onChange: onValueChange,
    });
    /** 고치는 중인 글자. `null`이면 값을 보인다. */
    const [draft, setDraft] = React.useState<string | null>(null);
    /** 다음 렌더 전에 blur가 또 와도 확정한 초안을 다시 확정하지 않는다. */
    const draftRef = React.useRef<string | null>(null);
    const [error, setError] = React.useState<string | null>(null);
    const [notice, setNotice] = React.useState<Notice | null>(null);
    const inputRef = React.useRef<HTMLInputElement>(null);
    const setRef = React.useMemo(() => mergeRefs(ref, inputRef), [ref]);
    const errorId = React.useId();
    const options = { min, max, step, grouping };
    const shown = formatNumber(value, options);

    const edit = React.useCallback(
      (
        text: string | null,
        message: string | null = null,
        nextNotice: React.SetStateAction<Notice | null> = null,
      ) => {
        draftRef.current = text;
        setDraft(text);
        setNotice(nextNotice);
        // 다음 렌더를 기다리지 않아야 앱이 blur()를 부른 직후에 읽어도 맞다.
        inputRef.current?.setCustomValidity(message ?? "");
        if (!message || !document.querySelector(":active")) {
          setError(message);
          return;
        }
        // 누르는 도중에 문구가 끼어들면 누르던 버튼이 밀려 클릭을 놓친다. 손을 뗀 뒤에 보인다.
        const released = new AbortController();
        const reveal = () => {
          released.abort();
          setTimeout(() => {
            const input = inputRef.current;
            // 그 사이 값이 비워졌으면 validationMessage는 브라우저의 required 문구다.
            if (input?.validity.customError) setError(input.validationMessage);
          });
        };
        // pointerdown을 막은 화면(캔버스)에는 mouseup이 없고, 터치는 pointerup 뒤에 blur가 온다. 끌기는 dragend로만 끝난다.
        for (const type of ["pointerup", "mouseup", "dragend"]) {
          document.addEventListener(type, reveal, { capture: true, signal: released.signal });
        }
      },
      [],
    );

    // 값이 밖에서 바뀌면 치던 글자는 옛 값을 고치던 것이다. 방금 고친 값의 안내만 남긴다.
    React.useEffect(
      () => edit(null, null, (current) => (current?.value === value ? current : null)),
      [value, edit],
    );
    useFormReset(inputRef, () => {
      edit(null);
      if (valueProp === undefined && value !== defaultValue) setValue(defaultValue);
    });

    /** 읽을 수 없으면 오류를 보이고 false. */
    const commit = (input: HTMLInputElement): boolean => {
      const text = draftRef.current;
      if (text === null) return true;
      const typed = parseNumber(text);
      if (typed === undefined || (typed === null && input.required)) {
        edit(text, typed === null ? "값을 입력하세요." : "숫자로 입력하세요.");
        return false;
      }
      const next = typed === null ? null : fitNumber(typed, options);
      const nextShown = formatNumber(next, options);
      const corrected = next !== typed;
      edit(null, null, corrected ? { value: next, text: `고친 값 ${nextShown}` } : null);
      // 표시 자릿수보다 정밀한 값(12.34를 12.3으로 보임)은 보이는 대로 다시 쳐도 건드리지 않는다.
      if (corrected ? next !== value : nextShown !== shown) setValue(next);
      return true;
    };

    return (
      <>
        <TextField
          inputMode={
            min !== undefined && min >= 0 ? (Number.isInteger(step) ? "numeric" : "decimal") : undefined
          }
          autoComplete="off"
          {...props}
          ref={setRef}
          form={form}
          value={draft ?? shown}
          aria-invalid={error ? true : invalid}
          aria-describedby={[describedBy, error && errorId].filter(Boolean).join(" ") || undefined}
          onChange={(event) => {
            onChange?.(event);
            edit(event.target.value === shown ? null : event.target.value);
          }}
          onBlur={(event) => {
            // 다른 창으로 갔을 때는 칸을 떠난 것이 아니다.
            if (document.activeElement !== event.target) commit(event.target);
            onBlur?.(event);
          }}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            // Safari는 조합을 끝내는 키를 isComposing=false로 보내 229까지 본다.
            if (event.defaultPrevented || event.nativeEvent.isComposing || event.keyCode === 229) return;
            const input = event.currentTarget;
            if (event.key === "Enter") {
              // 브라우저 검증을 끈 폼도 읽지 못한 채 제출하지 않는다.
              if (!commit(input)) event.preventDefault();
            } else if (event.key === "Escape" && draft !== null) {
              // Dialog는 preventDefault된 Escape로 닫히지 않는다.
              event.preventDefault();
              edit(null);
            } else if (
              (event.key === "ArrowUp" || event.key === "ArrowDown") &&
              !input.readOnly &&
              !(event.shiftKey || event.altKey || event.ctrlKey || event.metaKey)
            ) {
              event.preventDefault();
              const current = parseNumber(draft ?? shown);
              if (current === undefined) return;
              const moved = (current ?? 0) + (event.key === "ArrowUp" ? step : -step);
              const text = formatNumber(fitNumber(moved, options), options);
              // 코드로 바뀐 입력 글자는 스크린리더가 읽지 않을 수 있어 따로 알린다.
              edit(text === shown ? null : text, null, { value, text });
            }
          }}
        />
        <span role="status" className="dds-number-field__sr-only">
          {notice?.value === value ? notice.text : null}
        </span>
        {name === undefined ? null : (
          <input type="hidden" name={name} form={form} value={value ?? ""} disabled={props.disabled} />
        )}
        {error ? (
          <p id={errorId} role="alert" className="dds-field__error-message">
            {error}
          </p>
        ) : null}
      </>
    );
  },
);
NumberField.displayName = "NumberField";
markFieldControl(NumberField);
