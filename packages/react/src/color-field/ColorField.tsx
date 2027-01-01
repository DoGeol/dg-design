import * as React from "react";

import { FieldContext, markFieldControl } from "../field/field-context";
import { useCommitDraft } from "../internal/use-commit-draft";
import { useControllableState } from "../internal/use-controllable-state";
import { useLatestRef } from "../internal/use-latest-ref";
import { TextField, type TextFieldProps } from "../text-field/TextField";
import { parseHex } from "./hex";

import "./color-field.css";

export interface ColorFieldMessages {
  /** 색으로 읽을 수 없는 글자를 확정했을 때의 오류. */
  invalid: string;
  /** 필수인 칸을 비웠을 때의 오류. */
  required: string;
  /** 색 고르기 버튼의 이름. 앞에 라벨이 붙는다. */
  pick: string;
  /** 칸이 비어 있을 때 색 고르기 버튼의 이름. */
  pickEmpty: string;
}

export interface ColorFieldProps extends Omit<TextFieldProps, "type" | "value" | "defaultValue" | "prefix"> {
  /** `#rrggbb`. `null`은 빈 칸이다. */
  value?: string | null;
  defaultValue?: string | null;
  /** 값이 바뀔 때. 색 고르기 창에서는 고르는 동안 계속, 글자는 칸을 떠나거나 Enter 또는 버튼을 눌렀을 때 부른다. */
  onValueChange?: (value: string | null) => void;
  /** 고르기를 마쳤을 때(창을 닫음, 글자 확정). 되돌리기 기록이나 최근 색에 쓴다. 늦거나 오지 않을 수 있고 Safari는 여러 번 부를 수 있으니 값은 `onValueChange`로 저장한다. */
  onValueCommit?: (value: string | null) => void;
  /** 빈 칸에 보일 글자. 색(`#2b7fff`)이면 네모 칸도 그 색을 보인다 — 비웠을 때 쓰이는 기본색을 준다. */
  placeholder?: string;
  /** 고정 문구를 바꾼다. 준 항목만 바뀐다. */
  messages?: Partial<ColorFieldMessages>;
}

export const ColorField = React.forwardRef<HTMLInputElement, ColorFieldProps>(
  ({ value: valueProp, defaultValue = null, onValueChange, onValueCommit, messages, name, ...props }, ref) => {
    const [value, setValue] = useControllableState<string | null>({
      value: valueProp,
      defaultValue,
      onChange: onValueChange,
    });
    const shown = parseHex(value ?? "") ?? value ?? "";
    // 읽지 못하는 글자를 네이티브 칸에 주면 검은색이 된다.
    const color = parseHex(shown || (props.placeholder ?? ""));

    const { inputProps, edit, errorMessage } = useCommitDraft(props, ref, {
      value,
      shown,
      onReset: () => {
        if (valueProp === undefined && value !== defaultValue) setValue(defaultValue);
      },
      read: (text, input) => {
        const next = parseHex(text);
        if (next === undefined) return messages?.invalid ?? "#2b7fff처럼 입력하세요.";
        if (next === null && input.required) return messages?.required ?? "값을 입력하세요.";
        return () => {
          if ((next ?? "") === shown) return;
          setValue(next);
          onValueCommit?.(next);
        };
      },
    });

    // Escape는 창을 연 때의 색을 그대로 보낸다. 비어 있었으면 그 색(기본색이나 검은색)이 아니라 빈 칸으로 되돌린다.
    const openedRef = React.useRef<{ color: string; value: string | null }>(null);
    const picked = (next: string) => (next === openedRef.current?.color ? openedRef.current.value : next);

    // React의 onChange는 고르는 동안의 input마다 불린다. 고르기를 마친 때는 네이티브 change로만 안다.
    const swatchRef = React.useRef<HTMLInputElement>(null);
    const onCommitRef = useLatestRef((next: string) => onValueCommit?.(picked(next)));
    React.useEffect(() => {
      const swatch = swatchRef.current!;
      const onChange = () => onCommitRef.current(swatch.value);
      swatch.addEventListener("change", onChange);
      return () => swatch.removeEventListener("change", onChange);
    }, [onCommitRef]);

    const swatchId = React.useId();
    const fieldLabelId = React.useContext(FieldContext)?.labelId;
    // 네이티브 색 칸은 비어 있어도 색을 읽어 준다.
    const action = shown ? (messages?.pick ?? "색 고르기") : (messages?.pickEmpty ?? "색 고르기, 비어 있음");
    const label = props["aria-label"];
    const labelId = props["aria-labelledby"] ?? (label ? undefined : fieldLabelId);

    return (
      <>
        <TextField
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          // 오른쪽에서 왼쪽으로 쓰는 화면에서 `#`이 뒤로 가지 않게 한다.
          dir="ltr"
          {...inputProps}
          prefix={
            <input
              ref={swatchRef}
              type="color"
              id={swatchId}
              className="dds-color-field__swatch"
              aria-label={label ? `${label} ${action}` : action}
              aria-labelledby={labelId && `${labelId} ${swatchId}`}
              data-empty={color ? undefined : ""}
              value={color ?? "#000000"}
              // 네이티브 색 칸에는 readonly가 먹지 않는다.
              disabled={props.disabled || props.readOnly}
              onClick={(event) => {
                openedRef.current = { color: event.currentTarget.value, value };
              }}
              onChange={(event) => {
                edit(null);
                setValue(picked(event.target.value));
              }}
            />
          }
        />
        {name === undefined ? null : (
          <input type="hidden" name={name} form={props.form} value={shown} disabled={props.disabled} />
        )}
        {errorMessage}
      </>
    );
  },
);
ColorField.displayName = "ColorField";
markFieldControl(ColorField);
