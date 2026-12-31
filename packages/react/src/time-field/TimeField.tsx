import "../internal/overlay-motion.css";
import "../internal/scroll-fade.css";
import "../select/select.css";
import "./time-field.css";

import * as React from "react";
import { createPortal } from "react-dom";

import { DEFAULT_LOCALE, isKorean } from "../date-picker/model/messages";
import { markFieldControl } from "../field/field-context";
import { CheckIcon } from "../icon/check-icon";
import { mergeRefs } from "../internal/merge-refs";
import { useIsomorphicLayoutEffect } from "../internal/select-core";
import { useCommitDraft } from "../internal/use-commit-draft";
import { useControllableState } from "../internal/use-controllable-state";
import { useOverlay } from "../internal/use-overlay";
import { TextField, type TextFieldProps } from "../text-field/TextField";
import { parseTime, timeFormatter, toMinutes, toValue } from "./time";

const LAST = 24 * 60 - 1;
/** 값도 `min`도 없을 때 목록이 처음 보이는 자리. 자정부터 보이면 늘 한참 내려야 한다. */
const WORKDAY = 9 * 60;

export interface TimeFieldMessages {
  /** 시각으로 읽을 수 없는 글자를 확정했을 때의 오류. */
  invalid: string;
  /** 필수인 칸을 비웠을 때의 오류. */
  required: string;
  /** `min`·`max`를 벗어났을 때의 오류. 없는 쪽은 `undefined`로 온다. */
  range: (min: string | undefined, max: string | undefined) => string;
  /** `startTime`보다 늦지 않을 때의 오류. */
  afterStart: (start: string) => string;
  /** 목록의 이름. */
  list: string;
  /** `startTime`부터 걸리는 시간. */
  duration: (minutes: number) => string;
}

const join = (...parts: (string | false | 0 | undefined)[]) => parts.filter(Boolean).join(" ");
const KO: TimeFieldMessages = {
  invalid: "‘930’이나 ‘오후 3:30’처럼 시각을 입력하세요.",
  required: "시각을 입력하세요.",
  range: (min, max) => `${join(min && `${min}부터`, max && `${max}까지`)} 입력할 수 있습니다.`,
  afterStart: (start) => `${start}보다 늦은 시각을 입력하세요.`,
  list: "시각",
  duration: (minutes) => join(minutes >= 60 && `${Math.floor(minutes / 60)}시간`, minutes % 60 && `${minutes % 60}분`),
};
const EN: TimeFieldMessages = {
  invalid: "Enter a time such as 930 or 3:30 PM.",
  required: "Enter a time.",
  range: (min, max) => (min && max ? `Enter a time from ${min} to ${max}.` : min ? `Enter ${min} or later.` : `Enter ${max} or earlier.`),
  afterStart: (start) => `Enter a time after ${start}.`,
  list: "Times",
  duration: (minutes) => join(minutes >= 60 && `${Math.floor(minutes / 60)} hr`, minutes % 60 && `${minutes % 60} min`),
};

export interface TimeFieldProps extends Omit<TextFieldProps, "type" | "value" | "defaultValue" | "min" | "max" | "step"> {
  /** `"14:30"`처럼 24시간으로 적은 글자. `null`은 빈 칸이다. */
  value?: string | null;
  defaultValue?: string | null;
  /** 목록에서 고르거나, 친 글자가 칸을 떠나거나 Enter로 확정됐을 때. 치는 동안에는 부르지 않는다. */
  onValueChange?: (value: string | null) => void;
  /** 목록의 간격(분). 치는 값은 간격과 상관없다. 기본 30. */
  step?: number;
  /** 고를 수 있는 가장 이른 시각(`"09:00"`). 목록도 여기서 시작한다. */
  min?: string;
  /** 고를 수 있는 가장 늦은 시각(`"18:00"`). */
  max?: string;
  /** 끝 시각 칸에 시작 시각을 준다. 그보다 늦은 시각만 받고, 목록에 걸리는 시간이 함께 보인다. */
  startTime?: string | null;
  /** 시각을 보이는 언어. DatePicker와 같이 기본은 `ko-KR`이다. */
  locale?: string;
  /** 12시간제나 24시간제로 고정한다. 없으면 `locale`을 따른다. */
  hourCycle?: 12 | 24;
  /** 고정 문구를 바꾼다. 준 항목만 바뀐다. */
  messages?: Partial<TimeFieldMessages>;
}

/** 시각을 치거나 목록에서 고르는 칸. 포커스는 늘 칸에 있고 목록의 항목은 `aria-activedescendant`로 가리킨다. */
export const TimeField = React.forwardRef<HTMLInputElement, TimeFieldProps>(
  (
    {
      value: valueProp,
      defaultValue = null,
      onValueChange,
      step = 30,
      min,
      max,
      startTime,
      locale = DEFAULT_LOCALE,
      hourCycle,
      messages: custom,
      name,
      ...props
    },
    ref,
  ) => {
    const [value, setValue] = useControllableState<string | null>({ value: valueProp, defaultValue, onChange: onValueChange });
    const messages: TimeFieldMessages = {
      ...(isKorean(locale) ? KO : EN),
      ...Object.fromEntries(Object.entries(custom ?? {}).filter(([, message]) => message !== undefined)),
    };
    const { format, hour12 } = React.useMemo(() => timeFormatter({ locale, hourCycle }), [locale, hourCycle]);
    const selected = toMinutes(value);
    const shown = selected === undefined ? "" : format(selected);

    const start = toMinutes(startTime);
    const from = toMinutes(min) ?? 0;
    const to = toMinutes(max) ?? LAST;
    const fits = (minutes: number) => minutes >= from && minutes <= to && (start === undefined || minutes > start);
    const read = (text: string) => parseTime(text, { locale, hourCycle }, hour12 ? fits : undefined);

    const options = React.useMemo(() => {
      const every = Math.max(1, Math.round(step));
      const list: { minutes: number; label: string }[] = [];
      for (let minutes = from; minutes <= to; minutes += every) {
        if (start === undefined || minutes > start) list.push({ minutes, label: format(minutes) });
      }
      return list;
    }, [from, to, start, step, format]);

    const { open, setOpen, present, container, contentRef, contentNode, setTriggerNode, setContentNode } = useOverlay({
      defaultOpen: false,
      placement: "bottom-start",
      matchTriggerWidth: true,
      onOpenFocus: () => {},
    });
    const editable = !props.disabled && !props.readOnly && options.length > 0;
    const setRef = React.useMemo(
      () => mergeRefs<HTMLInputElement>(ref, (node) => setTriggerNode(node?.closest<HTMLElement>(".dds-text-field__wrapper") ?? node)),
      [ref, setTriggerNode],
    );
    const setListRef = React.useMemo(
      () => mergeRefs(contentRef as React.RefObject<HTMLDivElement | null>, setContentNode as React.Ref<HTMLDivElement>),
      [contentRef, setContentNode],
    );
    const listId = React.useId();

    const { inputProps, edit, errorMessage } = useCommitDraft(props, setRef as React.RefCallback<HTMLInputElement>, {
      value,
      shown,
      onReset: () => {
        if (valueProp === undefined && value !== defaultValue) setValue(defaultValue);
      },
      read: (text, input) => {
        const minutes = read(text);
        if (minutes === undefined) return messages.invalid;
        if (minutes === null) return input.required ? messages.required : () => setValue(null);
        if (start !== undefined && minutes <= start) return messages.afterStart(format(start));
        if (!fits(minutes)) return messages.range(min && format(from), max && format(to));
        return () => {
          if (minutes !== selected) setValue(toValue(minutes));
        };
      },
      onOtherKey: (event) => {
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        if (!editable || event.shiftKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        if (!open) return setOpen(true);
        const next = event.key === "ArrowUp" ? near - 1 : exact ? near + 1 : near;
        // 옮긴 항목을 친 글자로 둔다. Enter·Tab·칸 밖 누르기가 모두 친 것과 같은 길로 확정한다.
        const { label } = options[Math.min(options.length - 1, Math.max(0, next))]!;
        edit(label === shown ? null : label);
      },
    });

    /** 칸의 글자가 가리키는 자리. 딱 맞는 항목이 없으면 바로 다음 항목이 보이게만 하고 고른 것처럼 칠하지는 않는다. */
    const typed = read(inputProps.value);
    const target = typed ?? (min === undefined && start === undefined ? WORKDAY : 0);
    const found = options.findIndex(({ minutes }) => minutes >= target);
    const near = found < 0 ? options.length : found;
    const exact = typed != null && options[near]?.minutes === typed;

    const visible = open && options.length > 0;
    useIsomorphicLayoutEffect(() => {
      const option = visible ? (contentNode?.children[Math.min(near, options.length - 1)] as HTMLElement | undefined) : undefined;
      if (!contentNode || !option) return;
      const { scrollTop, clientHeight } = contentNode;
      if (option.offsetTop >= scrollTop && option.offsetTop + option.offsetHeight <= scrollTop + clientHeight) return;
      contentNode.scrollTop = option.offsetTop - (clientHeight - option.offsetHeight) / 2;
    }, [visible, contentNode, near, options.length]);

    return (
      <>
        <TextField
          autoComplete="off"
          {...inputProps}
          role="combobox"
          aria-expanded={visible}
          aria-controls={visible ? listId : undefined}
          aria-activedescendant={visible && exact ? `${listId}-${typed}` : undefined}
          onClick={(event) => {
            props.onClick?.(event);
            if (event.defaultPrevented || !editable) return;
            // 처음 눌렀을 때만 모두 골라 바로 바꿔 치게 한다. 이어서 누르면 글자 사이에 커서를 둘 수 있다.
            if (!open) event.currentTarget.select();
            setOpen(true);
          }}
          onChange={(event) => {
            inputProps.onChange(event);
            if (editable) setOpen(true);
          }}
          onBlur={(event) => {
            inputProps.onBlur(event);
            setOpen(false);
          }}
          onKeyDown={(event) => {
            const composing = event.nativeEvent.isComposing || event.keyCode === 229;
            inputProps.onKeyDown(event);
            if (!open || composing || (event.key !== "Enter" && event.key !== "Escape")) return;
            // 목록이 열려 있으면 Enter는 고르기, Escape는 목록 닫기까지만 한다. 폼 제출이나 창 닫기로 이어지지 않는다.
            event.preventDefault();
            setOpen(false);
          }}
        />
        {name === undefined ? null : (
          <input type="hidden" name={name} form={props.form} value={value ?? ""} disabled={props.disabled} />
        )}
        {errorMessage}
        {present && container && options.length > 0
          ? createPortal(
              <div
                ref={setListRef}
                id={listId}
                role="listbox"
                aria-label={messages.list}
                data-state={open ? "open" : "closed"}
                className="dds-select__content dds-time-field__list"
                // 포커스는 칸에 남는다. 빼앗기면 친 글자가 확정되고 목록이 닫힌다.
                onMouseDown={(event) => event.preventDefault()}
              >
                {options.map(({ minutes, label }) => (
                  <div
                    key={minutes}
                    id={`${listId}-${minutes}`}
                    role="option"
                    aria-selected={minutes === selected}
                    data-active={exact && minutes === typed ? "" : undefined}
                    className="dds-select__option"
                    onClick={() => {
                      edit(null);
                      if (minutes !== selected) setValue(toValue(minutes));
                      setOpen(false);
                    }}
                  >
                    <CheckIcon size={16} className="dds-select__check" />
                    <span className="dds-select__option-label">{label}</span>
                    {start === undefined ? null : <span className="dds-time-field__duration">{messages.duration(minutes - start)}</span>}
                  </div>
                ))}
              </div>,
              container,
            )
          : null}
      </>
    );
  },
);
TimeField.displayName = "TimeField";
markFieldControl(TimeField);
