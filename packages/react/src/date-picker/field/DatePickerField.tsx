import "./field.css";

import * as React from "react";

import { TextField } from "../../text-field/TextField";
import type { DatePickerKind } from "../model";
import { dateInputPlaceholder, timeInputPlaceholder } from "./format";
import type { InputDraft, InputPart } from "./use-input-draft";

export interface DatePickerFieldProps {
  kind: DatePickerKind;
  draft: Pick<InputDraft, "dateText" | "timeText">;
  locale: string;
  hourCycle?: 12 | 24;
  timeZone?: string;
  label: string;
  timeLabel: string;
  /** 같은 이름이 바로 위에 보이면 접근 이름으로만 남긴다. */
  hideLabel?: boolean;
  id?: string;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  error?: string | null;
  /** 오류가 난 칸. 없으면 두 칸 모두다. */
  errorPart?: InputPart;
  inputRef?: (part: InputPart, input: HTMLInputElement | null) => void;
  onTextChange: (part: InputPart, text: string) => void;
  onLeave: (part: InputPart, event: React.FocusEvent<HTMLInputElement>) => void;
  onEnter: (event: React.KeyboardEvent<HTMLInputElement>) => void;
}

export function DatePickerField({
  kind, draft, locale, hourCycle, timeZone, label, timeLabel, hideLabel, id, disabled, readOnly,
  required, error, errorPart, inputRef, onTextChange, onLeave, onEnter,
}: DatePickerFieldProps) {
  const generatedId = React.useId();
  const baseId = id ?? generatedId;
  const errorId = `${baseId}-error`;
  const inputProps = (part: InputPart) => ({
    ref: (input: HTMLInputElement | null) => { inputRef?.(part, input); },
    id: `${baseId}-${part}`, type: "text" as const, disabled, readOnly, required,
    "aria-invalid": Boolean(error) && (errorPart ?? part) === part, "aria-describedby": error ? errorId : undefined,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => onTextChange(part, event.target.value),
    onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => {
      // "7시"처럼 한글로 끝나는 입력은 조합을 끝내는 Enter가 온다. Safari는 그 키를 isComposing=false로 보내 229까지 본다.
      if (event.key === "Enter" && !event.nativeEvent.isComposing && event.keyCode !== 229) onEnter(event);
    },
    onBlur: (event: React.FocusEvent<HTMLInputElement>) => onLeave(part, event),
  });

  return (
    <div className="dds-date-picker-field">
      <div className="dds-date-picker-field__part">
        {!hideLabel && <label className="dds-date-picker-field__label" htmlFor={`${baseId}-date`}>{label}</label>}
        {/* 숫자만으로 칠 수 있다(20260927). decimal은 구분자로 쓸 점까지 있는 숫자판을 띄운다. */}
        <TextField {...inputProps("date")} value={draft.dateText} inputMode="decimal"
          aria-label={hideLabel ? label : undefined}
          placeholder={dateInputPlaceholder({ locale })} />
      </div>
      {kind !== "date" && (
        <div className="dds-date-picker-field__part">
          <label className="dds-date-picker-field__label" htmlFor={`${baseId}-time`}>{timeLabel}</label>
          <TextField {...inputProps("time")} value={draft.timeText}
            placeholder={timeInputPlaceholder({ locale, hourCycle })} />
          {kind === "zoned-date-time" && timeZone &&
            <span className="dds-date-picker-field__zone">{timeZone}</span>}
        </div>
      )}
      {error && <p id={errorId} className="dds-date-picker-field__error" role="alert">{error}</p>}
    </div>
  );
}
