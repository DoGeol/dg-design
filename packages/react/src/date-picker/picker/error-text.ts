import { ZonedDateTime } from "@internationalized/date";

import { formatOffset, timeInputPlaceholder, type InputError } from "../field";
import { DEFAULT_LOCALE, isKorean } from "../model";
import type { DatePickerErrorCode, DatePickerKind, DatePickerValue } from "../model";
import type { PickerProps } from "./use-picker-state";

export function formatValue(value: DatePickerValue, props: PickerProps, kind: DatePickerKind = props.kind) {
  const { timeZone } = props;
  const locale = props.locale ?? DEFAULT_LOCALE;
  try {
    if (kind === "zoned-date-time" && (!(value instanceof ZonedDateTime) || value.timeZone !== timeZone)) {
      return value.toString();
    }
    const date = value instanceof ZonedDateTime ? value.toDate() : value.toDate("UTC");
    const options: Intl.DateTimeFormatOptions = kind === "date"
      ? { dateStyle: "medium", timeZone: "UTC" }
      : { dateStyle: "medium", timeStyle: "short", timeZone: kind === "zoned-date-time" ? timeZone : "UTC",
          ...(props.hourCycle ? { hourCycle: props.hourCycle === 12 ? "h12" : "h23" } : {}) };
    // 입력칸·달력과 같은 서력으로 보인다 — th-TH 기본은 불기라 연도가 달라진다.
    const formatted = new Intl.DateTimeFormat(locale, { ...options, calendar: "gregory" }).format(date);
    return kind === "zoned-date-time" ? `${formatted} (${timeZone})` : formatted;
  } catch {
    return value.toString();
  }
}

/** 같은 벽시계 시각이 두 번 오는 날의 선택지. 오프셋만으로는 무엇인지 몰라 서머타임·표준시 이름을 붙인다. */
export function offsetLabel(value: ZonedDateTime, locale = DEFAULT_LOCALE) {
  const name = new Intl.DateTimeFormat(locale, { timeZone: value.timeZone, timeZoneName: "long" })
    .formatToParts(value.toDate()).find((part) => part.type === "timeZoneName")?.value;
  return `${formatOffset(value.offset)}${name ? ` (${name})` : ""}`;
}

function incompleteText({ part, endpoint, missingPeriod }: InputError, { locale = DEFAULT_LOCALE, hourCycle }: PickerProps): [string, string] {
  if (part === "time") {
    const example = timeInputPlaceholder({ locale, hourCycle });
    if (missingPeriod) return [`오전·오후를 입력하세요. 예: ${example}`, `Add AM or PM, for example ${example}.`];
    return [`시간을 입력하세요. 예: ${example}`, `Enter a time, for example ${example}.`];
  }
  if (endpoint) {
    return [`${endpoint === "start" ? "시작" : "종료"} 날짜를 입력하거나 고르세요.`,
      endpoint === "start" ? "Enter or choose a start date." : "Enter or choose an end date."];
  }
  return ["날짜를 끝까지 입력하세요.", "Complete the date."];
}

export function errorText(error: InputError | null, props: PickerProps): string | null {
  if (!error) return null;
  const custom = props.errorMessages?.[error.code];
  if (custom) return custom;
  const locale = props.locale ?? DEFAULT_LOCALE;
  const ko = isKorean(locale);
  if (error.unreadable) {
    const example = timeInputPlaceholder({ locale, hourCycle: props.hourCycle });
    return ko ? `시간을 읽을 수 없습니다. 예: ${example}` : `This time cannot be read. Example: ${example}.`;
  }
  if (error.code === "invalid-preset" && error.cause && error.cause !== "invalid-preset") {
    const reason = errorText({ code: error.cause, date: error.date }, props);
    return ko ? `빠른 선택을 사용할 수 없습니다: ${reason}` : `Preset unavailable: ${reason}`;
  }
  const min = props.minValue ? formatValue(props.minValue, props) : "";
  const max = props.maxValue ? formatValue(props.maxValue, props) : "";
  const names: Partial<Record<DatePickerErrorCode, [string, string]>> = {
    required: ["날짜를 선택하세요.", "Choose a date."],
    "incomplete-input": incompleteText(error, props),
    "invalid-input": error.part === "date" ? ["올바른 날짜를 입력하세요.", "Enter a valid date."]
      : error.part === "time" ? ["올바른 시간을 입력하세요.", "Enter a valid time."]
        : ["올바른 날짜와 시간을 입력하세요.", "Enter a valid date and time."],
    "before-minimum": [`${min}부터 선택할 수 있습니다.`, `Choose ${min} or later.`],
    "after-maximum": [`${max}까지 선택할 수 있습니다.`, `Choose ${max} or earlier.`],
    "unavailable-date": ["선택할 수 없는 날짜가 포함돼 있습니다.", "The range includes an unavailable date."],
    "reversed-range": ["종료는 시작보다 빠를 수 없습니다.", "End must be after start."],
    "nonexistent-time": ["이 시간대에 존재하지 않는 시각입니다.", "This time does not exist in this time zone."],
    "ambiguous-time": ["시간대 전환으로 두 시각이 있습니다. 오프셋을 고르세요.", "Choose one of the two time zone offsets."],
    "invalid-time-zone": ["시간대를 확인하세요.", "Check the time zone."],
    "invalid-preset": ["이 빠른 선택은 사용할 수 없습니다.", "This preset cannot be selected."],
  };
  const message = names[error.code]?.[ko ? 0 : 1] ?? (ko ? "선택할 수 없는 값입니다." : "This value cannot be selected.");
  return error.code === "unavailable-date" && error.date
    ? `${message} (${formatValue(error.date, props, "date")})` : message;
}
