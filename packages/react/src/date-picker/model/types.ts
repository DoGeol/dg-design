import type { CalendarDate, CalendarDateTime, ZonedDateTime } from "@internationalized/date";
import type { ReactNode } from "react";

export interface DatePickerValueMap {
  date: CalendarDate;
  "local-date-time": CalendarDateTime;
  "zoned-date-time": ZonedDateTime;
}
export type DatePickerKind = keyof DatePickerValueMap;
export type DatePickerValue = DatePickerValueMap[DatePickerKind];
export interface DatePickerRange<T extends DatePickerValue = DatePickerValue> {
  start: T;
  end: T;
}
export interface DatePickerPreset<T> {
  id: string;
  label: string;
  getValue: () => T;
}
export type DatePickerErrorCode =
  | "required" | "invalid-input" | "incomplete-input" | "invalid-value-kind"
  | "unsupported-calendar" | "unsupported-precision" | "invalid-time-zone"
  | "time-zone-mismatch" | "nonexistent-time" | "ambiguous-time"
  | "before-minimum" | "after-maximum" | "unavailable-date"
  | "reversed-range" | "invalid-constraint" | "invalid-preset";
export interface DatePickerValidationError {
  code: DatePickerErrorCode;
  endpoint?: "start" | "end";
  date?: CalendarDate;
  cause?: DatePickerErrorCode;
}
export type DatePickerResult<T> =
  | { valid: true; value: T }
  | { valid: false; error: DatePickerValidationError; candidates?: readonly ZonedDateTime[] };
export interface DatePickerConstraints<T extends DatePickerValue = DatePickerValue> {
  minValue?: T;
  maxValue?: T;
  timeZone?: string;
  required?: boolean;
  isDateUnavailable?: (date: CalendarDate) => boolean;
}
export type DatePickerStateProps<T> = {
  value: T | null | undefined;
  defaultValue?: never;
  onValueChange?: (value: T | null) => void;
} | {
  value?: never;
  defaultValue?: T | null;
  onValueChange?: (value: T | null) => void;
};
/** 컴포넌트가 스스로 그리는 고정 문구. 시작·종료 이름은 `startLabel`·`endLabel`, 오류는 `errorMessages`로 바꾼다. */
/** 달력에 쓰는 문구. 날짜와 기간은 `locale`로 적힌 글이 들어온다. */
export interface CalendarMessages {
  previousYear: string;
  previousMonth: string;
  nextMonth: string;
  nextYear: string;
  today: (date: string) => string;
  selected: (date: string) => string;
  todaySelected: (date: string) => string;
  /** 고를 수 있는 처음과 끝 날의 이름 뒤에 붙는다. */
  firstAvailable: string;
  lastAvailable: string;
  dateRange: (start: string, end: string) => string;
  /** 고른 뒤에 읽는다. */
  selectedDate: (date: string) => string;
  selectedRange: (range: string) => string;
  /** 기간 달력의 날짜 칸에 포커스가 있을 때의 사용법. */
  startRange: string;
  finishRange: string;
}
export interface DatePickerMessages extends CalendarMessages {
  /** `label`이 문자열이 아닐 때 창·달력의 이름 */
  title: string;
  /** 값이 없는 닫힌 필드 */
  empty: string;
  /** `required`일 때 트리거 설명으로 읽히는 말. 화면에는 라벨 옆 별표로 보인다. */
  required: string;
  /** 시간이 있는 단일 피커의 날짜 입력칸 라벨. 날짜만 받는 피커는 `label`을 쓴다. */
  date: string;
  /** 시간 입력칸 라벨 */
  time: string;
  /** 빠른 선택 묶음의 이름 */
  presets: string;
  clear: string;
  cancel: string;
  apply: string;
  /** 서머타임 중복 시각의 오프셋 선택 제목 — 단일 / 범위의 시작 / 범위의 종료 */
  offset: string;
  startOffset: string;
  endOffset: string;
}
export interface DatePickerCommonProps {
  /** 닫힌 필드의 버튼에 붙는다. 창 안 입력칸은 `${id}-date`·`${id}-time`이다. */
  id?: string;
  /** 트리거 크기. TextField와 같은 높이다. xsmall·small은 모바일 밀도에서 medium으로 그린다. */
  size?: "xsmall" | "small" | "medium" | "large";
  label?: ReactNode;
  description?: ReactNode;
  /** 앱 검증 오류. 닫힌 필드에 critical 테두리와 문구를 그리고 트리거의 `aria-describedby`로 잇는다. */
  error?: ReactNode;
  /** BCP 47. 기본은 `ko-KR`이다. */
  locale?: string;
  /** 시간 입력과 표시를 12·24시간제로 고정한다. 넘기지 않으면 locale을 따른다. */
  hourCycle?: 12 | 24;
  disabled?: boolean;
  readOnly?: boolean;
  /** 라벨 옆에 별표를 붙이고 피커 안에서 빈 값을 확정하지 못하게 한다. 빈 채로 폼을 제출하는 것은 앱 검증이 막는다. */
  required?: boolean;
  className?: string;
  /** controlled 열림. 넘기면 `onOpenChange`로만 바뀐다. */
  open?: boolean;
  /** uncontrolled 열림의 초기값. */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  errorMessages?: Partial<Record<DatePickerErrorCode, string>>;
  /** 고정 문구를 일부만 바꾼다. */
  messages?: Partial<DatePickerMessages>;
}
type KindProps<K extends DatePickerKind, T> = DatePickerCommonProps &
  Omit<DatePickerConstraints<DatePickerValueMap[K]>, "timeZone"> &
  DatePickerStateProps<T> & {
    kind: K;
    presets?: readonly DatePickerPreset<T>[];
  } & (K extends "zoned-date-time" ? { timeZone: string } : { timeZone?: never });
export type DatePickerProps = {
  [K in DatePickerKind]: KindProps<K, DatePickerValueMap[K]> & { name?: string };
}[DatePickerKind];
export type DateRangePickerProps = {
  [K in DatePickerKind]: KindProps<K, DatePickerRange<DatePickerValueMap[K]>> & {
    startName?: string;
    endName?: string;
    startId?: string;
    endId?: string;
    startLabel?: string;
    endLabel?: string;
  };
}[DatePickerKind];
