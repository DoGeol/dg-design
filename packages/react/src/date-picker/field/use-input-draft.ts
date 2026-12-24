import { toCalendarDate, type CalendarDate } from "@internationalized/date";
import * as React from "react";

import { parseDatePickerInput, parseGregorianDate, serializeDatePickerValue } from "../model";
import type { DatePickerKind, DatePickerResult, DatePickerValidationError, DatePickerValue } from "../model";
import { formatDateInput, formatTimeInput, normalizeDateInput, normalizeTimeInput, type InputFormat } from "./format";

export type InputPart = "date" | "time";
/**
 * `part`는 오류가 난 칸 — 문구가 날짜와 시간을 가려 말한다.
 * `missingPeriod`는 시각은 읽었는데 오전·오후만 없을 때, `unreadable`은 글자가 있는데 시각으로 읽지 못했을 때다.
 */
export type InputError = DatePickerValidationError & { part?: InputPart; missingPeriod?: true; unreadable?: true };
type InputResult =
  | { valid: true; value: DatePickerValue | null }
  | (Omit<Extract<DatePickerResult<never>, { valid: false }>, "error"> & { error: InputError });

interface InputOptions extends InputFormat {
  kind: DatePickerKind;
  timeZone?: string;
}

interface DraftState {
  /** 사용자가 친 원문. null이면 칸은 day·value를 표시 형식으로 보인다 — 손대지 않은 칸은 다시 읽지 않는다. */
  dateText: string | null;
  timeText: string | null;
  /** 날짜 칸이 가리키는 날. 시간이 비었거나 틀려도 고른 날짜는 남는다. */
  day: CalendarDate | null;
  /** 마지막으로 유효했던 값. 시간 글자와 중복 시각의 오프셋을 여기서 이어받는다. */
  value: DatePickerValue | null;
  /** 미완성 오류를 보일 때가 됐는지. 치는 동안에는 숨긴다. */
  revealed: boolean;
}

function fromValue(value: DatePickerValue | null): DraftState {
  return { dateText: null, timeText: null, day: value && toCalendarDate(value), value, revealed: false };
}

function parseDay(text: string, format: InputFormat): DatePickerResult<CalendarDate> {
  const date = normalizeDateInput(text, format);
  return date.valid ? parseGregorianDate(date.value) : date;
}

function fail(result: Extract<InputResult, { valid: false }>, part: InputPart): InputResult {
  return { ...result, error: { ...result.error, part } };
}

/** 두 칸을 함께 읽는다. */
function evaluate({ dateText, timeText, day, value }: DraftState, options: InputOptions): InputResult {
  // 손대지 않은 값은 그대로 돌려준다 — 초·다른 달력처럼 지원하지 않는 값을 조용히 고치지 않고 검증이 거부하게 한다.
  if (dateText === null && timeText === null && value && day?.compare(toCalendarDate(value)) === 0) return { valid: true, value };
  const hasDate = dateText === null ? day !== null : Boolean(dateText.trim());
  const hasTime = options.kind !== "date" &&
    (timeText === null ? value !== null && "hour" in value : Boolean(timeText.trim()));
  const missing = { valid: false, error: { code: "incomplete-input" } } as const;
  if (!hasDate) return hasTime ? fail(missing, "date") : { valid: true, value: null };
  const date = dateText === null ? { valid: true, value: day! } as const : parseDay(dateText, options);
  if (!date.valid) return fail(date, "date");
  if (options.kind === "date") return date;
  if (!hasTime) return fail(missing, "time");
  const time = timeText === null
    ? { valid: true, value: serializeDatePickerValue(value).slice(11, 16) } as const
    : normalizeTimeInput(timeText, options);
  if (!time.valid) return fail(time, "time");
  const result = parseDatePickerInput(options.kind, `${date.value}T${time.value}`, options.timeZone, value);
  return result.valid ? result : fail(result, "time");
}

/** 입력칸 한 벌(날짜, 필요하면 시간)의 원문과 그것을 읽은 결과. */
export function useInputDraft({ kind, locale, hourCycle, timeZone }: InputOptions, initial: DatePickerValue | null = null) {
  const options = React.useMemo(() => ({ kind, locale, hourCycle, timeZone }), [kind, locale, hourCycle, timeZone]);
  const [state, setState] = React.useState(() => fromValue(initial));

  // 다른 형식으로 바뀌면 치던 원문은 읽는 순서가 달라진다 — 마지막 유효한 값으로 돌아간다.
  React.useEffect(() => {
    setState((prev) => prev.dateText === null && prev.timeText === null ? prev : { ...prev, dateText: null, timeText: null });
  }, [locale, hourCycle]);

  const actions = React.useMemo(() => {
    const advance = (next: DraftState): DraftState => {
      const result = evaluate(next, options);
      return result.valid ? { ...next, value: result.value } : next;
    };
    return {
      /** 날짜 칸에서 새 날짜를 읽었으면 돌려준다. */
      change: (part: InputPart, text: string): CalendarDate | null => {
        if (part === "time") {
          setState((prev) => advance({ ...prev, timeText: text, revealed: false }));
          return null;
        }
        const day = text.trim() ? parseDay(text, options) : { valid: true, value: null } as const;
        setState((prev) => advance({ ...prev, dateText: text, day: day.valid ? day.value : prev.day, revealed: false }));
        return day.valid ? day.value : null;
      },
      /** 달력이 날짜만 바꾼다. 시간 칸의 원문은 남는다. */
      setDay: (day: CalendarDate | null) =>
        setState((prev) => advance({ ...prev, dateText: null, day, revealed: false })),
      restore: (value: DatePickerValue | null) => setState(fromValue(value)),
      /** 입력을 마친 때 완성된 원문을 표시 형식으로 맞춘다. `reveal`이면 미완성 오류도 보인다. */
      settle: (reveal: boolean) => setState((prev) => {
        const result = evaluate(prev, options);
        const revealed = reveal || prev.revealed;
        return result.valid ? { ...fromValue(result.value), revealed } : { ...prev, revealed };
      }),
    };
  }, [options]);

  return {
    dateText: state.dateText ?? formatDateInput(state.day, options),
    timeText: state.timeText ?? formatTimeInput(state.value, options),
    day: state.day,
    revealed: state.revealed,
    result: evaluate(state, options),
    ...actions,
  };
}
export type InputDraft = ReturnType<typeof useInputDraft>;
